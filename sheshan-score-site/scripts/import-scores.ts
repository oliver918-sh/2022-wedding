import { mkdir, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import XLSX from "xlsx";
import type { ScoreDataset, ScoreRecord } from "../lib/score-types";
import { parseWorksheet } from "./score-parser";

function hasScoreHeader(rows: readonly unknown[][]): boolean {
  return rows.some((row) => row.includes("姓名") && row.includes("Total"));
}

function sourceDate(filename: string): string | null {
  const match = filename.match(/(?:^|\D)(\d{4})(\d{2})(\d{2})(?:\D|$)/);
  if (!match) return null;
  return `${match[1]}-${match[2]}-${match[3]}`;
}

function worksheetDates(rows: readonly unknown[][], expectedDate: string): string[] {
  const headerIndex = rows.findIndex((row) => row.includes("姓名") && row.includes("Total"));
  const expectedYear = expectedDate.slice(0, 4);
  const dates = new Set<string>();

  for (const row of rows.slice(0, headerIndex < 0 ? rows.length : headerIndex)) {
    const cell = row[0];
    if (cell instanceof Date && !Number.isNaN(cell.getTime())) {
      const year = cell.getFullYear();
      const month = cell.getMonth() + 1;
      const day = cell.getDate();
      dates.add(`${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
      continue;
    }
    if (typeof cell !== "string") continue;
    for (const match of cell.matchAll(/(?:(\d{4})\s*[/-]\s*)?(\d{1,2})\s*[/-]\s*(\d{1,2})/g)) {
      const year = Number(match[1] ?? expectedYear);
      const month = Number(match[2]);
      const day = Number(match[3]);
      const value = new Date(Date.UTC(year, month - 1, day));
      if (value.getUTCFullYear() === year && value.getUTCMonth() === month - 1 && value.getUTCDate() === day) {
        dates.add(`${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
      }
    }
  }
  return [...dates];
}

interface CandidateRecord {
  record: ScoreRecord;
  modifiedAt: number;
  sourceRow: number;
}

function dedupeKey(record: ScoreRecord): string {
  const location = (record.location ?? "").normalize("NFKC").replace(/\s+/g, "").toLocaleLowerCase();
  const person = record.person.normalize("NFKC").replace(/\s+/g, "").toLocaleLowerCase();
  return `${record.date}|${location}|${person}`;
}

const issueSections: Array<{ type: ScoreDataset["issues"][number]["type"]; title: string }> = [
  { type: "missing-location", title: "Missing locations" },
  { type: "parse-error", title: "Parse failures" },
  { type: "duplicate-event", title: "Duplicate events" },
  { type: "date-mismatch", title: "Date mismatches" },
];

export function formatImportReport(dataset: ScoreDataset, workbooksScanned: number): string {
  const lines = [
    "# Score import report",
    "",
    `Generated: ${dataset.generatedAt}`,
    `Workbooks scanned: ${workbooksScanned}`,
    `Records imported: ${dataset.records.length}`,
    `Issues found: ${dataset.issues.length}`,
    "",
    "## Review and publication notes",
    "",
    "- Every listed issue includes its source filename for monthly follow-up.",
    "- Missing locations remain unguessed and are published as null; resolve them only with source evidence.",
    "- Parse failures publish no records. Duplicate rows retain the newest source record and remain listed for review.",
    "- Date mismatches are flagged for source review; confirm the event date before correcting the source or parser.",
  ];

  for (const section of issueSections) {
    const matching = dataset.issues.filter((issue) => issue.type === section.type);
    lines.push("", `## ${section.title}`, "", `Count: ${matching.length}`, "");
    if (matching.length === 0) {
      lines.push("None.");
    } else {
      lines.push(...matching.map((issue) => `- **${issue.file}**: ${issue.detail}`));
    }
  }

  return `${lines.join("\n")}\n`;
}

export async function importScoreDirectory(sourceDir: string): Promise<ScoreDataset> {
  const files = (await readdir(sourceDir, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && !entry.name.startsWith("~$") && /\.xlsx?$/i.test(entry.name))
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right));
  const candidates = new Map<string, CandidateRecord>();
  const recordsByKey = new Map<string, CandidateRecord[]>();
  const issues: ScoreDataset["issues"] = [];

  for (const filename of files) {
    try {
      const filePath = path.join(sourceDir, filename);
      const [workbook, fileStat] = await Promise.all([
        Promise.resolve(XLSX.readFile(filePath, { cellDates: true, raw: true })),
        stat(filePath),
      ]);
      let selectedRows: unknown[][] | null = null;

      for (const sheetName of workbook.SheetNames) {
        const rows = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName], {
          header: 1,
          defval: null,
          raw: true,
        });
        if (hasScoreHeader(rows)) {
          selectedRows = rows;
          break;
        }
      }

      if (!selectedRows) {
        issues.push({
          type: "parse-error",
          file: filename,
          detail: "No worksheet containing the 姓名 and Total headers was found.",
        });
        continue;
      }

      const parsed = parseWorksheet(selectedRows, filename);
      const expectedDate = sourceDate(filename);
      if (expectedDate) {
        const discoveredDates = worksheetDates(selectedRows, expectedDate);
        if (discoveredDates.length > 0 && !discoveredDates.includes(expectedDate)) {
          issues.push({
            type: "date-mismatch",
            file: filename,
            detail: `Filename date ${expectedDate} does not match worksheet date(s): ${discoveredDates.join(", ")}.`,
          });
        }
      }
      const publishableRecords = parsed.issues.some((issue) => issue.type === "parse-error") ? [] : parsed.records;
      publishableRecords.forEach((record, sourceRow) => {
        const key = dedupeKey(record);
        const candidate = { record, modifiedAt: fileStat.mtimeMs, sourceRow };
        const matchingRecords = recordsByKey.get(key) ?? [];
        matchingRecords.push(candidate);
        recordsByKey.set(key, matchingRecords);
        const existing = candidates.get(key);
        if (!existing) {
          candidates.set(key, candidate);
          return;
        }

        const candidateIsNewer = candidate.modifiedAt > existing.modifiedAt
          || (candidate.modifiedAt === existing.modifiedAt && filename.localeCompare(existing.record.sourceFile) > 0);
        const preserved = candidateIsNewer ? candidate : existing;
        candidates.set(key, preserved);
      });
      issues.push(...parsed.issues);
    } catch (error) {
      issues.push({
        type: "parse-error",
        file: filename,
        detail: error instanceof Error ? error.message : String(error),
      });
    }
  }

  for (const [key, matchingRecords] of recordsByKey) {
    if (matchingRecords.length < 2) continue;
    const preserved = candidates.get(key);
    if (!preserved) continue;
    for (const candidate of matchingRecords) {
      if (candidate === preserved) continue;
      issues.push({
        type: "duplicate-event",
        file: candidate.record.sourceFile,
        detail: `Duplicate ${preserved.record.date} / ${preserved.record.location ?? "(missing location)"} / ${preserved.record.person}; kept ${preserved.record.sourceFile}.`,
      });
    }
  }

  const records = [...candidates.values()]
    .sort((left, right) => right.record.date.localeCompare(left.record.date)
      || left.sourceRow - right.sourceRow
      || left.record.sourceFile.localeCompare(right.record.sourceFile))
    .map(({ record }) => record);
  return { generatedAt: new Date().toISOString(), records, issues };
}

async function runCli(): Promise<void> {
  const sourceDir = process.argv[2];
  if (!sourceDir) {
    throw new Error("Usage: npm run import:scores -- <workbook-directory>");
  }

  const workbooksScanned = (await readdir(sourceDir, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && !entry.name.startsWith("~$") && /\.xlsx?$/i.test(entry.name))
    .length;
  const dataset = await importScoreDirectory(sourceDir);
  const dataDir = path.resolve("data");
  await mkdir(dataDir, { recursive: true });
  await Promise.all([
    writeFile(path.join(dataDir, "scores.json"), `${JSON.stringify(dataset, null, 2)}\n`, "utf8"),
    writeFile(path.join(dataDir, "import-report.md"), formatImportReport(dataset, workbooksScanned), "utf8"),
  ]);
  console.log(`Imported ${dataset.records.length} records from ${workbooksScanned} workbooks with ${dataset.issues.length} issues.`);
}

const invokedFile = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : "";
if (import.meta.url === invokedFile) {
  runCli().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
