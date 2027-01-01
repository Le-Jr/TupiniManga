import test from "node:test";
import assert from "node:assert/strict";
import { seedRecords } from "../src/data/seed.ts";
import { readBackup, readRecord, writeBackup } from "../src/domain/backup.ts";
import { addMonths } from "../src/domain/dates.ts";
import { blankVolume, buildLibrary } from "../src/domain/model.ts";
import {
  alreadyListed,
  changesOf,
  changeText,
  followVolume,
  leftBehind,
  listTitles,
  normalizeReading,
  pace,
  parseVolumes,
  placeOf,
  readingArt,
  readingState,
  readingTitle,
  spread,
  tally,
  volumePatch,
  waiting,
  yearList,
  yearProgress,
} from "../src/domain/reading.ts";

const TODAY = "2027-03-10";
let n = 0;
const reading = (patch) => ({
  id: `r${++n}`, kind: "reading", updatedAt: 1, title: "Duna", author: "Frank Herbert", type: "livro",
  when: "2027-03", order: n, status: "programada", reread: false, notes: "", ...patch,
});
const lib = (...extra) => buildLibrary(Object.fromEntries([...seedRecords(), ...extra].map((r) => [r.id, r])));
const linked = (c, number, patch) => reading({ title: "antigo", type: "manga", collectionId: `seed-${c}`, number, ...patch });

test("a reading sits in its planned month until it is read, then in the month it was finished", () => {
  assert.equal(placeOf(reading({ when: "2027-05" }), TODAY), "2027-05");
  assert.equal(placeOf(reading({ when: "2027" }), TODAY), "2027");
  assert.equal(placeOf(reading({ when: "2027-01", status: "lendo" }), TODAY), "2027-03");
  assert.equal(placeOf(reading({ when: "2027-01", status: "lida", finished: "2027-02-20" }), TODAY), "2027-02");
  assert.equal(placeOf(reading({ when: "2027-01", status: "lida", finished: "2026-12" }), TODAY), "2026-12");
});

test("the year has twelve months, what has no month and nothing from other years", () => {
  const list = yearList(
    [
      reading({ title: "B", when: "2027-12" }),
      reading({ title: "lida", status: "lida", finished: "2027-03-01" }),
      reading({ title: "plano" }),
      reading({ title: "lendo", when: "2026-11", status: "lendo" }),
      reading({ title: "um dia", when: "2027" }),
      reading({ title: "outro ano", when: "2028-01" }),
    ],
    "2027",
    TODAY,
  );
  assert.equal(list.months.length, 12);
  assert.equal(list.months[11].month, "2027-12");
  assert.deepEqual(list.months[2].items.map((r) => r.title), ["lendo", "plano", "lida"]);
  assert.deepEqual(list.someday.map((r) => r.title), ["um dia"]);
  assert.equal(list.months.flatMap((m) => m.items).length, 4);
});

test("only unstarted readings from past months are left behind", () => {
  const late = leftBehind(
    [
      reading({ title: "fev", when: "2027-02" }),
      reading({ title: "ano passado", when: "2026" }),
      reading({ title: "este ano", when: "2027" }),
      reading({ title: "este mês" }),
      reading({ title: "lendo", when: "2027-01", status: "lendo" }),
      reading({ title: "desisti", when: "2027-01", status: "abandonada" }),
    ],
    TODAY,
  );
  assert.deepEqual(late.map((r) => r.title), ["ano passado", "fev"]);
});

