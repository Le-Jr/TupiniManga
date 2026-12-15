// Local-first store: every change is applied and saved on this device first,
// then sent to the user's account in the background when signed in.
import { useMemo, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { buildLibrary, coverKey, type AutoCovers, type Collection, type Library, type Rec, type Records } from "../domain/model";
import { clearCoverFiles, coverFileUri, readCoverBytes, saveCoverBytes } from "../services/coverFiles";
import { seriesCovers } from "../services/catalog";
import { storage } from "../services/storage";
import {
  cloudConfigured,
  downloadCover,
  onAccount,
  remoteFor,
  signOut,
  subscribeRemote,
  uploadCover,
  type Account,
} from "./supabase";
import { syncOnce } from "./sync";

// The app's first name: changing it would lose libraries already saved.
const STORAGE_KEY = "changing-library/v1";

export type SyncStatus = "local" | "syncing" | "ok" | "offline";

interface Meta {
  onboarded: boolean;
  /** Account whose library is on this device; kept after signing out. */
  ownerId?: string;
  lastSeq: number;
  /** Changed here and not yet confirmed by the server. */
  dirty: string[];
  /** Photos not yet uploaded. */
  pendingCovers: string[];
}

export interface State {
  ready: boolean;
  records: Records;
  /** This device only; see AutoCovers. */
  autoCovers: Record<string, AutoCovers>;
  /** Title being looked up right now. */
  searchingCovers?: string;
  meta: Meta;
  account?: Account;
  sync: SyncStatus;
  syncError?: string;
  saveError?: string;
  lastSyncAt?: number;
}

const emptyMeta: Meta = { onboarded: false, lastSeq: 0, dirty: [], pendingCovers: [] };
let state: State = { ready: false, records: {}, autoCovers: {}, meta: emptyMeta, sync: "local" };

const listeners = new Set<() => void>();
function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
export const getState = () => state;

export function useStore<T>(selector: (s: State) => T): T {
  const get = () => selector(state);
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    get,
    get,
  );
}

export function useLibrary(): Library {
  const records = useStore((s) => s.records);
  const autoCovers = useStore((s) => s.autoCovers);
  return useMemo(() => buildLibrary(records, autoCovers), [records, autoCovers]);
}
export const getLibrary = () => buildLibrary(state.records, state.autoCovers);

// ---------- saving on this device ----------

let saveTimer: ReturnType<typeof setTimeout> | undefined;
function flush() {
  if (saveTimer === undefined) return;
  clearTimeout(saveTimer);
  saveTimer = undefined;
  const { records, meta, autoCovers } = state;
  storage.setItem(STORAGE_KEY, JSON.stringify({ records, meta, autoCovers })).then(
    () => state.saveError && set({ saveError: undefined }),
    () => set({ saveError: "Não foi possível salvar neste aparelho. Verifique o espaço livre." }),
  );
}
function scheduleSave() {
  if (saveTimer !== undefined) clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 200);
}

let started = false;
export async function init(): Promise<void> {
  if (started) return;
  started = true;
  const raw = await storage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      const saved = JSON.parse(raw) as {
        records?: Records;
        meta?: Partial<Meta>;
        autoCovers?: Record<string, AutoCovers>;
      };
      state = { ...state, records: saved.records ?? {}, autoCovers: saved.autoCovers ?? {}, meta: { ...emptyMeta, ...saved.meta } };
    } catch {
      // Keep the unreadable copy aside instead of overwriting it.
      await storage.setItem(`${STORAGE_KEY}/corrompido`, raw);
    }
  }
  set({ ready: true });
  void fillCovers();
  if (cloudConfigured) onAccount(handleAccount);
}

AppState.addEventListener("change", (s) => {
  if (s === "active") {
    scheduleSync(0);
    void fillCovers();
  }
  else flush();
});

// ---------- local edits ----------

/** Strictly increasing, so two quick edits never share a timestamp. */
let lastStamp = 0;
function stamp(atLeast: number): number {
  // A device with a slow clock must still win over the copy it edited.
  lastStamp = Math.max(Date.now(), lastStamp + 1, atLeast + 1);
  return lastStamp;
}

function write(recs: Rec[]) {
  if (!recs.length) return;
  const records = { ...state.records };
  const dirty = new Set(state.meta.dirty);
  for (const r of recs) {
    records[r.id] = r;
    dirty.add(r.id);
  }
  set({ records, meta: { ...state.meta, dirty: [...dirty] } });
  scheduleSave();
  scheduleSync(600);
  if (recs.some((r) => r.kind === "collection" || r.kind === "prefs")) void fillCovers();
}

/** Saves records as edits made now. */
export function put(...recs: Rec[]): void {
  write(recs.map((r) => ({ ...r, updatedAt: stamp(state.records[r.id]?.updatedAt ?? 0) })));
}

/** Adds starter records, leaving alone any id that already exists. */
export function addSeed(recs: Rec[]): void {
  const live = recs.filter((r) => !state.records[r.id] || state.records[r.id]!.deleted);
  // Coming back from a deletion is a real edit and needs a new timestamp.
  put(...live.filter((r) => state.records[r.id]));
  write(live.filter((r) => !state.records[r.id]));
}

export function remove(...ids: string[]): void {
  put(
    ...ids.flatMap((id) => {
      const r = state.records[id];
      return r ? [{ ...r, deleted: true }] : [];
    }),
  );
}

export function setOnboarded(): void {
  set({ meta: { ...state.meta, onboarded: true } });
  scheduleSave();
}

// ---------- automatic covers ----------

