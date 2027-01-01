// Public catalogues, no key needed:
// - AniList: finds a manga series (title, authors, number of volumes);
// - MangaDex: one cover per volume, Brazilian edition first when it exists;
// - Open Library: comics and books, and a fallback for manga.
import { pickSeries, pickVolumeCovers, sameAuthor, volumeFromTitle, type MdCover } from "../domain/coverMatch.ts";
import type { AutoCovers, Collection, CollectionType } from "../domain/model.ts";
import { fold } from "../domain/search.ts";
import { MANGADEX, MANGADEX_HEADERS } from "./mangadex";

async function getJson<T>(url: string, init?: RequestInit): Promise<T | undefined> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 15_000);
  try {
    const res = await fetch(url, { ...init, signal: ctl.signal });
    if (res.status === 404 || res.status === 400) return undefined;
    if (!res.ok) throw new Error();
    return (await res.json()) as T;
  } catch {
    throw new Error("O catálogo não respondeu. Confira a conexão e tente de novo.");
  } finally {
    clearTimeout(timer);
  }
}
const query = (params: Record<string, string>) =>
  Object.entries(params)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");

// ---------- AniList ----------

interface Media {
  id: number;
  title: { romaji: string | null; english: string | null };
  synonyms: string[];
  volumes: number | null;
  status: string;
  startDate: { year: number | null };
  coverImage: { extraLarge: string | null };
  staff: { edges: { role: string; node: { name: { full: string } } }[] };
}

async function anilist(text: string): Promise<Media[]> {
  const res = await getJson<{ data: { Page: { media: Media[] } } }>("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      query: `query($s:String){Page(perPage:12){media(search:$s,type:MANGA,format_in:[MANGA,ONE_SHOT],isAdult:false){
        id title{romaji english} synonyms volumes status startDate{year} coverImage{extraLarge}
        staff(perPage:6){edges{role node{name{full}}}}}}}`,
      variables: { s: text },
    }),
  });
  return res?.data.Page.media ?? [];
}
const authorsOf = (m: Media) => [
  ...new Set(
    m.staff.edges.filter((e) => /^(story|art|original)/i.test(e.role)).map((e) => e.node.name.full),
  ),
];
const titlesOf = (m: Media) => [m.title.english, m.title.romaji, ...m.synonyms].filter((t): t is string => !!t);

// ---------- MangaDex ----------

interface MdManga {
  id: string;
  attributes: {
    title: Record<string, string>;
    altTitles: Record<string, string>[];
    links: Record<string, string> | null;
    lastVolume: string | null;
    status: string;
    year: number | null;
  };
  relationships: { type: string; attributes?: { name?: string; fileName?: string } }[];
}

async function mangadexCovers(titles: string[], anilistId: number | undefined): Promise<Map<number, string>> {
  const exact = new Set(titles.map(fold));
  for (const title of titles.slice(0, 3)) {
    const found = await getJson<{ data: MdManga[] }>(`${MANGADEX}/manga?${query({ title, limit: "25" })}`, { headers: MANGADEX_HEADERS });
    const list = found?.data ?? [];
    const matches = list.filter((m) =>
      anilistId
        ? m.attributes.links?.al === String(anilistId)
        : [m.attributes.title, ...m.attributes.altTitles].some((t) => Object.values(t).some((x) => exact.has(fold(x)))),
    );
    // Coloured or derived versions may point to the same series: the main
    // one is the one with the most volumes.
    let best = new Map<number, string>();
    for (const m of matches.slice(0, 3)) {
      const covers = await coversOf(m.id);
      if (covers.size > best.size) best = covers;
    }
    if (best.size) return best;
  }
  return new Map();
}

async function coversOf(id: string): Promise<Map<number, string>> {
  const covers: MdCover[] = [];
  for (let offset = 0; offset < 500; offset += 100) {
    const page = await getJson<{ total: number; data: { attributes: MdCover }[] }>(
      `${MANGADEX}/cover?${query({ "manga[]": id, limit: "100", offset: String(offset) })}`,
      { headers: MANGADEX_HEADERS },
    );
    covers.push(...(page?.data ?? []).map((d) => d.attributes));
    if (!page || offset + 100 >= page.total) break;
  }
  return new Map(
    [...pickVolumeCovers(covers)].map(([n, file]) => [n, `https://uploads.mangadex.org/covers/${id}/${file}.512.jpg`]),
  );
}

