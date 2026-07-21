import test from "node:test";
import assert from "node:assert/strict";

test("dataset validator accepts valid records and rejects malformed generated data", async () => {
  const modulePath = "../lib/score-dataset";
  const scoreDataset = await import(modulePath).catch(() => null);
  assert.ok(scoreDataset, "runtime score dataset validator must exist");

  const validRecord = {
    eventId: "2026-06-17|东庄园景",
    date: "2026-06-17",
    year: 2026,
    month: 6,
    person: "柴斌荣",
    score: 88,
    rank: 1,
    location: "东庄园景",
    sourceFile: "20260617成绩.xlsx",
  };

  assert.deepEqual(scoreDataset.parseScoreRecords({ records: [validRecord] }), [validRecord]);
  assert.throws(
    () => scoreDataset.parseScoreRecords({ records: [{ ...validRecord, rank: 9 }] }),
    /Invalid score record/,
  );
  assert.throws(() => scoreDataset.parseScoreRecords({ records: "not-an-array" }), /Invalid score dataset/);
});
