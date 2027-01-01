// Backup file format. Files come from outside the app, so every field is
// checked and anything unreadable is dropped instead of breaking a screen.
import {
  blankVolume,
  defaultPrefs,
  volumeId,
  type AlertKind,
  type Rec,
} from "./model.ts";

export interface Backup {
  records: Rec[];
  /** Photo id -> base64 JPEG. */
  covers: Record<string, string>;
}

export function writeBackup(records: Rec[], covers: Record<string, string>, now = new Date()): string {
  return JSON.stringify(
    {
      // The app's first name, kept so every backup ever made still opens.
      app: "changing-library",
      version: 1,
      exportedAt: now.toISOString(),
      records: records.filter((r) => !r.deleted),
      covers,
    },
    null,
    1,
  );
}

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === "object" && x !== null && !Array.isArray(x);
const str = (x: unknown) => (typeof x === "string" ? x : "");
const bool = (x: unknown) => x === true;
const cents = (x: unknown) =>
  typeof x === "number" && Number.isFinite(x) && x >= 0 ? Math.round(x) : undefined;
const int = (x: unknown, min: number, max: number) =>
  typeof x === "number" && Number.isInteger(x) && x >= min && x <= max ? x : undefined;
const oneOf = <T extends string>(x: unknown, options: readonly T[], fallback: T): T =>
  options.includes(x as T) ? (x as T) : fallback;
const day = (x: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(str(x)) ? str(x) : undefined);
const month = (x: unknown) => (/^\d{4}-(0[1-9]|1[0-2])$/.test(str(x)) ? str(x) : undefined);
const year = (x: unknown) => (/^\d{4}$/.test(str(x)) ? str(x) : undefined);
const cover = (x: unknown) => (/^(https:\/\/|cover:[\w-]+$)/.test(str(x)) ? str(x) : undefined);

export const MAX_VOLUMES = 999;
export const MAX_PAGES = 9999;
export const MAX_GOAL = 999;