// ---------- Open Library ----------

interface Doc {
  title: string;
  cover_i?: number;
  author_name?: string[];
  first_publish_year?: number;
  number_of_pages_median?: number;
}
const olCover = (id: number) => `https://covers.openlibrary.org/b/id/${id}-L.jpg`;

async function openLibrary(params: Record<string, string>): Promise<Doc[]> {
  const res = await getJson<{ docs: Doc[] }>(
    `https://openlibrary.org/search.json?${query({ ...params, fields: "title,cover_i,author_name,first_publish_year,number_of_pages_median" })}`,
  );
  return res?.docs ?? [];
}

async function openLibrarySeries(title: string, author: string): Promise<{ series?: string; volumes: Map<number, string> }> {
  // One query per author: catalogues rarely credit everyone.
  const surnames = author
    .split(/,|&| e /)
    .map((a) => a.trim().split(/\s+/).at(-1) ?? "")
    .filter(Boolean);
  for (const surname of surnames.length ? surnames : [""]) {
    const docs = (await openLibrary({ title, limit: "200", ...(surname ? { author: surname } : {}) })).filter(
      (d) => d.cover_i && d.cover_i > 0 && sameAuthor(d.author_name ?? [], author),
    );
    const volumes = new Map<number, string>();
    for (const d of docs) {
      const n = volumeFromTitle(d.title, title);
      if (n && !volumes.has(n)) volumes.set(n, olCover(d.cover_i!));
    }
    const plain = docs.find((d) => fold(d.title) === fold(title)) ?? docs.find((d) => fold(d.title).startsWith(fold(title)));
    const series = volumes.get(1) ?? (plain && olCover(plain.cover_i!));
    if (series || volumes.size) return { series, volumes };
  }
  return { volumes: new Map() };
}

// ---------- what the app uses ----------

/** Covers for a whole collection; `partial` when a source did not answer. */
export async function seriesCovers(
  c: Pick<Collection, "title" | "author" | "type" | "anilistId"> & { totalVolumes?: number },
): Promise<Omit<AutoCovers, "key"> & { partial?: boolean }> {
  if (c.type === "hq") {
    // Issue numbers differ between countries, so a foreign "vol. 3" could be
    // another book altogether: only the series art is used.
    return { series: (await openLibrarySeries(c.title, c.author)).series, volumes: {} };
  }
  if (c.type === "livro") {
    const found = await openLibrarySeries(c.title, c.author);
    return { series: found.series, volumes: Object.fromEntries(found.volumes) };
  }
  if (c.anilistId) {
    // The exact series is known: often one catalogue is enough.
    const known = await mangadexCovers([c.title], c.anilistId).catch(() => new Map<number, string>());
    if (known.size) return { series: known.get(1), volumes: Object.fromEntries(known) };
  }
  let failure: unknown;
  let media: Media | undefined;
  try {
    const list = await anilist(c.title);
    media = c.anilistId
      ? list.find((m) => m.id === c.anilistId)
      : pickSeries(list.map((m) => ({ media: m, titles: [m.title.english ?? "", m.title.romaji ?? ""], authors: authorsOf(m), volumes: m.volumes })), c)?.media;
  } catch (e) {
    failure = e;
  }
  const id = c.anilistId ?? media?.id;
  let volumes = new Map<number, string>();
  try {
    volumes = await mangadexCovers([...new Set([...(media ? titlesOf(media).slice(0, 2) : []), c.title])], id);
  } catch (e) {
    failure = e;
  }
  let series = media?.coverImage.extraLarge ?? undefined;
  if (!volumes.size) {
    try {
      const found = await openLibrarySeries(c.title, c.author);
      volumes = found.volumes;
      series ??= found.series;
    } catch (e) {
      failure = e;
    }
  }
  if (!volumes.size && failure) throw failure;
  return { series: volumes.get(1) ?? series, volumes: Object.fromEntries(volumes), partial: !!failure };
}

export interface CatalogItem {
  key: string;
  title: string;
  author: string;
  type: CollectionType;
  /** Undefined when the catalogue does not know. */
  totalVolumes?: number;
  ongoing: boolean;
  year?: number;
  cover?: string;
  anilistId?: number;
  /** Of a book, when the catalogue knows. */
  pages?: number;
}

