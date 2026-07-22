import type { ImportIssue, RankValue, ScoreRecord, ScoreValue } from "../lib/score-types";

export interface ParsedHeader {
  date: string;
  location: string | null;
  issues: ImportIssue[];
}

export interface ParsedWorksheet {
  records: ScoreRecord[];
  issues: ImportIssue[];
}

interface DateParts {
  year: number;
  month: number;
  day?: number;
}

interface HeaderDate extends Required<DateParts> {
  token: string;
  index: number;
}

const dateToken = /(?:(\d{4})\s*[/-]\s*)?(\d{1,2})\s*[/-]\s*(\d{1,2})/g;
const locationSeparator = /^[\s,，:：;；|｜—–-]+|[\s,，:：;；|｜—–-]+$/g;

function isCalendarDate(year: number, month: number, day: number): boolean {
  const date = new Date(Date.UTC(year, month - 1, day));
  return Number.isInteger(year)
    && Number.isInteger(month)
    && Number.isInteger(day)
    && date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

function filenameDate(filename: string): DateParts | null {
  const match = filename.match(/(\d{4})(\d{2})(\d{2})?/);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = match[3] === undefined ? undefined : Number(match[3]);
  return month >= 1 && month <= 12 && (day === undefined || isCalendarDate(year, month, day))
    ? { year, month, day }
    : null;
}

function hasInvalidFilenameDate(filename: string): boolean {
  const match = filename.match(/(\d{4})(\d{2})(\d{2})?/);
  if (!match || match[3] === undefined) return false;
  return !isCalendarDate(Number(match[1]), Number(match[2]), Number(match[3]));
}

function formatDate({ year, month, day }: Required<DateParts>): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function matchingHeaderDate(line: string, expected: DateParts | null): HeaderDate | null {
  for (const match of line.matchAll(dateToken)) {
    const year = match[1] === undefined ? expected?.year : Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (year === undefined || !isCalendarDate(year, month, day)) continue;
    if (expected && (year !== expected.year || month !== expected.month || (expected.day !== undefined && day !== expected.day))) continue;
    return { year, month, day, token: match[0], index: match.index ?? 0 };
  }
  return null;
}

function hasInvalidHeaderDate(line: string, expected: DateParts | null): boolean {
  for (const match of line.matchAll(dateToken)) {
    const year = match[1] === undefined ? expected?.year : Number(match[1]);
    if (year === undefined) continue;
    if (!isCalendarDate(year, Number(match[2]), Number(match[3]))) return true;
  }
  return false;
}

function cleanLocation(value: string): string | null {
  const location = value.replace(locationSeparator, "").trim();
  return location === "" ? null : location;
}

function locationBesideDate(line: string, date: HeaderDate): string | null {
  const before = line.slice(0, date.index).trim();
  const after = line.slice(date.index + date.token.length).trim();
  if (before === "") return cleanLocation(after);
  if (after === "") return cleanLocation(before);
  return null;
}

function filenameLocation(filename: string): string | null {
  const baseName = filename.replace(/\.[^.]+$/, "");
  const match = baseName.match(/(?:\d{8}|\d{6})(.*?)(?:超越赛成绩|成绩表|成绩)/);
  return match ? cleanLocation(match[1]) : null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeScore(value: unknown): ScoreValue {
  if (value === null || value === undefined || value === "") return null;
  if (value === "未完成") return value;
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function normalizeRank(value: unknown): RankValue {
  const normalized = typeof value === "number" ? value : typeof value === "string" && /^[1-5]$/.test(value.trim()) ? Number(value) : null;
  return normalized !== null && Number.isInteger(normalized) && normalized >= 1 && normalized <= 5
    ? normalized as Exclude<RankValue, null>
    : null;
}

export function parseHeader(lines: readonly unknown[], filename: string): ParsedHeader {
  const expected = filenameDate(filename);
  const invalidFilenameDate = hasInvalidFilenameDate(filename);
  let selected: HeaderDate | null = null;
  let selectedLine = "";
  let invalidHeaderDate = false;

  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = text(lines[index]);
    if (hasInvalidHeaderDate(line, expected)) invalidHeaderDate = true;
    const candidate = matchingHeaderDate(line, expected);
    if (candidate) {
      selected = candidate;
      selectedLine = line;
      break;
    }
  }

  const date = invalidFilenameDate || invalidHeaderDate ? "" : selected
    ? formatDate({ year: selected.year, month: selected.month, day: selected.day })
    : expected?.day === undefined ? "" : formatDate({ year: expected.year, month: expected.month, day: expected.day });
  const location = (selected ? locationBesideDate(selectedLine, selected) : null) ?? filenameLocation(filename);
  const issues: ImportIssue[] = [];

  if (!date) issues.push({ type: "parse-error", file: filename, detail: "No valid calendar date matching the filename was found." });
  if (!location) issues.push({ type: "missing-location", file: filename, detail: "No location was found in the header or filename." });
  return { date, location, issues };
}

export function parseWorksheet(rows: readonly unknown[][], filename: string): ParsedWorksheet {
  const headerIndex = rows.findIndex((row) => row.some((cell) => text(cell) === "姓名") && row.some((cell) => text(cell) === "Total"));
  if (headerIndex < 0) {
    return { records: [], issues: [{ type: "parse-error", file: filename, detail: "No 姓名 and Total header row was found." }] };
  }

  const header = rows[headerIndex];
  const personIndex = header.findIndex((cell) => text(cell) === "姓名");
  const scoreIndex = header.findIndex((cell) => text(cell) === "Total");
  const rankIndex = header.findIndex((cell) => ["名次", "排名"].includes(text(cell)));
  const parsedHeader = parseHeader(rows.slice(0, headerIndex).map((row) => row[0]), filename);
  if (parsedHeader.issues.some((issue) => issue.type === "parse-error")) {
    return { records: [], issues: parsedHeader.issues };
  }
  const [year, month] = parsedHeader.date.split("-").map(Number);
  const eventId = `${parsedHeader.date}|${parsedHeader.location ?? ""}`;
  const records: ScoreRecord[] = [];

  for (const row of rows.slice(headerIndex + 1)) {
    const person = text(row[personIndex]);
    if (!person) continue;
    records.push({
      eventId,
      date: parsedHeader.date,
      year,
      month,
      person,
      score: normalizeScore(row[scoreIndex]),
      rank: rankIndex < 0 ? null : normalizeRank(row[rankIndex]),
      location: parsedHeader.location,
      sourceFile: filename,
    });
  }

  return { records, issues: parsedHeader.issues };
}
