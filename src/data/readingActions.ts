// Everything that changes the yearly reading list, with its history.
import * as Crypto from "expo-crypto";
import { monthOf, today } from "../domain/dates";
import { getVolume, goalId, type CollectionType, type PlanChange, type Reading } from "../domain/model";
import { listTitles, normalizeReading, readingTitle, spread, volumePatch } from "../domain/reading";
import { updateVolume } from "./actions";
import { getLibrary, put, remove } from "./store";

function note(change: Pick<PlanChange, "what" | "title" | "from" | "to"> & { year?: string }): PlanChange {
  const year = change.year ?? (change.from ?? change.to ?? today()).slice(0, 4);
  return { ...change, year, id: Crypto.randomUUID(), kind: "planChange", updatedAt: 0, at: Date.now() };
}

export interface ReadingDraft {
  title: string;
  author: string;
  type: CollectionType;
  collectionId?: string;
  /** Empty for a book that is not split in volumes. */
  numbers: number[];
  cover?: string;
  pages?: number;
  when: string;
  /** Volumes per month from `when` on; 0 puts them all there. */
  perMonth: number;
  /** Goes in as already read in that month. */
  read: boolean;
}

/** Puts one reading per volume on the list. */
export function addReadings({ numbers, perMonth, read, when, ...work }: ReadingDraft): void {
  const lib = getLibrary();
  const now = today();
  const months = spread(when, Math.max(1, numbers.length), perMonth);
  const added = months.map((month, i): Reading => {
    const number = numbers[i];
    const known = !!work.collectionId && !!number && getVolume(lib, work.collectionId, number).read;
    return {
      ...work,
      id: Crypto.randomUUID(),
      kind: "reading",
      updatedAt: 0,
      number,
      when: month,
      order: Date.now() + i,
      status: read ? "lida" : "programada",
      reread: known && !read,
      finished: read ? (month === monthOf(now) ? now : month) : undefined,
      notes: "",
    };
  });
  put(
    ...added,
    ...[...new Set(months)].map((to) => note({ what: "entrou", title: listTitles(lib, added.filter((r) => r.when === to)), to })),
  );
  added.forEach(syncVolume);
}

/** Volume and list entry tell the same story about being read. */
function syncVolume(r: Reading) {
  const patch = volumePatch(r);
  const lib = getLibrary();
  if (!patch || !lib.byId[r.collectionId!]) return;
  const v = getVolume(lib, r.collectionId!, r.number!);
  if (v.read !== patch.read || v.reading !== patch.reading) updateVolume(r.collectionId!, r.number!, patch);
}

/** Saves an edited reading, noting moves and givings up. */
export function saveReading(next: Reading): void {
  const lib = getLibrary();
  const old = lib.readings.find((r) => r.id === next.id);
  if (!old) return;
  const saved = normalizeReading(next, today());
  const title = readingTitle(lib, saved);
  const changes: PlanChange[] = [];
  if (saved.when !== old.when) {
    saved.order = Date.now();
    changes.push(note({ what: "mudou", title, from: old.when, to: saved.when }));
  }
  if (saved.status === "abandonada" && old.status !== "abandonada") changes.push(note({ what: "abandonada", title, from: saved.when }));
  if (old.status === "abandonada" && saved.status !== "abandonada") changes.push(note({ what: "retomada", title, to: saved.when }));
  put(saved, ...changes);
  if (saved.status !== old.status) syncVolume(saved);
}

/** Moves several readings to one month. */
export function moveReadings(list: Reading[], when: string): void {
  const lib = getLibrary();
  const moving = list.filter((r) => r.when !== when);
  const origins = [...new Set(moving.map((r) => r.when))];
  put(
    ...moving.map((r, i) => ({ ...r, when, order: Date.now() + i })),
    ...origins.map((from) =>
      note({ what: "mudou", title: listTitles(lib, moving.filter((r) => r.when === from)), from, to: when }),
    ),
  );
}

export function removeReading(r: Reading): void {
  put(note({ what: "saiu", title: readingTitle(getLibrary(), r), from: r.when }));
  remove(r.id);
}

/** Moves a reading one place up among the ones planned with it. */
export function moveUpReading(id: string, planned: Reading[]): void {
  const list = [...planned];
  const i = list.findIndex((r) => r.id === id);
  if (i < 1) return;
  [list[i - 1], list[i]] = [list[i]!, list[i - 1]!];
  put(...list.flatMap((r, n) => (r.order === n + 1 ? [] : [{ ...r, order: n + 1 }])));
}

export function saveGoal(year: string, goal: { comics: number; books: number }): void {
  const old = getLibrary().goals[year];
  const changes = (["books", "comics"] as const)
    .filter((k) => goal[k] !== (old?.[k] ?? 0))
    .map((k) => note({ what: "meta", title: k === "books" ? "Livros" : "Mangás e HQs", year, from: String(old?.[k] ?? 0), to: String(goal[k]) }));
  put({ id: goalId(year), kind: "goal", updatedAt: 0, year, ...goal }, ...changes);
}
