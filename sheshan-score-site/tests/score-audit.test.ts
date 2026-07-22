import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

type Audit = (dataset: unknown) => unknown;

async function loadAudit(): Promise<Audit> {
  const module = await import("../scripts/audit-scores").catch(() => ({})) as Record<string, unknown>;
  assert.equal(typeof module.auditScoreDataset, "function", "auditScoreDataset must be exported by scripts/audit-scores.ts");
  return module.auditScoreDataset as Audit;
}

async function loadDataset(): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(new URL("../data/scores.json", import.meta.url), "utf8")) as Record<string, unknown>;
}

function cloneDataset(dataset: Record<string, unknown>): Record<string, unknown> {
  return JSON.parse(JSON.stringify(dataset)) as Record<string, unknown>;
}

test("the checked-in archive passes the deterministic historical audit", async () => {
  const packageJson = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8")) as { scripts?: Record<string, string> };
  assert.equal(packageJson.scripts?.["audit:scores"], "tsx scripts/audit-scores.ts");

  const audit = await loadAudit();
  const dataset = await loadDataset();
  assert.doesNotThrow(() => audit(dataset));
});

test("the audit rejects changes to every required historical assertion", async () => {
  const audit = await loadAudit();
  const dataset = await loadDataset();
  const records = dataset.records as Array<Record<string, unknown>>;
  const issues = dataset.issues as Array<Record<string, unknown>>;

  const no2011 = cloneDataset(dataset);
  no2011.records = records.filter((record) => record.year !== 2011);
  assert.throws(() => audit(no2011), /years/);

  const wrongLatestDate = cloneDataset(dataset);
  (wrongLatestDate.records as Array<Record<string, unknown>>).forEach((record) => {
    if (record.date === "2026-06-17") record.date = "2026-06-16";
  });
  assert.throws(() => audit(wrongLatestDate), /latest event date/);

  const wrongLatestLocation = cloneDataset(dataset);
  (wrongLatestLocation.records as Array<Record<string, unknown>>).find((record) => record.date === "2026-06-17")!.location = "Elsewhere";
  assert.throws(() => audit(wrongLatestLocation), /latest location/);

  const tooFewPeople = cloneDataset(dataset);
  tooFewPeople.records = (tooFewPeople.records as Array<Record<string, unknown>>).filter((record, index) => record.date !== "2026-06-17" || index !== 0);
  assert.throws(() => audit(tooFewPeople), /latest event people/);

  const duplicateLatestPerson = cloneDataset(dataset);
  const latestPeople = (duplicateLatestPerson.records as Array<Record<string, unknown>>).filter((record) => record.date === "2026-06-17");
  latestPeople[1]!.person = latestPeople[0]!.person;
  assert.throws(() => audit(duplicateLatestPerson), /unique non-empty participant names/);

  const invalidRank = cloneDataset(dataset);
  (invalidRank.records as Array<Record<string, unknown>>).find((record) => record.rank === 1)!.rank = 6;
  assert.throws(() => audit(invalidRank), /record \d+ rank/);

  const noNullScores = cloneDataset(dataset);
  (noNullScores.records as Array<Record<string, unknown>>).forEach((record) => {
    if (record.score === null) record.score = 0;
  });
  assert.throws(() => audit(noNullScores), /null scores/);

  const missingIssueFilename = cloneDataset(dataset);
  (missingIssueFilename.issues as Array<Record<string, unknown>>)[0]!.file = "";
  assert.throws(() => audit(missingIssueFilename), /source filename/);

  assert.ok(issues.length > 0);
});

test("the audit rejects malformed required record fields before aggregating", async () => {
  const audit = await loadAudit();
  const dataset = await loadDataset();
  const invalidValues: Array<[string, unknown]> = [
    ["eventId", ""],
    ["date", "2026/06/17"],
    ["year", 2026.5],
    ["month", 13],
    ["person", ""],
    ["score", "invalid"],
    ["rank", 6],
    ["location", 42],
    ["sourceFile", ""],
  ];

  for (const [field, value] of invalidValues) {
    const invalid = cloneDataset(dataset);
    (invalid.records as Array<Record<string, unknown>>)[0]![field] = value;
    assert.throws(() => audit(invalid), new RegExp(`record 0 ${field}`));
  }

  const mismatchedYear = cloneDataset(dataset);
  (mismatchedYear.records as Array<Record<string, unknown>>)[0]!.year = 2025;
  assert.throws(() => audit(mismatchedYear), /record 0 year must match date/);
});
