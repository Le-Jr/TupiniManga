// Everything the user saves is a "record": a flat object with an id, a kind
// and the device clock of its last edit. Deletions are records too, so they
// reach the other devices.

export type CollectionType = "manga" | "hq" | "livro";
export type CollectionStatus = "ativa" | "avaliacao" | "pausada" | "futura" | "concluida";
export type Priority = "principal" | "secundaria" | "baixa";

interface Base {
  id: string;
  updatedAt: number;
  deleted?: boolean;
}

export interface Collection extends Base {
  kind: "collection";
  title: string;
  author: string;
  publisher: string;
  type: CollectionType;
  /** Volumes released so far (or the final count when not `ongoing`). */
  totalVolumes: number;
  /** Still being published: new volumes will come out. */
  ongoing: boolean;
  /** Short or single work: does not count as a long open series. */
  short: boolean;
  status: CollectionStatus;
  priority: Priority;
  /** Expected price per volume, in cents. */
  estPrice?: number;
  notes: string;
  /** Chosen cover; without one, the first volume cover is used. */
  cover?: string;
  /** Exact series in AniList, when it was added from the search. */
  anilistId?: number;
  /** Position in the "start later" queue; smaller comes first. */
  queue?: number;
}

/**
 * A volume only has a record once something is known about it; every other
 * number up to `totalVolumes` is simply "não comprado".
 * The flags are independent on purpose: bought, received and read are
 * different facts and one never sets another by itself.
 */
export interface Volume extends Base {
  kind: "volume";
  collectionId: string;
  number: number;
  title: string;
  wanted: boolean;
  purchased: boolean;
  received: boolean;
  reading: boolean;
  read: boolean;
  lent: boolean;
  lentTo: string;
  /** Someone is giving it: expected, but not owned until received. */
  gift: boolean;
  /** "Não comprar agora". */
  skip: boolean;
  /** Bought on impulse. */
  impulse: boolean;
  /** Price paid, in cents. */
  price?: number;
  /** YYYY-MM-DD */
  date?: string;
  place: string;
  notes: string;
  isbn: string;
  /** https URL, or "cover:<id>" for a photo saved by the user. */
  cover?: string;
}

/** Notebooks, sleeves and other things that are not volumes. */
export interface Expense extends Base {
  kind: "expense";
  description: string;
  price: number;
  date: string;
  place: string;
}

/** Valid from `month` on, until a later budget record replaces it. */
export interface Budget extends Base {
  kind: "budget";
  month: string;
  /** Cents; 0 means no budget. */
  limit: number;
}

export type ReadingStatus = "programada" | "lendo" | "lida" | "abandonada";

/** One book or volume on the yearly reading list, whether or not it is owned. */
export interface Reading extends Base {
  kind: "reading";
  /** Copied from the collection when linked, so it survives its deletion. */
  title: string;
  author: string;
  type: CollectionType;
  /** With `number`, the volume in the library whose state follows this one. */
  collectionId?: string;
  number?: number;
  cover?: string;
  /** Planned for: YYYY-MM, or just YYYY while it has no month. */
  when: string;
  /** Position among the readings planned for the same month. */
  order: number;
  status: ReadingStatus;
  /** Had been read before entering the list. */
  reread: boolean;
  started?: string;
  /** YYYY-MM-DD, or YYYY-MM when the day is not known. Only when "lida". */
  finished?: string;
  page?: number;
  pages?: number;
  /** 1 to 5. */
  rating?: number;
  notes: string;
}

/** How many to read in a year; 0 means no goal. */
export interface Goal extends Base {
  kind: "goal";
  year: string;
  /** Manga and comic volumes. */
  comics: number;
  books: number;
}

/** One line in the history of the yearly list. Never edited. */
export interface PlanChange extends Base {
  kind: "planChange";
  /** Milliseconds. */
  at: number;
  year: string;
  what: "entrou" | "mudou" | "saiu" | "abandonada" | "retomada" | "meta";
  title: string;
  /** Months, as in `Reading.when`; numbers when it is a goal. */
  from?: string;
  to?: string;
}

