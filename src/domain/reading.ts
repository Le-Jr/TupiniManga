// The yearly reading list: what is planned for each month, what was read and
// how that compares with the goal.
import { addMonths, dayShort, monthLong, monthName, monthOf } from "./dates.ts";
import {
  ranges,
  typeLabel,
  volumeArt,
  type Art,
  type Collection,
  type CollectionType,
  type Goal,
  type Library,
  type PlanChange,
  type Reading,
  type ReadingStatus,
  type Volume,
} from "./model.ts";
import { fold } from "./search.ts";

export const readingStatusLabel: Record<ReadingStatus, string> = {
  programada: "Programada",
  lendo: "Lendo",
  lida: "Lida",
  abandonada: "Abandonada",
};

/** Books and volumes take very different time, so each has its own goal. */
export type Shelf = "books" | "comics";
export const shelfLabel: Record<Shelf, string> = { books: "Livros", comics: "Mangás e HQs" };
export const shelfOf = (type: CollectionType): Shelf => (type === "livro" ? "books" : "comics");

// ---------- where a reading is ----------

const hasMonth = (when: string) => when.length === 7;

/**
 * Month a reading shows up in (or the year alone, without one). Until it is
 * read that is the plan; then it is when it was finished. What is being read
 * follows the current month, so it is never left behind.
 */
export function placeOf(r: Reading, today: string): string {
  if (r.status === "lida") return (r.finished ?? r.when).slice(0, 7);
  if (r.status === "lendo") return monthOf(today);
  return r.when;
}

const STATUS_ORDER: Record<ReadingStatus, number> = { lendo: 0, programada: 1, lida: 2, abandonada: 3 };
export function compareReadings(a: Reading, b: Reading): number {
  return (
    STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
    (a.status === "lida" ? (a.finished ?? "").localeCompare(b.finished ?? "") : 0) ||
    a.order - b.order ||
    a.title.localeCompare(b.title, "pt-BR") ||
    (a.number ?? 0) - (b.number ?? 0)
  );
}

export interface YearList {
  /** January first. */
  months: { month: string; items: Reading[] }[];
  /** In the year, with no month chosen. */
  someday: Reading[];
}
export function yearList(readings: Reading[], year: string, today: string): YearList {
  const months = Array.from({ length: 12 }, (_, i) => ({ month: addMonths(`${year}-01`, i), items: [] as Reading[] }));
  const someday: Reading[] = [];
  for (const r of readings) {
    const place = placeOf(r, today);
    if (place.slice(0, 4) !== year) continue;
    (hasMonth(place) ? months[Number(place.slice(5)) - 1]!.items : someday).push(r);
  }
  for (const m of months) m.items.sort(compareReadings);
  return { months, someday: someday.sort(compareReadings) };
}

/** Planned for a month (or year) that is over, and not started. */
export function leftBehind(readings: Reading[], today: string): Reading[] {
  const month = monthOf(today);
  return readings
    .filter((r) => r.status === "programada" && r.when < (hasMonth(r.when) ? month : month.slice(0, 4)))
    .sort((a, b) => a.when.localeCompare(b.when) || compareReadings(a, b));
}

// ---------- goal ----------

export interface Tally {
  read: number;
  /** Planned or being read. */
  ahead: number;
  goal: number;
}
export function tally(items: Reading[], shelf: Shelf, goal: Goal | undefined): Tally {
  const mine = items.filter((r) => shelfOf(r.type) === shelf);
  return {
    read: mine.filter((r) => r.status === "lida").length,
    ahead: mine.filter((r) => r.status === "lendo" || r.status === "programada").length,
    goal: goal?.[shelf] ?? 0,
  };
}

