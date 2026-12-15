import test from "node:test";
import assert from "node:assert/strict";
import { seedRecords } from "../src/data/seed.ts";
import { addDays, parseDate } from "../src/domain/dates.ts";
import { blankVolume, buildLibrary, isOwned, progress, ranges, volumeArt, volumeStatus } from "../src/domain/model.ts";
import { formatMoney, parseMoney } from "../src/domain/money.ts";
import { cannotConclude, libraryAlerts, normalizeVolume, openCollections, priorityNote, purchaseWarnings, shoppingList } from "../src/domain/rules.ts";
import { search } from "../src/domain/search.ts";
import { budgetFor, collectionCost, purchases, spentInMonth, spentInYear } from "../src/domain/spending.ts";
import { pickSeries, pickVolumeCovers, sameAuthor, volumeFromTitle } from "../src/domain/coverMatch.ts";

const lib = (...extra) => buildLibrary(Object.fromEntries([...seedRecords(), ...extra].map((r) => [r.id, r])));
const vol = (c, n, patch) => ({ ...blankVolume(`seed-${c}`, n), ...patch });
const col = (l, c) => l.byId[`seed-${c}`];
const kinds = (w) => w.map((x) => x.kind);

test("seed matches the document", () => {
  const l = lib();
  assert.equal(l.collections.length, 11);
  assert.equal(ranges(progress(l, col(l, "astro-boy")).missing), "5–9");
  assert.equal(ranges(progress(l, col(l, "absolute-batman")).missing), "2, 7");
  assert.equal(l.volumes["seed-death-note"][3].impulse, true);
  assert.equal(col(l, "lost-canvas").status, "pausada");
});

test("rules 1 and 3: bought, gift and read never imply received", () => {
  assert.equal(normalizeVolume(vol("pluto", 1, { purchased: true })).received, false);
  assert.equal(normalizeVolume(vol("pluto", 1, { gift: true })).received, false);
  assert.equal(normalizeVolume(vol("pluto", 1, { read: true })).received, false);
  assert.equal(isOwned(vol("pluto", 1, { gift: true })), false);
  assert.equal(volumeStatus(vol("pluto", 1, { purchased: true })), "comprado");
  assert.equal(volumeStatus(vol("pluto", 1, { purchased: true, received: true })), "recebido");
  assert.equal(volumeStatus(vol("pluto", 1, { wanted: true })), "desejado");
});

test("rule 2: only a full, finished collection can be concluded", () => {
  const l = lib(...[1, 2, 3].map((n) => vol("dororo", n, { purchased: true })));
  assert.match(cannotConclude(l, col(l, "dororo")), /volume 4/);
  const full = lib(...[1, 2, 3, 4].map((n) => vol("dororo", n, { purchased: true })));
  assert.equal(cannotConclude(full, col(full, "dororo")), undefined);
  const ongoing = lib(...[2, 7].map((n) => vol("absolute-batman", n, { purchased: true })));
  assert.match(cannotConclude(ongoing, col(ongoing, "absolute-batman")), /publicação/);
});

test("rule 4: buying an owned volume is blocked, even with alerts off", () => {
  const off = { id: "prefs", kind: "prefs", updatedAt: 1, alerts: { duplicada: false, naoLido: false, pausada: false, abertas: false, orcamento: false } };
  const l = lib(off);
  const w = purchaseWarnings(l, col(l, "death-note"), 3, 0, "2026-12-15");
  assert.equal(w[0].block, true);
  assert.deepEqual(purchaseWarnings(l, col(l, "death-note"), 4, 0, "2026-12-15"), []);
});

test("purchase warnings: unread, paused, too many open, budget", () => {
  const l = lib({ id: "budget:2026-12", kind: "budget", updatedAt: 1, month: "2026-12", limit: 5000 });
  assert.deepEqual(kinds(purchaseWarnings(l, col(l, "death-note"), 4, 0, "2026-12-15")), ["naoLido"]);
  assert.deepEqual(kinds(purchaseWarnings(l, col(l, "lost-canvas"), 1, 0, "2026-12-15")), ["pausada", "abertas"]);
  assert.deepEqual(kinds(purchaseWarnings(l, col(l, "dororo"), 1, 4500, "2026-12-15")), ["orcamento"]);
  assert.match(purchaseWarnings(l, col(l, "dororo"), 1, 6000, "2026-12-15")[0].text, /Passa .* R\$ 10,00/);
  assert.deepEqual(purchaseWarnings(l, col(l, "dororo"), 1, 6000, "2026-11-15"), [], "budget starts in December");
});