export function readRecord(x: unknown): Rec | undefined {
  if (!isObj(x) || !str(x.id)) return undefined;
  const base = { id: str(x.id), updatedAt: 0 };
  switch (x.kind) {
    case "collection": {
      const totalVolumes = int(x.totalVolumes, 1, MAX_VOLUMES);
      if (!str(x.title) || !totalVolumes) return undefined;
      return {
        ...base,
        kind: "collection",
        title: str(x.title),
        author: str(x.author),
        publisher: str(x.publisher),
        type: oneOf(x.type, ["manga", "hq", "livro"], "manga"),
        totalVolumes,
        ongoing: bool(x.ongoing),
        short: bool(x.short),
        status: oneOf(x.status, ["ativa", "avaliacao", "pausada", "futura", "concluida"], "avaliacao"),
        priority: oneOf(x.priority, ["principal", "secundaria", "baixa"], "baixa"),
        estPrice: cents(x.estPrice),
        notes: str(x.notes),
        cover: cover(x.cover),
        anilistId: int(x.anilistId, 1, 1e9),
        queue: typeof x.queue === "number" && Number.isFinite(x.queue) ? x.queue : undefined,
      };
    }
    case "volume": {
      const number = int(x.number, 1, MAX_VOLUMES);
      const collectionId = str(x.collectionId);
      if (!number || !collectionId) return undefined;
      return {
        ...blankVolume(collectionId, number),
        id: volumeId(collectionId, number),
        title: str(x.title),
        wanted: bool(x.wanted),
        purchased: bool(x.purchased),
        received: bool(x.received),
        reading: bool(x.reading),
        read: bool(x.read),
        lent: bool(x.lent),
        lentTo: str(x.lentTo),
        gift: bool(x.gift),
        skip: bool(x.skip),
        impulse: bool(x.impulse),
        price: cents(x.price),
        date: day(x.date),
        place: str(x.place),
        notes: str(x.notes),
        isbn: str(x.isbn),
        cover: cover(x.cover),
      };
    }
    case "expense": {
      const price = cents(x.price);
      const date = day(x.date);
      if (price === undefined || !date) return undefined;
      return { ...base, kind: "expense", description: str(x.description), price, date, place: str(x.place) };
    }
    case "budget": {
      const limit = cents(x.limit);
      if (limit === undefined || !/^\d{4}-\d{2}$/.test(str(x.month))) return undefined;
      return { ...base, kind: "budget", month: str(x.month), limit };
    }
    case "reading": {
      const when = month(x.when) ?? year(x.when);
      if (!str(x.title) || !when) return undefined;
      const finished = day(x.finished) ?? month(x.finished);
      const status = oneOf(x.status, ["programada", "lendo", "lida", "abandonada"], "programada");
      return {
        ...base,
        kind: "reading",
        title: str(x.title),
        author: str(x.author),
        type: oneOf(x.type, ["manga", "hq", "livro"], "manga"),
        collectionId: str(x.collectionId) || undefined,
        number: int(x.number, 1, MAX_VOLUMES),
        cover: cover(x.cover),
        when,
        order: typeof x.order === "number" && Number.isFinite(x.order) ? x.order : 0,
        status: status === "lida" && !finished ? "programada" : status,
        reread: bool(x.reread),
        started: day(x.started),
        finished: status === "lida" ? finished : undefined,
        page: int(x.page, 0, MAX_PAGES),
        pages: int(x.pages, 1, MAX_PAGES),
        rating: int(x.rating, 1, 5),
        notes: str(x.notes),
      };
    }
    case "goal": {
      if (!year(x.year)) return undefined;
      return { ...base, kind: "goal", year: str(x.year), comics: int(x.comics, 0, MAX_GOAL) ?? 0, books: int(x.books, 0, MAX_GOAL) ?? 0 };
    }
    case "planChange": {
      const at = int(x.at, 0, 1e15);
      if (at === undefined || !year(x.year)) return undefined;
      return {
        ...base,
        kind: "planChange",
        at,
        year: str(x.year),
        what: oneOf(x.what, ["entrou", "mudou", "saiu", "abandonada", "retomada", "meta"], "mudou"),
        title: str(x.title),
        from: str(x.from) || undefined,
        to: str(x.to) || undefined,
      };
    }
    case "prefs": {
      const given = isObj(x.alerts) ? x.alerts : {};
      const alerts = { ...defaultPrefs.alerts };
      for (const k of Object.keys(alerts) as AlertKind[])
        if (typeof given[k] === "boolean") alerts[k] = given[k];
      return {
        ...base,
        kind: "prefs",
        theme: oneOf(x.theme, ["sistema", "claro", "escuro"], "sistema"),
        maxOpen: int(x.maxOpen, 1, 20) ?? defaultPrefs.maxOpen,
        alerts,
        autoCovers: x.autoCovers !== false,
      };
    }
    default:
      return undefined;
  }
}

/** Throws a message for the user when the file is not a backup. */
export function readBackup(text: string): Backup {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error("Este arquivo não é um backup do TupiniManga.");
  }
  if (!isObj(file) || file.app !== "changing-library" || !Array.isArray(file.records))
    throw new Error("Este arquivo não é um backup do TupiniManga.");
  if (file.version !== 1) throw new Error("Este backup é de uma versão mais nova do app. Atualize o app primeiro.");
  const read = file.records.flatMap((r) => readRecord(r) ?? []);
  const known = new Set(read.filter((r) => r.kind === "collection").map((r) => r.id));
  const covers: Record<string, string> = {};
  if (isObj(file.covers))
    for (const [id, data] of Object.entries(file.covers))
      if (/^[\w-]+$/.test(id) && typeof data === "string") covers[id] = data;
  return { records: read.filter((r) => r.kind !== "volume" || known.has(r.collectionId)), covers };
}
