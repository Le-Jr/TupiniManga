import test from "node:test";
import assert from "node:assert/strict";
import { readBackup, readRecord, writeBackup } from "../src/domain/backup.ts";
import { buildLibrary } from "../src/domain/model.ts";
import { seedRecords } from "../src/data/seed.ts";

const strip = (rs) => JSON.parse(JSON.stringify(rs)).map(({ updatedAt, ...r }) => r);

test("a backup restores every record and photo", () => {
  const records = [
    ...seedRecords(),
    { id: "e", kind: "expense", updatedAt: 5, description: "Caderno", price: 1500, date: "2026-12-10", place: "Banca" },
    { id: "budget:2026-12", kind: "budget", updatedAt: 5, month: "2026-12", limit: 20000 },
  ];
  const back = readBackup(writeBackup(records, { "foto-1": "AAAA" }));
  assert.deepEqual(strip(back.records), strip(records));
  assert.deepEqual(back.covers, { "foto-1": "AAAA" });
});

test("deleted records stay out of the file", () => {
  const [first, ...rest] = seedRecords();
  const back = readBackup(writeBackup([{ ...first, deleted: true }, ...rest], {}));
  assert.ok(!back.records.some((r) => r.id === first.id));
});

test("other files are refused and damaged records dropped", () => {
  assert.throws(() => readBackup("oi"), /não é um backup/);
  assert.throws(() => readBackup('{"app":"outro"}'), /não é um backup/);
  assert.throws(() => readBackup('{"app":"changing-library","version":2,"records":[]}'), /mais nova/);
  assert.equal(readRecord({ id: "x", kind: "collection", title: "X", totalVolumes: 1e9 }), undefined);
  assert.equal(readRecord({ id: "v", kind: "volume", collectionId: "c", number: 1, cover: "javascript:1" }).cover, undefined);
  const orphan = JSON.stringify({ app: "changing-library", version: 1, records: [{ id: "c:1", kind: "volume", collectionId: "c", number: 1 }] });
  assert.deepEqual(readBackup(orphan).records, []);
  assert.equal(buildLibrary({}).collections.length, 0);
});