test("books and manga have separate goals, progress and pace", () => {
  const items = [
    reading({ status: "lida", finished: "2027-01" }),
    reading({}),
    reading({ type: "manga", status: "lida", finished: "2027-01" }),
    reading({ type: "hq", status: "lendo" }),
    reading({ type: "manga", status: "abandonada" }),
  ];
  const goal = { books: 4, comics: 2 };
  const books = tally(items, "books", goal);
  const comics = tally(items, "comics", goal);
  assert.deepEqual(books, { read: 1, ahead: 1, goal: 4 });
  assert.deepEqual(comics, { read: 1, ahead: 1, goal: 2 });
  assert.equal(yearProgress([books, comics]), (0.25 + 0.5) / 2);
  assert.equal(yearProgress([tally(items, "books"), tally(items, "comics")]), 0.5, "without goals, through the list");
  assert.equal(yearProgress([]), 0);
  assert.equal(pace({ read: 1, ahead: 0, goal: 12 }, "2027", "2027-01-01"), 1);
  assert.equal(pace({ read: 1, ahead: 0, goal: 12 }, "2027", "2027-07-15"), -5);
  assert.equal(pace({ read: 1, ahead: 0, goal: 12 }, "2026", "2027-07-15"), -11, "a past year is over");
});

test("titles and covers follow the library while the collection exists", () => {
  const l = lib();
  assert.equal(readingTitle(l, linked("monster", 3)), "Monster 3");
  assert.equal(readingTitle(l, linked("apagada", 3)), "antigo 3");
  assert.equal(readingTitle(l, reading({})), "Duna");
  assert.equal(listTitles(l, [linked("monster", 2), linked("monster", 1), reading({}), linked("monster", 3)]), "Monster 1–3, Duna");
  const one = lib({ ...seedRecords()[0], id: "livro", title: "Duna", type: "livro", totalVolumes: 1 });
  const r = reading({ collectionId: "livro", number: 1 });
  assert.equal(readingTitle(one, r), "Duna", "a single volume shows no number");
  assert.equal(readingArt(one, r).number, undefined);
  assert.deepEqual(readingArt(l, reading({ cover: "https://x/y.jpg" })), { cover: "https://x/y.jpg", borrowed: true, number: undefined });
});

test("the same work is not planned twice, unless the first time is over", () => {
  const l = lib(linked("monster", 1), reading({ title: "Nausicaä", when: "2027-06" }), reading({ title: "Emma", status: "lida", finished: "2027-01" }));
  assert.ok(alreadyListed(l, { type: "manga", title: "monster", number: 1 }));
  assert.ok(alreadyListed(l, { type: "livro", title: "nausicaa" }));
  assert.equal(alreadyListed(l, { type: "manga", title: "Monster", number: 2 }), undefined);
  assert.equal(alreadyListed(l, { type: "livro", title: "Emma" }), undefined);
});

test("volumes can be typed as a list", () => {
  assert.deepEqual(parseVolumes("1-3, 5", 999), [1, 2, 3, 5]);
  assert.deepEqual(parseVolumes("2 a 4 e 9", 999), [2, 3, 4, 9]);
  assert.deepEqual(parseVolumes("", 999), []);
  for (const bad of ["x", "3-1", "0", "1000"]) assert.equal(parseVolumes(bad, 999), undefined);
});

test("a series is spread over the months, into the next year if needed", () => {
  assert.deepEqual(spread("2027-11", 5, 2), ["2027-11", "2027-11", "2027-12", "2027-12", "2028-01"]);
  assert.deepEqual(spread("2027-11", 2, 0), ["2027-11", "2027-11"]);
  assert.deepEqual(spread("2027", 2, 1), ["2027", "2027"]);
  assert.equal(addMonths("2027-01", -1), "2026-12");
});

test("dates follow the state", () => {
  assert.equal(normalizeReading(reading({ status: "lida" }), TODAY).finished, TODAY);
  assert.equal(normalizeReading(reading({ status: "lida", finished: "2027-01" }), TODAY).finished, "2027-01");
  assert.equal(normalizeReading(reading({ status: "programada", finished: TODAY, started: TODAY }), TODAY).finished, undefined);
  assert.equal(normalizeReading(reading({ status: "lendo", page: 900, pages: 600 }), TODAY).page, 600);
});

