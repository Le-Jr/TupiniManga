import {
  getVolume,
  statusLabel,
  typeLabel,
  volumeStatus,
  volumeStatusLabel,
  type Collection,
  type Library,
  type Volume,
} from "./model.ts";

export const fold = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export interface SearchResult {
  collections: Collection[];
  volumes: { collection: Collection; volume: Volume }[];
}

/**
 * "Tezuka" finds collections; "vol 3" finds every volume 3; "death note 3"
 * finds that one; "desejado" finds volumes in that state.
 */
export function search(lib: Library, query: string): SearchResult {
  let text = fold(query);
  const out: SearchResult = { collections: [], volumes: [] };
  if (!text) return out;
  const explicit = /(?:^|\s)(?:volumes?|vol\.?|v|#|n[ºo°]?\.?)\s*(\d+)(?=\s|$)/.exec(text);
  let number: number | undefined;
  if (explicit) {
    number = Number(explicit[1]);
    text = (text.slice(0, explicit.index) + " " + text.slice(explicit.index + explicit[0].length)).trim();
  }
  const hay = (c: Collection) =>
    fold([c.title, c.author, c.publisher, typeLabel[c.type], statusLabel[c.status]].join(" "));
  const words = (s: string) => s.split(/\s+/).filter(Boolean);
  const matches = (h: string, w: string[]) => w.every((x) => h.includes(x));

  let w = words(text);
  if (number === undefined) {
    out.collections = lib.collections.filter((c) => matches(hay(c), w));
    const last = w.at(-1);
    if (!out.collections.length && last && /^\d+$/.test(last)) {
      number = Number(last);
      w = w.slice(0, -1);
    }
  }
  if (number !== undefined) {
    const n = number;
    for (const c of lib.collections)
      if (n >= 1 && n <= c.totalVolumes && matches(hay(c), w))
        out.volumes.push({ collection: c, volume: getVolume(lib, c.id, n) });
    return out;
  }
  // Volumes by their own words: title, place, state, ISBN.
  for (const c of lib.collections) {
    const base = hay(c);
    for (const v of Object.values(lib.volumes[c.id] ?? {})) {
      if (v.number > c.totalVolumes) continue;
      const own = fold([v.title, v.place, v.isbn, v.lentTo, volumeStatusLabel[volumeStatus(v)]].join(" "));
      if (w.some((x) => own.includes(x)) && matches(`${base} ${own}`, w))
        out.volumes.push({ collection: c, volume: v });
    }
  }
  return out;
}
