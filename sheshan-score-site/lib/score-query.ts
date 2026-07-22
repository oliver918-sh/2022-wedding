import type { ScoreRecord } from "./score-types";

const EXCLUDED_PERSON_OPTIONS: ReadonlySet<string> = new Set([
  "\u5434\u6e0a",
  "姓名",
  "李珂民",
  "目前报名的20位",
  "黄皓",
]);

export interface ScoreFilters {
  year?: number;
  month?: number;
  person?: string;
  location?: string;
}

export interface ScoreFilterOptions {
  years: number[];
  months: number[];
  people: string[];
  locations: string[];
}

export interface LatestEvent {
  eventId: string;
  date: string;
  records: ScoreRecord[];
}

function includesText(value: string | null, filter: string | undefined): boolean {
  if (!filter?.trim()) return true;
  return value?.toLocaleLowerCase().includes(filter.trim().toLocaleLowerCase()) ?? false;
}

export function filterScores(records: readonly ScoreRecord[], filters: ScoreFilters): ScoreRecord[] {
  return records.filter((record) =>
    (filters.year === undefined || record.year === filters.year) &&
    (filters.month === undefined || record.month === filters.month) &&
    includesText(record.person, filters.person) &&
    includesText(record.location, filters.location),
  );
}

export function getFilterOptions(records: readonly ScoreRecord[]): ScoreFilterOptions {
  return {
    years: [...new Set(records.map((record) => record.year))].sort((a, b) => b - a),
    months: [...new Set(records.map((record) => record.month))].sort((a, b) => a - b),
    people: [...new Set(
      records
        .map((record) => record.person)
        .filter((person) => !EXCLUDED_PERSON_OPTIONS.has(person)),
    )].sort((a, b) => a.localeCompare(b)),
    locations: [...new Set(records.flatMap((record) => record.location ? [record.location] : []))]
      .sort((a, b) => a.localeCompare(b)),
  };
}

export function getLatestEvent(records: readonly ScoreRecord[]): LatestEvent | null {
  const latestDate = records.reduce<string | null>(
    (latest, record) => !latest || record.date > latest ? record.date : latest,
    null,
  );

  if (!latestDate) return null;

  const latestRecord = records.find((record) => record.date === latestDate)!;
  return {
    eventId: latestRecord.eventId,
    date: latestDate,
    records: records.filter((record) => record.eventId === latestRecord.eventId),
  };
}