test("open series: short works, queue and unstarted evaluations do not count", () => {
  const l = lib();
  assert.deepEqual(openCollections(l).map((c) => c.title), ["Astro Boy", "Absolute Batman", "Death Note"]);
  assert.deepEqual(kinds(libraryAlerts(l, "2026-12-15")), ["abertas"]);
  assert.match(priorityNote(l, { ...col(l, "pluto"), status: "ativa", priority: "principal" }), /Astro Boy/);
});

test("three series started in 60 days raise a notice", () => {
  const l = lib(...["pluto", "monster", "sanctuary"].map((c) => vol(c, 1, { purchased: true, date: "2026-12-01" })));
  assert.ok(libraryAlerts(l, "2026-12-15").some((a) => /abriu 3 coleções/.test(a.text)));
});

test("shopping list hides paused, queue and skipped volumes unless asked", () => {
  const l = lib(vol("astro-boy", 5, { skip: true }));
  const titles = (o) => shoppingList(l, o).map((g) => g.collection.title);
  const none = { paused: false, future: false, skipped: false };
  assert.ok(!titles(none).includes("Lost Canvas"));
  assert.ok(!titles(none).includes("Monster"));
  assert.ok(titles({ ...none, paused: true }).includes("Lost Canvas"));
  assert.deepEqual(shoppingList(l, none)[0].items.map((v) => v.number), [6, 7, 8, 9]);
  assert.deepEqual(shoppingList(l, { ...none, skipped: true })[0].items.map((v) => v.number), [5, 6, 7, 8, 9]);
});

test("spending by month, year and collection", () => {
  const l = lib(
    vol("pluto", 1, { purchased: true, price: 4000, date: "2026-12-02" }),
    vol("pluto", 2, { purchased: true, price: 5000, date: "2026-11-02" }),
    vol("pluto", 3, { gift: true, received: true, price: 9999, date: "2026-12-02" }),
    { id: "e", kind: "expense", updatedAt: 1, description: "Caderno", price: 1500, date: "2026-12-10", place: "" },
    { id: "budget:2026-10", kind: "budget", updatedAt: 1, month: "2026-10", limit: 100 },
    { id: "budget:2026-12", kind: "budget", updatedAt: 1, month: "2026-12", limit: 200 },
  );
  const all = purchases(l);
  assert.equal(spentInMonth(all, "2026-12"), 5500);
  assert.equal(spentInYear(all, "2026"), 10500);
  const cost = collectionCost(l, col(l, "pluto"));
  assert.deepEqual([cost.spent, cost.average, cost.missing, cost.toComplete], [9000, 4500, 5, 22500]);
  assert.equal(collectionCost(l, col(l, "monster")).toComplete, undefined);
  assert.deepEqual(["2026-09", "2026-11", "2027-03"].map((m) => budgetFor(l, m)), [0, 100, 200]);
});

test("search by title, volume, author and state", () => {
  const l = lib();
  const titles = (q) => search(l, q).collections.map((c) => c.title).sort();
  const vols = (q) => search(l, q).volumes.map((x) => `${x.collection.title} ${x.volume.number}`);
  assert.deepEqual(titles("Death Note"), ["Death Note"]);
  assert.deepEqual(titles("tezuka"), ["Astro Boy", "Dororo"]);
  assert.deepEqual(titles("nausicaa"), ["Nausicaä"]);
  assert.deepEqual(titles("pausada"), ["Lost Canvas"]);
  assert.equal(vols("vol 3").length, 11);
  assert.deepEqual(vols("death note 3"), ["Death Note 3"]);
  assert.deepEqual(vols("Death Note vol. 3"), ["Death Note 3"]);
  assert.deepEqual(vols("desejado"), ["Sanctuary 1"]);
  assert.deepEqual(search(l, "  "), { collections: [], volumes: [] });
});

