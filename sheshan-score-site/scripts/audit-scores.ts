import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const EXPECTED_YEARS = [2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];
const EXPECTED_LATEST_DATE = "2026-06-17";
const EXPECTED_LATEST_LOCATION = "东庄园景";
const EXPECTED_LATEST_PEOPLE = 20;

interface AuditRecord {
  date?: unknown;
  year?: unknown;
  score?: unknown;
  rank?: unknown;
  location?: unknown;
}

interface AuditIssue {
  file?: unknown;
}

interface AuditDataset {
  records?: unknown;
  issues?: unknown;
}

export interface AuditSummary {
  recordCount: number;
  years: number[];
  latestDate: string;
  latestLocation: string;
  latestPeople: number;
  nullScoreCount: number;
  issueCount: number;
}

function expect(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Score archive audit failed: ${message}`);
}

function arraysEqual(left: readonly number[], right: readonly number[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

export function auditScoreDataset(value: unknown): AuditSummary {
  const dataset = value as AuditDataset;
  expect(Array.isArray(dataset.records), "records must be an array");
  expect(Array.isArray(dataset.issues), "issues must be an array");

  const records = dataset.records as AuditRecord[];
  const issues = dataset.issues as AuditIssue[];
  const years = [...new Set(records.map((record) => record.year).filter((year): year is number => typeof year === "number" && Number.isInteger(year)))].sort((left, right) => left - right);
  expect(arraysEqual(years, EXPECTED_YEARS), `years must equal [${EXPECTED_YEARS.join(", ")}]`);

  const dates = records.map((record) => record.date).filter((date): date is string => typeof date === "string");
  const latestDate = dates.reduce((latest, date) => date > latest ? date : latest, "");
  expect(latestDate === EXPECTED_LATEST_DATE, `latest event date must be ${EXPECTED_LATEST_DATE}`);

  const latestEvent = records.filter((record) => record.date === latestDate);
  expect(latestEvent.length === EXPECTED_LATEST_PEOPLE, `latest event people must equal ${EXPECTED_LATEST_PEOPLE}`);
  const latestLocations = [...new Set(latestEvent.map((record) => record.location))];
  expect(latestLocations.length === 1 && latestLocations[0] === EXPECTED_LATEST_LOCATION, `latest location must be ${EXPECTED_LATEST_LOCATION}`);

  const invalidPublicRank = records.find((record) => record.rank !== null && record.rank !== undefined && (!Number.isInteger(record.rank) || (record.rank as number) < 1 || (record.rank as number) > 5));
  expect(!invalidPublicRank, "public ranks must be integers from 1 through 5");

  const nullScoreCount = records.filter((record) => record.score === null).length;
  expect(nullScoreCount > 0, "null scores must remain present");
  expect(issues.every((issue) => typeof issue.file === "string" && issue.file.trim() !== ""), "every issue must reference a source filename");

  return {
    recordCount: records.length,
    years,
    latestDate,
    latestLocation: EXPECTED_LATEST_LOCATION,
    latestPeople: latestEvent.length,
    nullScoreCount,
    issueCount: issues.length,
  };
}

async function runCli(): Promise<void> {
  const datasetUrl = new URL("../data/scores.json", import.meta.url);
  const dataset = JSON.parse(await readFile(datasetUrl, "utf8")) as unknown;
  const summary = auditScoreDataset(dataset);
  console.log(`Score archive audit passed: ${summary.recordCount} records, ${summary.years.length} years, latest event ${summary.latestDate} (${summary.latestLocation}) with ${summary.latestPeople} people, ${summary.nullScoreCount} null scores, ${summary.issueCount} issues with source filenames.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  runCli().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