test("marking a volume in the library moves its list entry, and back", () => {
  const before = blankVolume("seed-monster", 1);
  const plan = linked("monster", 1, { when: "2027-05" });
  const other = linked("monster", 2);
  const again = linked("monster", 1, { reread: true });
  const l = lib(plan, other, again);
  const [started, ...none] = followVolume(l, before, { ...before, reading: true }, TODAY);
  assert.deepEqual([started.id, started.status, started.started, none.length], [plan.id, "lendo", TODAY, 0]);
  const [done] = followVolume(l, before, { ...before, read: true }, TODAY);
  assert.deepEqual([done.status, done.finished, done.when], ["lida", TODAY, "2027-05"]);
  const [undone] = followVolume(lib(done), { ...before, read: true }, before, TODAY);
  assert.deepEqual([undone.status, undone.finished], ["programada", undefined]);
  assert.deepEqual(followVolume(l, before, { ...before, notes: "x" }, TODAY), []);
  assert.deepEqual(volumePatch(done), { read: true, reading: false });
  assert.equal(volumePatch(again), undefined, "rereading never unmarks the volume");
  assert.equal(volumePatch(reading({})), undefined);
});

test("rows and history say what happened", () => {
  assert.equal(readingState(reading({}), false), "Falta comprar");
  assert.equal(readingState(reading({}), true), "");
  assert.equal(readingState(reading({ status: "lida", finished: "2027-02-03" }), true), "Lida em 3 de fev, estava em março");
  assert.equal(readingState(reading({ status: "lida", when: "2027-02", finished: "2027-02" }), true), "Lida em fevereiro");
  assert.equal(readingState(reading({ status: "lendo", page: 12, pages: 600 }), true), "Página 12 de 600");
  const change = (patch) => ({ id: `c${++n}`, kind: "planChange", updatedAt: 1, at: n, year: "2027", title: "Duna", ...patch });
  assert.equal(changeText(change({ what: "mudou", from: "2027-01", to: "2028-03" })), "de janeiro para março de 2028");
  assert.equal(changeText(change({ what: "entrou", to: "2027" })), "entrou sem mês");
  assert.equal(changeText(change({ what: "meta", from: "0", to: "12" })), "meta de 12");
  const moved = change({ what: "mudou", from: "2027-12", to: "2028-01" });
  const l = lib(change({ what: "entrou", to: "2027-12" }), moved, change({ what: "meta", to: "2028", from: "1" }));
  assert.deepEqual(changesOf(l, "2028"), [moved]);
  assert.equal(changesOf(l, "2027").length, 3);
});

test("unread volumes on the shelf are suggested", () => {
  const l = lib({ ...blankVolume("seed-astro-boy", 2), received: true, read: true });
  assert.deepEqual(waiting(l, l.byId["seed-astro-boy"]), [1, 3, 4]);
  assert.deepEqual(waiting(l, l.byId["seed-monster"]), []);
});

test("the list survives a backup, and damaged entries do not get in", () => {
  const records = [
    reading({ status: "lida", finished: "2027-01", rating: 5, page: 10, pages: 600, cover: "https://x/y.jpg" }),
    linked("monster", 1),
    { id: "goal:2027", kind: "goal", updatedAt: 1, year: "2027", comics: 50, books: 12 },
    { id: "c", kind: "planChange", updatedAt: 1, at: 1798761600000, year: "2027", what: "mudou", title: "Duna", from: "2027-01", to: "2027-02" },
  ];
  const strip = (rs) => JSON.parse(JSON.stringify(rs)).map(({ updatedAt, ...r }) => r);
  assert.deepEqual(strip(readBackup(writeBackup(records, {})).records), strip(records));
  assert.equal(readRecord({ id: "x", kind: "reading", title: "X", when: "2027-13" }), undefined);
  assert.equal(readRecord({ id: "x", kind: "reading", title: "X", when: "2027-01", status: "lida" }).status, "programada");
  assert.equal(readRecord({ id: "x", kind: "reading", title: "X", when: "2027", rating: 9 }).rating, undefined);
});