export type AlertKind = "duplicada" | "naoLido" | "pausada" | "abertas" | "orcamento";

export interface Prefs extends Base {
  kind: "prefs";
  theme: "sistema" | "claro" | "escuro";
  maxOpen: number;
  alerts: Record<AlertKind, boolean>;
  /** Look covers up in public catalogues without being asked. */
  autoCovers: boolean;
}

/**
 * Covers found automatically. Kept on the device and out of the synced
 * records: each device can find them again, and they must never compete with
 * something the user typed.
 */
export interface AutoCovers {
  /** What was searched; a change of title or author searches again. */
  key: string;
  series?: string;
  volumes: Record<number, string>;
}
export const coverKey = (c: Collection) => [c.type, c.title, c.author, c.anilistId ?? ""].join("|");

export type Rec = Collection | Volume | Expense | Budget | Prefs | Reading | Goal | PlanChange;
export type Records = Record<string, Rec>;

export const PREFS_ID = "prefs";
export const defaultPrefs: Prefs = {
  id: PREFS_ID,
  kind: "prefs",
  updatedAt: 0,
  theme: "sistema",
  maxOpen: 2,
  alerts: { duplicada: true, naoLido: true, pausada: true, abertas: true, orcamento: true },
  autoCovers: true,
};

export interface Library {
  collections: Collection[];
  byId: Record<string, Collection>;
  /** collectionId -> volume number -> record */
  volumes: Record<string, Record<number, Volume>>;
  expenses: Expense[];
  budgets: Budget[];
  readings: Reading[];
  /** year -> goal */
  goals: Record<string, Goal>;
  /** Newest first. */
  planChanges: PlanChange[];
  prefs: Prefs;
  autoCovers: Record<string, AutoCovers>;
}

/** Same id on every device, so two phones never create volume 3 twice. */
export const volumeId = (collectionId: string, n: number) => `${collectionId}:${n}`;
export const budgetId = (month: string) => `budget:${month}`;
export const goalId = (year: string) => `goal:${year}`;

export function blankVolume(collectionId: string, number: number): Volume {
  return {
    id: volumeId(collectionId, number),
    kind: "volume",
    updatedAt: 0,
    collectionId,
    number,
    title: "",
    wanted: false,
    purchased: false,
    received: false,
    reading: false,
    read: false,
    lent: false,
    lentTo: "",
    gift: false,
    skip: false,
    impulse: false,
    place: "",
    notes: "",
    isbn: "",
  };
}

export function buildLibrary(records: Records, autoCovers: Record<string, AutoCovers> = {}): Library {
  const lib: Library = {
    collections: [],
    byId: {},
    volumes: {},
    expenses: [],
    budgets: [],
    readings: [],
    goals: {},
    planChanges: [],
    prefs: defaultPrefs,
    autoCovers,
  };
  for (const r of Object.values(records)) {
    if (r.deleted) continue;
    if (r.kind === "collection") {
      lib.collections.push(r);
      lib.byId[r.id] = r;
    } else if (r.kind === "volume") {
      (lib.volumes[r.collectionId] ??= {})[r.number] = r;
    } else if (r.kind === "expense") lib.expenses.push(r);
    else if (r.kind === "budget") lib.budgets.push(r);
    else if (r.kind === "reading") lib.readings.push(r);
    else if (r.kind === "goal") lib.goals[r.year] = r;
    else if (r.kind === "planChange") lib.planChanges.push(r);
    else if (r.kind === "prefs")
      lib.prefs = { ...defaultPrefs, ...r, alerts: { ...defaultPrefs.alerts, ...r.alerts } };
  }
  lib.collections.sort(compareCollections);
  lib.planChanges.sort((a, b) => b.at - a.at);
  return lib;
}

const PRIORITY_ORDER: Record<Priority, number> = { principal: 0, secundaria: 1, baixa: 2 };
const STATUS_ORDER: Record<CollectionStatus, number> = {
  ativa: 0,
  avaliacao: 1,
  futura: 2,
  pausada: 3,
  concluida: 4,
};
export function compareCollections(a: Collection, b: Collection): number {
  return (
    STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
    (a.status === "futura" ? (a.queue ?? 1e9) - (b.queue ?? 1e9) : 0) ||
    PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
    a.title.localeCompare(b.title, "pt-BR")
  );
}
export const comparePriority = (a: Collection, b: Collection) =>
  PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || compareCollections(a, b);