/** Stands in for AniList, which limits how often it answers. */
async function searchMangadex(text: string): Promise<CatalogItem[]> {
  const res = await getJson<{ data: MdManga[] }>(
    `${MANGADEX}/manga?${query({ title: text, limit: "12", "order[relevance]": "desc" })}&includes[]=author&includes[]=cover_art`,
    { headers: MANGADEX_HEADERS },
  );
  return (res?.data ?? []).map((m) => {
    const a = m.attributes;
    const file = m.relationships.find((r) => r.type === "cover_art")?.attributes?.fileName;
    const ended = a.status === "completed" || a.status === "cancelled";
    return {
      key: `md${m.id}`,
      title: a.title.en ?? Object.values(a.title)[0] ?? text,
      author: m.relationships.flatMap((r) => (r.type === "author" && r.attributes?.name ? [r.attributes.name] : [])).join(", "),
      type: "manga" as const,
      totalVolumes: ended && Number(a.lastVolume) >= 1 ? Math.floor(Number(a.lastVolume)) : undefined,
      ongoing: !ended,
      year: a.year ?? undefined,
      cover: file && `https://uploads.mangadex.org/covers/${m.id}/${file}.512.jpg`,
      anilistId: Number(a.links?.al) || undefined,
    };
  });
}

export async function searchCatalog(type: CollectionType, text: string): Promise<CatalogItem[]> {
  if (type === "manga") {
    let list: Media[];
    try {
      list = await anilist(text);
    } catch {
      return searchMangadex(text);
    }
    return list.map((m) => ({
      key: `al${m.id}`,
      title: m.title.english ?? m.title.romaji ?? text,
      author: authorsOf(m).join(", "),
      type,
      totalVolumes: m.volumes ?? undefined,
      ongoing: m.status === "RELEASING" || m.status === "HIATUS",
      year: m.startDate.year ?? undefined,
      cover: m.coverImage.extraLarge ?? undefined,
      anilistId: m.id,
    }));
  }
  const seen = new Set<string>();
  return (await openLibrary({ q: text, limit: "30" })).flatMap((d, i) => {
    const author = (d.author_name ?? []).slice(0, 2).join(", ");
    const id = fold(`${d.title}|${author}`);
    if (seen.has(id)) return [];
    seen.add(id);
    return [
      {
        key: `ol${i}`,
        title: d.title,
        author,
        type,
        ongoing: false,
        year: d.first_publish_year,
        cover: d.cover_i && d.cover_i > 0 ? olCover(d.cover_i) : undefined,
        pages: type === "livro" ? d.number_of_pages_median : undefined,
      },
    ];
  });
}

/** For series still running, whose total AniList leaves empty. */
export async function releasedVolumes(item: CatalogItem): Promise<number | undefined> {
  const { volumes } = await seriesCovers(item);
  const top = Math.max(0, ...Object.keys(volumes).map(Number));
  return top || undefined;
}

// ---------- choosing one cover by hand ----------

export interface CoverHit {
  url: string;
  title: string;
}
export async function searchCovers(text: string): Promise<CoverHit[]> {
  const docs = await openLibrary({ q: text, limit: "40" });
  return docs.flatMap((d) => (d.cover_i && d.cover_i > 0 ? [{ url: olCover(d.cover_i), title: d.title }] : []));
}

export function cleanIsbn(text: string): string | undefined {
  const s = text.replace(/[\s-]/g, "").toUpperCase();
  return /^(\d{13}|\d{9}[\dX])$/.test(s) ? s : undefined;
}

export async function lookupIsbn(isbn: string): Promise<{ title: string; cover?: string } | undefined> {
  const [br, ol] = await Promise.allSettled([
    getJson<{ title: string; cover_url: string | null }>(`https://brasilapi.com.br/api/isbn/v1/${isbn}`),
    openLibrary({ isbn, limit: "1" }),
  ]);
  if (br.status === "rejected" && ol.status === "rejected") throw br.reason;
  const b = br.status === "fulfilled" ? br.value : undefined;
  const o = ol.status === "fulfilled" ? ol.value[0] : undefined;
  if (!b && !o) return undefined;
  return {
    title: b?.title ?? o?.title ?? "",
    cover: b?.cover_url?.replace(/^http:/, "https:") ?? (o?.cover_i ? olCover(o.cover_i) : undefined),
  };
}