let filling = false;
/** Finds covers for collections not looked up yet, one at a time. */
export async function fillCovers(): Promise<void> {
  if (filling) return;
  filling = true;
  const tried = new Set<string>();
  try {
    for (;;) {
      const lib = getLibrary();
      if (!lib.prefs.autoCovers) break;
      const next = lib.collections.find((c) => !tried.has(c.id + coverKey(c)) && state.autoCovers[c.id]?.key !== coverKey(c));
      if (!next) break;
      tried.add(next.id + coverKey(next));
      try {
        await findCovers(next);
      } catch {
        // Offline or the service is down: tried again when the app reopens.
      }
    }
  } finally {
    filling = false;
    set({ searchingCovers: undefined });
  }
}

/** Looks one collection up now. Returns how many volumes got a cover. */
export async function findCovers(c: Collection): Promise<number> {
  set({ searchingCovers: c.title });
  try {
    const { partial, ...found } = await seriesCovers(c);
    // An empty key makes the next opening of the app look again.
    set({ autoCovers: { ...state.autoCovers, [c.id]: { key: partial ? "" : coverKey(c), ...found } } });
    scheduleSave();
    return Object.keys(found.volumes).filter((n) => Number(n) <= c.totalVolumes).length;
  } finally {
    if (!filling) set({ searchingCovers: undefined });
  }
}

// ---------- cover photos ----------

const uris = new Map<string, Promise<string | undefined>>();

export async function storeCover(id: string, bytes: Uint8Array): Promise<void> {
  await saveCoverBytes(id, bytes);
  uris.delete(id);
  set({ meta: { ...state.meta, pendingCovers: [...new Set([...state.meta.pendingCovers, id])] } });
  scheduleSave();
  scheduleSync(600);
}

/** Local file of a photo, fetched from the account the first time. */
export function coverUri(id: string): Promise<string | undefined> {
  let p = uris.get(id);
  if (!p) {
    p = (async () => {
      const local = await coverFileUri(id);
      if (local || !state.account) return local;
      const bytes = await downloadCover(state.account.id, id);
      if (!bytes) return undefined;
      await saveCoverBytes(id, bytes);
      return coverFileUri(id);
    })().catch(() => undefined);
    uris.set(id, p);
    // Not found yet (offline, or still uploading elsewhere): allow a retry.
    void p.then((uri) => {
      if (!uri) uris.delete(id);
    });
  }
  return p;
}

// ---------- account and sync ----------

let running = false;
let again = false;
let syncTimer: ReturnType<typeof setTimeout> | undefined;
let stopRealtime: (() => void) | undefined;
let poll: ReturnType<typeof setInterval> | undefined;

function handleAccount(account: Account | undefined) {
  if (account?.id === state.account?.id) return;
  if (!account) {
    stopSync();
    set({ account: undefined, sync: "local" });
    return;
  }
  const { ownerId, dirty, pendingCovers } = state.meta;
  if (ownerId && ownerId !== account.id) {
    const pending = dirty.length + pendingCovers.length;
    if (pending) {
      set({
        syncError: `Este aparelho guarda ${pending} mudança(s) de outra conta que ainda não subiram. Entre naquela conta para enviá-las, ou apague a biblioteca deste aparelho antes de trocar.`,
      });
      void signOut().catch(() => {});
      return;
    }
    // The other account's library is safe in the cloud: make room.
    set({ records: {}, autoCovers: {}, meta: { ...emptyMeta } });
  }
  set({
    account,
    syncError: undefined,
    meta: { ...state.meta, ownerId: account.id, onboarded: true },
  });
  scheduleSave();
  startSync(account.id);
}

function stopSync() {
  stopRealtime?.();
  stopRealtime = undefined;
  if (poll) clearInterval(poll);
  if (syncTimer) clearTimeout(syncTimer);
}

function startSync(userId: string) {
  stopSync();
  // A full pull on start covers anything a cursor-based pull could miss.
  void syncNow(true);
  stopRealtime = subscribeRemote(userId, () => scheduleSync(150));
  poll = setInterval(() => void syncNow(), 60_000);
}

function scheduleSync(delay: number) {
  if (!state.account) return;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => void syncNow(), delay);
}

export async function syncNow(full = false): Promise<void> {
  const userId = state.account?.id;
  if (!userId) return;
  if (running) {
    again = true;
    return;
  }
  running = true;
  // Stops a round from touching the library after an account change.
  const current = () => {
    if (state.account?.id !== userId) throw new Error("Conta desconectada.");
  };
  set({ sync: "syncing" });
  try {
    for (const id of state.meta.pendingCovers) {
      const bytes = await readCoverBytes(id);
      if (bytes) await uploadCover(userId, id, bytes);
      current();
      set({ meta: { ...state.meta, pendingCovers: state.meta.pendingCovers.filter((x) => x !== id) } });
      scheduleSave();
    }
    await syncOnce(
      () => {
        current();
        return { records: state.records, dirty: state.meta.dirty, lastSeq: state.meta.lastSeq };
      },
      ({ records, ...meta }) => {
        set({ records: records ?? state.records, meta: { ...state.meta, ...meta } });
        scheduleSave();
      },
      remoteFor(userId),
      { full },
    );
    set({ sync: "ok", syncError: undefined, lastSyncAt: Date.now() });
    void fillCovers();
  } catch (e) {
    if (state.account?.id === userId)
      set({ sync: "offline", syncError: e instanceof Error ? e.message : "Falha ao sincronizar." });
  } finally {
    running = false;
    if (again) {
      again = false;
      scheduleSync(100);
    }
  }
}

/** Empties this device only. What is in the account stays there. */
export async function eraseDevice(): Promise<void> {
  if (state.account) await signOut();
  stopSync();
  set({ records: {}, autoCovers: {}, meta: { ...emptyMeta }, account: undefined, sync: "local", syncError: undefined });
  uris.clear();
  await clearCoverFiles();
  scheduleSave();
}