/** 0 to 1: towards the goals, or through the list when there is none. */
export function yearProgress(tallies: Tally[]): number {
  const goals = tallies.filter((t) => t.goal > 0);
  if (goals.length) return goals.reduce((sum, t) => sum + Math.min(1, t.read / t.goal), 0) / goals.length;
  const read = tallies.reduce((sum, t) => sum + t.read, 0);
  const all = tallies.reduce((sum, t) => sum + t.read + t.ahead, 0);
  return all ? read / all : 0;
}

/** Readings ahead (or behind, when negative) of a steady pace to the goal. */
export function pace(t: Tally, year: string, today: string): number {
  const at = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
  const start = at(`${year}-01-01`);
  const share = (at(today) - start) / (at(`${Number(year) + 1}-01-01`) - start);
  return t.read - Math.floor(t.goal * Math.min(1, Math.max(0, share)));
}

// ---------- titles and covers ----------

const single = (lib: Library, r: Reading) => !!r.collectionId && lib.byId[r.collectionId]?.totalVolumes === 1;

export function readingTitle(lib: Library, r: Reading): string {
  const title = (r.collectionId && lib.byId[r.collectionId]?.title) || r.title;
  return r.number && !single(lib, r) ? `${title} ${r.number}` : title;
}

export function readingArt(lib: Library, r: Reading): Art & { number?: number } {
  const c = r.collectionId ? lib.byId[r.collectionId] : undefined;
  const number = single(lib, r) ? undefined : r.number;
  if (c && r.number) return { ...volumeArt(lib, c, r.number), number };
  return { cover: r.cover, borrowed: true, number };
}

/** "Mangá de Osamu Tezuka" */
export const byline = (r: Pick<Reading, "type" | "author">) => (r.author ? `${typeLabel[r.type]} de ${r.author}` : typeLabel[r.type]);

/** "Monster 1–3, Duna" */
export function listTitles(lib: Library, readings: Reading[]): string {
  const groups = new Map<string, number[]>();
  for (const r of readings) {
    const numbered = r.number && !single(lib, r);
    const title = numbered ? readingTitle(lib, { ...r, number: undefined }) : readingTitle(lib, r);
    const numbers = groups.get(title) ?? [];
    groups.set(title, numbered ? [...numbers, r.number!] : numbers);
  }
  return [...groups].map(([title, n]) => (n.length ? `${title} ${ranges(n.sort((a, b) => a - b))}` : title)).join(", ");
}

/** "março", with the year when it is not the one being looked at. */
export function whenName(when: string, year: string): string {
  if (!hasMonth(when)) return when === year ? "sem mês" : `sem mês em ${when}`;
  return when.startsWith(year) ? monthName(when) : monthLong(when);
}

/** What the row says under the title. */
export function readingState(r: Reading, owned: boolean): string {
  const again = r.reread ? "Releitura" : "";
  switch (r.status) {
    case "lida": {
      const f = r.finished ?? r.when;
      const planned = hasMonth(r.when) && r.when !== f.slice(0, 7) ? `estava em ${whenName(r.when, f.slice(0, 4))}` : "";
      return [`Lida em ${f.length === 10 ? dayShort(f) : monthName(f)}`, planned].filter(Boolean).join(", ");
    }
    case "lendo":
      return r.page && r.pages ? `Página ${r.page} de ${r.pages}` : r.started ? `Lendo desde ${dayShort(r.started)}` : "Lendo";
    case "abandonada":
      return "Abandonada";
    default:
      return again || (owned ? "" : "Falta comprar");
  }
}

// ---------- changing the list ----------

/** The same book typed twice, or found in two places, is still one. */
const workKey = (type: CollectionType, title: string) => `${shelfOf(type)}|${fold(title)}`;
export function alreadyListed(
  lib: Library,
  x: { type: CollectionType; title: string; number?: number },
): Reading | undefined {
  const key = workKey(x.type, x.number ? `${x.title} ${x.number}` : x.title);
  return lib.readings.find(
    (r) => (r.status === "programada" || r.status === "lendo") && workKey(r.type, readingTitle(lib, r)) === key,
  );
}

