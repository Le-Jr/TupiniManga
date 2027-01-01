import * as Crypto from "expo-crypto";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { readBackup, writeBackup, type Backup } from "../domain/backup";
import { monthOf, today } from "../domain/dates";
import {
  blankVolume,
  budgetId,
  getVolume,
  isOwned,
  type Collection,
  type Expense,
  type Prefs,
  type Volume,
} from "../domain/model";
import { followVolume } from "../domain/reading";
import { cannotConclude, normalizeVolume } from "../domain/rules";
import { bytesFromUri, readCoverBytes } from "../services/coverFiles";
import { pickTextFile, saveTextFile } from "../services/textFiles";
import { seedRecords } from "./seed";
import { addSeed, getLibrary, getState, put, remove, setOnboarded, storeCover } from "./store";

export function startWithSeed() {
  addSeed(seedRecords());
  setOnboarded();
}

export function newCollection(): Collection {
  return {
    id: Crypto.randomUUID(),
    kind: "collection",
    updatedAt: 0,
    title: "",
    author: "",
    publisher: "",
    type: "manga",
    totalVolumes: 1,
    ongoing: false,
    short: false,
    status: "avaliacao",
    priority: "baixa",
    notes: "",
  };
}

/** Returns what prevented saving, if anything. */
export function saveCollection(c: Collection): string | undefined {
  const lib = getLibrary();
  const title = c.title.trim();
  if (!title) return "Dê um nome à coleção.";
  const lost = Object.values(lib.volumes[c.id] ?? {}).filter((v) => isOwned(v) && v.number > c.totalVolumes);
  if (lost.length) return `Você tem o volume ${Math.max(...lost.map((v) => v.number))}; o total não pode ser menor.`;
  if (c.status === "concluida") {
    const why = cannotConclude(lib, c);
    if (why) return `Ainda não dá para concluir. ${why}`;
  }
  put({ ...c, title, author: c.author.trim(), publisher: c.publisher.trim() });
  return undefined;
}

/** Adds a collection from the search, with the volumes already owned. */
export function addCollection(c: Collection, owned: number[]): string | undefined {
  const why = saveCollection(c.status === "futura" ? { ...c, queue: endOfQueue() } : c);
  if (why) return why;
  put(...owned.map((n) => ({ ...blankVolume(c.id, n), purchased: true, received: true })));
  return undefined;
}

export const queueOf = (lib = getLibrary()) => lib.collections.filter((c) => c.status === "futura");
/** Later than any position already given, so it goes to the end. */
const endOfQueue = () => Date.now();

/** Moves a collection one place up in the queue, renumbering it. */
export function moveUpQueue(id: string) {
  const list = queueOf();
  const i = list.findIndex((c) => c.id === id);
  if (i < 1) return;
  [list[i - 1], list[i]] = [list[i]!, list[i - 1]!];
  put(...list.flatMap((c, n) => (c.queue === n + 1 ? [] : [{ ...c, queue: n + 1 }])));
}

export function startCollection(c: Collection) {
  put({ ...c, status: "ativa", queue: undefined });
}

export function deleteCollection(id: string) {
  remove(id, ...Object.values(getLibrary().volumes[id] ?? {}).map((v) => v.id));
}

export interface VolumeOutcome {
  /** The collection stopped being "concluída" (a volume left it). */
  reopened?: boolean;
  /** Every volume is now owned and it can be concluded. */
  completed?: boolean;
}

/**
 * The one way to change a volume; keeps the collection status honest and the
 * yearly reading list up to date.
 */
export function updateVolume(collectionId: string, n: number, patch: Partial<Volume>): VolumeOutcome {
  const before = getLibrary();
  const old = getVolume(before, collectionId, n);
  const next = normalizeVolume({ ...old, ...patch });
  put(next, ...followVolume(before, old, next, today()));
  const lib = getLibrary();
  const c = lib.byId[collectionId];
  if (!c || isOwned(old) === isOwned(next)) return {};
  const done = !cannotConclude(lib, c);
  if (c.status === "concluida" && !done) {
    put({ ...c, status: "ativa" });
    return { reopened: true };
  }
  return { completed: done && c.status !== "concluida" };
}

export interface Purchase {
  price?: number;
  date: string;
  place: string;
  received: boolean;
  impulse: boolean;
}

/** Rule 4: an owned volume is never bought again by accident. */
export function buyVolume(collectionId: string, n: number, p: Purchase): VolumeOutcome | "duplicada" {
  if (isOwned(getVolume(getLibrary(), collectionId, n))) return "duplicada";
  return updateVolume(collectionId, n, { ...p, purchased: true, gift: false });
}

export function saveExpense(e: Omit<Expense, "id" | "kind" | "updatedAt"> & { id?: string }) {
  put({ ...e, id: e.id ?? Crypto.randomUUID(), kind: "expense", updatedAt: 0 });
}
export const deleteExpense = (id: string) => remove(id);

export function saveBudget(limit: number, month = monthOf(today())) {
  put({ id: budgetId(month), kind: "budget", updatedAt: 0, month, limit });
}

export function savePrefs(patch: Partial<Prefs>) {
  put({ ...getLibrary().prefs, ...patch });
}

// ---------- covers ----------

/** Shrinks and stores a photo; returns the value for a `cover` field. */
export async function coverFromPhoto(uri: string): Promise<string> {
  const image = await ImageManipulator.manipulate(uri).resize({ width: 720 }).renderAsync();
  const file = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  const id = Crypto.randomUUID();
  await storeCover(id, await bytesFromUri(file.uri));
  return `cover:${id}`;
}

// ---------- backup ----------

const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function toBase64(b: Uint8Array): string {
  const out: string[] = [];
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i]! << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    out.push(
      CHARS[n >> 18]! + CHARS[(n >> 12) & 63]! +
        (i + 1 < b.length ? CHARS[(n >> 6) & 63]! : "=") +
        (i + 2 < b.length ? CHARS[n & 63]! : "="),
    );
  }
  return out.join("");
}
const fromBase64 = (s: string) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));

const photoIds = (records: object[]) =>
  records.flatMap((r) => {
    const cover = (r as { cover?: string }).cover;
    return cover?.startsWith("cover:") ? [cover.slice(6)] : [];
  });

export async function exportBackup(): Promise<void> {
  const records = Object.values(getState().records).filter((r) => !r.deleted);
  const covers: Record<string, string> = {};
  for (const id of photoIds(records)) {
    const bytes = await readCoverBytes(id);
    if (bytes) covers[id] = toBase64(bytes);
  }
  await saveTextFile(`tupinimanga-${today()}.json`, writeBackup(records, covers));
}

export async function chooseBackup(): Promise<Backup | undefined> {
  const text = await pickTextFile();
  return text === undefined ? undefined : readBackup(text);
}

/** Backup records replace the current ones; anything else is kept. */
export async function restoreBackup(b: Backup): Promise<void> {
  for (const [id, data] of Object.entries(b.covers)) {
    try {
      await storeCover(id, fromBase64(data));
    } catch {
      // One damaged photo should not prevent restoring the library.
    }
  }
  put(...b.records);
  setOnboarded();
}
