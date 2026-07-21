import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, utimes } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import XLSX from "xlsx";
import { formatImportReport, importScoreDirectory } from "../scripts/import-scores";

function writeWorkbook(file: string, rows: unknown[][]): void {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), "Scores");
  XLSX.writeFile(workbook, file);
}

test("imports xls and xlsx and keeps blank participants", async () => {
  const result = await importScoreDirectory(path.resolve("tests/fixtures"));

  assert.equal(result.records.some((record) => record.score === null), true);
  assert.equal(result.records.some((record) => record.score === "未完成"), true);
  assert.equal(result.records.every((record) => record.rank === null || record.rank <= 5), true);
});

test("deduplicates an event participant in favor of the newest source file", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "score-import-"));
  const rows = [
    ["2026/6/17 东庄园景"],
    ["序号", "姓名", "Total", "名次"],
    [1, "张三", 91, 1],
  ];
  const older = path.join(directory, "20260617-old.xlsx");
  const newer = path.join(directory, "20260617-new.xlsx");

  try {
    writeWorkbook(older, rows);
    writeWorkbook(newer, rows);
    await utimes(older, new Date("2026-01-01"), new Date("2026-01-01"));
    await utimes(newer, new Date("2026-02-01"), new Date("2026-02-01"));

    const result = await importScoreDirectory(directory);

    assert.equal(result.records.length, 1);
    assert.equal(result.records[0]?.sourceFile, "20260617-new.xlsx");
    assert.equal(result.issues.some((issue) => issue.type === "duplicate-event" && issue.file === "20260617-old.xlsx"), true);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("reports when the worksheet date does not match its source filename", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "score-import-"));

  try {
    writeWorkbook(path.join(directory, "20260617成绩.xlsx"), [
      ["2026/6/18 东庄园景"],
      ["序号", "姓名", "Total", "名次"],
      [1, "张三", 91, 1],
    ]);

    const result = await importScoreDirectory(directory);

    assert.equal(result.issues.some((issue) => issue.type === "date-mismatch" && issue.file === "20260617成绩.xlsx"), true);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("formats totals and all four issue sections with source filenames", () => {
  const report = formatImportReport({
    generatedAt: "2026-07-21T00:00:00.000Z",
    records: [],
    issues: [
      { type: "missing-location", file: "missing.xlsx", detail: "No location." },
      { type: "parse-error", file: "broken.xls", detail: "Unreadable." },
      { type: "duplicate-event", file: "copy.xlsx", detail: "Duplicate." },
      { type: "date-mismatch", file: "wrong-date.xlsx", detail: "Wrong date." },
    ],
  }, 4);

  assert.match(report, /Workbooks scanned: 4/);
  assert.match(report, /## Missing locations[\s\S]*missing\.xlsx/);
  assert.match(report, /## Parse failures[\s\S]*broken\.xls/);
  assert.match(report, /## Duplicate events[\s\S]*copy\.xlsx/);
  assert.match(report, /## Date mismatches[\s\S]*wrong-date\.xlsx/);
});

test("sorts equal-date records by their source row", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "score-import-"));

  try {
    writeWorkbook(path.join(directory, "a.xlsx"), [
      ["2026/6/17 东庄园景"],
      ["序号", "姓名", "Total"],
      [1, "A0", 91],
      [2, "A1", 92],
    ]);
    writeWorkbook(path.join(directory, "b.xlsx"), [
      ["2026/6/17 东庄园景"],
      ["序号", "姓名", "Total"],
      [1, "B0", 93],
    ]);

    const result = await importScoreDirectory(directory);

    assert.deepEqual(result.records.map((record) => record.person), ["A0", "B0", "A1"]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