export const typeLabel: Record<CollectionType, string> = { manga: "Mangá", hq: "HQ", livro: "Livro" };
export const statusLabel: Record<CollectionStatus, string> = {
  ativa: "Ativa",
  avaliacao: "Em avaliação",
  pausada: "Pausada",
  futura: "Futura",
  concluida: "Concluída",
};
export const priorityLabel: Record<Priority, string> = {
  principal: "Principal",
  secundaria: "Secundária",
  baixa: "Baixa",
};

// ---------- volumes ----------

export type VolumeStatus =
  | "naoComprado"
  | "desejado"
  | "presente"
  | "comprado"
  | "recebido"
  | "lendo"
  | "lido"
  | "emprestado";
export const volumeStatusLabel: Record<VolumeStatus, string> = {
  naoComprado: "Não comprado",
  desejado: "Desejado",
  presente: "Presente a caminho",
  comprado: "Comprado",
  recebido: "Recebido",
  lendo: "Lendo",
  lido: "Lido",
  emprestado: "Emprestado",
};

/** In the collection: paid for, or already in hand (a gift, for instance). */
export const isOwned = (v: Volume | undefined) => !!v && (v.purchased || v.received);

/** The single label shown for a volume; the most telling fact wins. */
export function volumeStatus(v: Volume | undefined): VolumeStatus {
  if (!v) return "naoComprado";
  if (v.lent && isOwned(v)) return "emprestado";
  if (v.reading && !v.read) return "lendo";
  if (v.read) return "lido";
  if (v.received) return "recebido";
  if (v.purchased) return "comprado";
  if (v.gift) return "presente";
  if (v.wanted) return "desejado";
  return "naoComprado";
}

export function getVolume(lib: Library, collectionId: string, n: number): Volume {
  return lib.volumes[collectionId]?.[n] ?? blankVolume(collectionId, n);
}

export function volumesOf(lib: Library, c: Collection): Volume[] {
  return Array.from({ length: c.totalVolumes }, (_, i) => getVolume(lib, c.id, i + 1));
}

export interface Progress {
  total: number;
  owned: number;
  read: number;
  missing: number[];
  /** Owned and never read. */
  unread: number[];
}
export function progress(lib: Library, c: Collection): Progress {
  const p: Progress = { total: c.totalVolumes, owned: 0, read: 0, missing: [], unread: [] };
  for (const v of volumesOf(lib, c)) {
    if (v.read) p.read++;
    if (isOwned(v)) {
      p.owned++;
      if (!v.read) p.unread.push(v.number);
    } else p.missing.push(v.number);
  }
  return p;
}

export function collectionCover(lib: Library, c: Collection): string | undefined {
  if (c.cover) return c.cover;
  for (let n = 1; n <= c.totalVolumes; n++) {
    const cover = lib.volumes[c.id]?.[n]?.cover;
    if (cover) return cover;
  }
  const auto = lib.autoCovers[c.id];
  return auto?.volumes[1] ?? auto?.series;
}

export interface Art {
  cover?: string;
  /** The picture is of the series, not of this volume: show the number. */
  borrowed: boolean;
}
export function volumeArt(lib: Library, c: Collection, n: number): Art {
  const own = lib.volumes[c.id]?.[n]?.cover ?? lib.autoCovers[c.id]?.volumes[n];
  return own ? { cover: own, borrowed: false } : { cover: collectionCover(lib, c), borrowed: true };
}

/** "1–3, 5, 7–9" */
export function ranges(numbers: number[]): string {
  const out: string[] = [];
  for (let i = 0; i < numbers.length; i++) {
    const from = numbers[i]!;
    let to = from;
    while (numbers[i + 1] === to + 1) to = numbers[++i]!;
    out.push(from === to ? `${from}` : to === from + 1 ? `${from}, ${to}` : `${from}–${to}`);
  }
  return out.join(", ");
}
