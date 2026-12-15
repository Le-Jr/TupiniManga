// The starting library from docs.md. Fixed ids and a timestamp of 1 mean that
// seeding a second phone never overrides what is already in the cloud.
import { blankVolume, type Collection, type Rec, type Volume } from "../domain/model.ts";

const SEED_TIME = 1;
const CHECK = "Total de volumes da edição original; confira o da sua edição.";

function col(id: string, title: string, author: string, totalVolumes: number, extra: Partial<Collection>): Collection {
  return {
    id: `seed-${id}`,
    kind: "collection",
    updatedAt: SEED_TIME,
    title,
    author,
    publisher: "",
    type: "manga",
    totalVolumes,
    ongoing: false,
    short: false,
    status: "futura",
    priority: "baixa",
    notes: CHECK,
    ...extra,
  };
}
function vols(id: string, numbers: number[], patch: Partial<Volume>): Volume[] {
  return numbers.map((n) => ({ ...blankVolume(`seed-${id}`, n), updatedAt: SEED_TIME, ...patch }));
}

const have = { purchased: true, received: true };

export function seedRecords(): Rec[] {
  return [
    col("astro-boy", "Astro Boy", "Osamu Tezuka", 9, { anilistId: 30728, status: "ativa", priority: "principal", notes: "" }),
    ...vols("astro-boy", [1, 2, 3, 4], have),
    col("absolute-batman", "Absolute Batman", "Scott Snyder, Nick Dragotta", 7, {
      type: "hq", ongoing: true, status: "ativa", priority: "secundaria", notes: "",
    }),
    ...vols("absolute-batman", [1, 3, 4, 5, 6], have),
    col("dororo", "Dororo", "Osamu Tezuka", 4, { anilistId: 31658,
      short: true, status: "ativa", priority: "secundaria", notes: `Coleção curta; objetivo: completar. ${CHECK}`,
    }),
    col("death-note", "Death Note", "Tsugumi Ohba, Takeshi Obata", 12, { anilistId: 30021, status: "avaliacao" }),
    ...vols("death-note", [3], { ...have, impulse: true, place: "Banca", notes: "Compra por impulso." }),
    col("sanctuary", "Sanctuary", "Sho Fumimura, Ryoichi Ikegami", 12, { anilistId: 31461,
      status: "avaliacao", priority: "secundaria",
    }),
    ...vols("sanctuary", [1], { wanted: true }),
    col("lost-canvas", "Lost Canvas", "Masami Kurumada, Shiori Teshirogi", 25, { anilistId: 31047, status: "pausada" }),
    col("pluto", "Pluto", "Naoki Urasawa", 8, { anilistId: 30745, priority: "secundaria" }),
    col("monster", "Monster", "Naoki Urasawa", 18, { anilistId: 30001, priority: "secundaria" }),
    col("evangelion", "Evangelion", "Yoshiyuki Sadamoto", 14, { anilistId: 30698, status: "avaliacao" }),
    col("nausicaa", "Nausicaä", "Hayao Miyazaki", 7, { anilistId: 30651, status: "avaliacao" }),
    col("vinland-saga", "Vinland Saga", "Makoto Yukimura", 29, { anilistId: 30642 }),
  ];
}
