import type { RankValue, ScoreRecord, ScoreValue } from "./score-types";

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isScore(value: unknown): value is ScoreValue {
  return value === null || value === "未完成" || (typeof value === "number" && Number.isFinite(value));
}

function isRank(value: unknown): value is RankValue {
  return value === null || (typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5);
}

function isScoreRecord(value: unknown): value is ScoreRecord {
  if (!isObject(value)) return false;

  return (
    typeof value.eventId === "string" &&
    typeof value.date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value.date) &&
    typeof value.year === "number" &&
    Number.isInteger(value.year) &&
    typeof value.month === "number" &&
    Number.isInteger(value.month) &&
    value.month >= 1 &&
    value.month <= 12 &&
    typeof value.person === "string" &&
    value.person.length > 0 &&
    isScore(value.score) &&
    isRank(value.rank) &&
    (value.location === null || typeof value.location === "string") &&
    typeof value.sourceFile === "string"
  );
}

export function parseScoreRecords(dataset: unknown): ScoreRecord[] {
  if (!isObject(dataset) || !Array.isArray(dataset.records)) {
    throw new Error("Invalid score dataset: records must be an array");
  }

  return dataset.records.map((record, index) => {
    if (!isScoreRecord(record)) {
      throw new Error(`Invalid score record at index ${index}`);
    }
    return record;
  });
}
