// Decides which volume a book title refers to. Strict on purpose: a wrong
// cover is worse than none in an app meant to prevent duplicate purchases.
import { fold } from "./search.ts";

const plain = (s: string) =>
  fold(s).replace(/['’]s\b/g, "").replace(/[^\p{L}\p{N}#/.\-]+/gu, " ").trim();

/** "Death Note, Vol. 3" + "Death Note" -> 3. Undefined when unsure. */
export function volumeFromTitle(bookTitle: string, series: string): number | undefined {
  const book = plain(bookTitle);
  const name = plain(series);
  const at = ` ${book} `.indexOf(` ${name} `);
  if (!name || at < 0) return undefined;
  const rest = book.slice(at + name.length).trim();
  // Nothing may follow the series name but the number itself, which leaves
  // out omnibus ("#1-2"), "Black Edition 3" and the like.
  const m = /^(?:[-.]\s*)?(?:(?:volume|vol|tome|tomo|band|v|n|no|#)\.?\s*)?#?0*(\d{1,3})$/.exec(rest);
  const n = m ? Number(m[1]) : 0;
  return n > 0 ? n : undefined;
}

/** True when the book shares at least one surname-like word with `author`. */
export function sameAuthor(bookAuthors: string[], author: string): boolean {
  const words = plain(author).split(" ").filter((w) => w.length > 2);
  if (!words.length) return true;
  const have = new Set(plain(bookAuthors.join(" ")).split(" "));
  return words.some((w) => have.has(w));
}

export interface MdCover {
  volume: string | null;
  fileName: string;
  locale: string | null;
}
const LOCALES = ["pt-br", "pt", "ja", "en"];

/** One file per whole volume, in the edition closest to the reader's. */
export function pickVolumeCovers(covers: MdCover[]): Map<number, string> {
  const rank = (c: MdCover) => {
    const i = LOCALES.indexOf(c.locale ?? "");
    return i < 0 ? LOCALES.length : i;
  };
  const best = new Map<number, MdCover>();
  for (const c of covers) {
    // "1.1" and the like are alternate covers.
    if (!/^\d{1,3}$/.test(c.volume ?? "")) continue;
    const n = Number(c.volume);
    const old = best.get(n);
    if (n > 0 && (!old || rank(c) < rank(old))) best.set(n, c);
  }
  return new Map([...best].sort((a, b) => a[0] - b[0]).map(([n, c]) => [n, c.fileName]));
}

export interface SeriesOption {
  /** Official titles only: anthologies list the main series as a nickname. */
  titles: string[];
  authors: string[];
  volumes: number | null;
}
/** The series a collection refers to, among spin-offs with similar names. */
export function pickSeries<T extends SeriesOption>(
  options: T[],
  c: { title: string; author: string; totalVolumes?: number },
): T | undefined {
  const name = fold(c.title);
  const score = (o: T) =>
    (o.titles.some((t) => fold(t) === name) ? 0 : 1000) +
    (o.volumes && c.totalVolumes ? Math.min(900, Math.abs(o.volumes - c.totalVolumes)) : 900);
  return options
    .filter((o) => sameAuthor(o.authors, c.author))
    .sort((a, b) => score(a) - score(b))[0];
}