/** "1-3, 5" -> [1, 2, 3, 5]; undefined when it is not a list of volumes. */
export function parseVolumes(text: string, max: number): number[] | undefined {
  const out = new Set<number>();
  for (const part of text.split(/,|;| e /).map((p) => p.trim()).filter(Boolean)) {
    const m = /^(\d{1,3})(?:\s*(?:-|–|a)\s*(\d{1,3}))?$/.exec(part);
    const from = Number(m?.[1]);
    const to = Number(m?.[2] ?? m?.[1]);
    if (!m || from < 1 || to < from || to > max) return undefined;
    for (let n = from; n <= to; n++) out.add(n);
  }
  return [...out].sort((a, b) => a - b);
}

/** Month of each of `count` readings, `perMonth` at a time; 0 = all at once. */
export function spread(when: string, count: number, perMonth: number): string[] {
  return Array.from({ length: count }, (_, i) =>
    perMonth && hasMonth(when) ? addMonths(when, Math.floor(i / perMonth)) : when,
  );
}

/** Keeps dates consistent with the state. */
export function normalizeReading(r: Reading, today: string): Reading {
  const out = { ...r };
  if (out.status === "lida") out.finished ??= today;
  else out.finished = undefined;
  if (out.status === "lendo") out.started ??= today;
  if (out.status === "programada") out.started = undefined;
  if (out.page && out.pages) out.page = Math.min(out.page, out.pages);
  return out;
}

/** Readings that change because their volume was changed elsewhere. */
export function followVolume(lib: Library, old: Volume, next: Volume, today: string): Reading[] {
  if (old.read === next.read && old.reading === next.reading) return [];
  const status = (r: Reading): ReadingStatus => {
    const open = r.status === "programada" || r.status === "lendo";
    if (next.read) return open ? "lida" : r.status;
    if (open || (r.status === "lida" && old.read)) return next.reading ? "lendo" : "programada";
    return r.status;
  };
  return lib.readings.flatMap((r) => {
    if (r.collectionId !== next.collectionId || r.number !== next.number || r.reread) return [];
    const to = status(r);
    return to === r.status ? [] : [normalizeReading({ ...r, status: to }, today)];
  });
}

/** What a list entry says about its volume; undefined when it says nothing. */
export function volumePatch(r: Reading): Pick<Volume, "read" | "reading"> | undefined {
  if (!r.collectionId || !r.number || r.reread) return undefined;
  return { read: r.status === "lida", reading: r.status === "lendo" };
}

// ---------- history ----------

/** The sentence after the title in the history. */
export function changeText(ch: PlanChange): string {
  const at = (when: string | undefined) => (when ? whenName(when, ch.year) : "");
  const into = (when: string | undefined) => (when && hasMonth(when) ? `em ${at(when)}` : at(when));
  switch (ch.what) {
    case "entrou":
      return `entrou ${into(ch.to)}`;
    case "mudou":
      return `de ${at(ch.from)} para ${at(ch.to)}`;
    case "saiu":
      return `saiu da lista, estava ${into(ch.from)}`;
    case "abandonada":
      return "abandonada";
    case "retomada":
      return `de volta ${into(ch.to)}`;
    case "meta":
      return ch.from && ch.from !== "0" ? `meta de ${ch.from} para ${ch.to}` : `meta de ${ch.to}`;
  }
}

/** Changes that touch a year's list, newest first. */
export const changesOf = (lib: Library, year: string) =>
  lib.planChanges.filter((ch) => ch.year === year || (ch.what !== "meta" && !!ch.to?.startsWith(year)));

/** Unread volumes in hand, the natural candidates for the list. */
export function waiting(lib: Library, c: Collection): number[] {
  return Object.values(lib.volumes[c.id] ?? {})
    .filter((v) => (v.purchased || v.received) && !v.read && v.number <= c.totalVolumes)
    .map((v) => v.number)
    .sort((a, b) => a - b);
}
