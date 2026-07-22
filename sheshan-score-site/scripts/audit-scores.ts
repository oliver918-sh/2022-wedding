import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const EXPECTED_YEARS = [2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];
const EXPECTED_LATEST_DATE = "2026-06-17";
const EXPECTED_LATEST_LOCATION = "东庄园景";
const EXPECTED_LATEST_PEOPLE = 20;

interface AuditRecord {
  date?: string;
  year?: number;
  month?: number;
  eventId?: string;
  person?: string;
  score?: number | string | null;
  rank?: number | null;
  location?: string | null;
  sourceFile?: string;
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

function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime())
    && parsed.getUTCFullYear() === year
    && parsed.getUTCMonth() === month - 1
    && parsed.getUTCDate() === day;
}

function validateRecord(value: unknown, index: number): asserts value is Required<AuditRecord> {
  expect(typeof value === "object" && value !== null, `record ${index} must be an object`);
  const record = value as AuditRecord;
  expect(typeof record.eventId === "string" && record.eventId.trim() !== "", `record ${index} eventId must be a non-empty string`);
  expect(isValidIsoDate(record.date), `record ${index} date must be a valid ISO date`);
  expect(typeof record.year === "number" && Number.isInteger(record.year) && record.year >= 1000 && record.year <= 9999, `record ${index} year must be an integer in range`);
  expect(typeof record.month === "number" && Number.isInteger(record.month) && record.month >= 1 && record.month <= 12, `record ${index} month must be an integer from 1 through 12`);
  const [dateYear, dateMonth] = record.date.split("-").map(Number);
  expect(record.year === dateYear, `record ${index} year must match date`);
  expect(record.month === dateMonth, `record ${index} month must match date`);
  expect(typeof record.person === "string" && record.person.trim() !== "", `record ${index} person must be a non-empty string`);
  expect(record.score === null || record.score === "未完成" || (typeof record.score === "number" && Number.isFinite(record.score)), `record ${index} score must be a number, 未完成, or null`);
  expect(record.rank === null || (typeof record.rank === "number" && Number.isInteger(record.rank) && record.rank >= 1 && record.rank <= 5), `record ${index} rank must be 1 through 5 or null`);
  expect(record.location === null || typeof record.location === "string", `record ${index} location must be a string or null`);
  expect(typeof record.sourceFile === "string" && record.sourceFile.trim() !== "", `record ${index} sourceFile must be a non-empty string`);
}

export function auditScoreDataset(value: unknown): AuditSummary {
  const dataset = value as AuditDataset;
  expect(Array.isArray(dataset.records), "records must be an array");
  expect(Array.isArray(dataset.issues), "issues must be an array");

  const records: Required<AuditRecord>[] = dataset.records.map((record, index) => {
    validateRecord(record, index);
    return record;
  });
  const issues = dataset.issues as AuditIssue[];
  const years = [...new Set(records.map((record) => record.year))].sort((left, right) => left - right);
  expect(arraysEqual(years, EXPECTED_YEARS), `years must equal [${EXPECTED_YEARS.join(", ")}]`);

  const dates = records.map((record) => record.date);
  const latestDate = dates.reduce((latest, date) => date > latest ? date : latest, "");
  expect(latestDate === EXPECTED_LATEST_DATE, `latest event date must be ${EXPECTED_LATEST_DATE}`);

  const latestEvent = records.filter((record) => record.date === latestDate);
  expect(latestEvent.length === EXPECTED_LATEST_PEOPLE, `latest event people must equal ${EXPECTED_LATEST_PEOPLE}`);
  expect(new Set(latestEvent.map((record) => record.person)).size === EXPECTED_LATEST_PEOPLE, "latest event must have 20 unique non-empty participant names");
  const latestLocations = [...new Set(latestEvent.map((record) => record.location))];
  expect(latestLocations.length === 1 && latestLocations[0] === EXPECTED_LATEST_LOCATION, `latest location must be ${EXPECTED_LATEST_LOCATION}`);

  const invalidPublicRank = records.find((record) => record.rank !== null && (!Number.isInteger(record.rank) || record.rank < 1 || record.rank > 5));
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