test("covers: only an exact series title plus number is trusted", () => {
  const dn = (t) => volumeFromTitle(t, "Death Note");
  assert.equal(dn("Death Note, Vol. 3"), 3);
  assert.equal(dn("Death Note 9"), 9);
  assert.equal(dn("DEATH NOTE #1-2"), undefined);
  assert.equal(dn("DEATH NOTE BLACK EDITION 3"), undefined);
  assert.equal(dn("Death Note Calendar 2021"), undefined);
  assert.equal(dn("Death Note"), undefined);
  assert.equal(volumeFromTitle("Naoki Urasawa's Monster, Vol. 10", "Monster"), 10);
  assert.equal(volumeFromTitle("Monster Kanzenban nº 02/09", "Monster"), undefined);
  assert.equal(volumeFromTitle("Pluto: Urasawa x Tezuka, Vol. 1", "Pluto"), undefined);
  assert.equal(sameAuthor(["浦沢直樹", "Naoki Urasawa"], "Naoki Urasawa"), true);
  assert.equal(sameAuthor(["Walter Dean Myers"], "Naoki Urasawa"), false);
});

test("money and dates as people type them", () => {
  assert.deepEqual(["29,90", "29.9", "R$ 1.299,90", "1.299", "30", "abc", "1,234"].map(parseMoney), [2990, 2990, 129990, 129900, 3000, undefined, undefined]);
  assert.equal(formatMoney(129990), "R$ 1.299,90");
  assert.equal(parseDate("5/3/26"), "2026-03-05");
  assert.equal(parseDate("15/12", "2026-01-01"), "2026-12-15");
  assert.equal(parseDate("31/02/2026"), undefined);
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
});

test("covers: Brazilian edition first, alternates ignored", () => {
  const c = (volume, locale, fileName) => ({ volume, locale, fileName });
  const got = pickVolumeCovers([c("1", "ja", "j1"), c("1", "pt-br", "b1"), c("1.1", "pt-br", "x"), c("2", "en", "e2"), c("2", "ja", "j2"), c(null, "ja", "n")]);
  assert.deepEqual([...got], [[1, "b1"], [2, "j2"]]);
});

test("a volume without its own cover borrows the series art and says so", () => {
  const records = Object.fromEntries(seedRecords().map((r) => [r.id, r]));
  const l = buildLibrary(records, { "seed-pluto": { key: "", series: "s", volumes: { 2: "v2" } } });
  assert.deepEqual(volumeArt(l, col(l, "pluto"), 2), { cover: "v2", borrowed: false });
  assert.deepEqual(volumeArt(l, col(l, "pluto"), 3), { cover: "s", borrowed: true });
  records["seed-pluto:2"] = vol("pluto", 2, { cover: "cover:minha" });
  assert.equal(volumeArt(buildLibrary(records, l.autoCovers), col(l, "pluto"), 2).cover, "cover:minha");
});

test("the queue follows the user's order", () => {
  const base = lib();
  const l = lib({ ...col(base, "vinland-saga"), queue: 1 }, { ...col(base, "pluto"), queue: 2 });
  assert.deepEqual(l.collections.filter((c) => c.status === "futura").map((c) => c.title), ["Vinland Saga", "Pluto", "Monster"]);
});

test("the main series wins over spin-offs by the same author", () => {
  const o = (id, title, volumes, author) => ({ id, titles: [title], authors: [author], volumes });
  const eva = [o(1, "Evangelion: Comic Tribute", 1, "Yoshiyuki Sadamoto"), o(2, "Neon Genesis Evangelion", 14, "Yoshiyuki Sadamoto"), o(3, "Evangelion", 14, "Min Min")];
  assert.equal(pickSeries(eva, { title: "Evangelion", author: "Yoshiyuki Sadamoto", totalVolumes: 14 }).id, 2);
  assert.equal(pickSeries([o(1, "Astro Boy Jr", 9, "Osamu Tezuka"), o(2, "Astro Boy", 20, "Osamu Tezuka")], { title: "Astro Boy", author: "Osamu Tezuka", totalVolumes: 9 }).id, 2);
});
