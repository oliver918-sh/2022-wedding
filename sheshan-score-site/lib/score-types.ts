export type ScoreValue = number | "未完成" | null;
export type RankValue = 1 | 2 | 3 | 4 | 5 | null;

export interface ScoreRecord {
  eventId: string;
  date: string;
  year: number;
  month: number;
  person: string;
  score: ScoreValue;
  rank: RankValue;
  location: string | null;
  sourceFile: string;
}

export interface ImportIssue {
  type: "missing-location" | "parse-error" | "duplicate-event" | "date-mismatch";
  file: string;
  detail: string;
}

export interface ScoreDataset {
  generatedAt: string;
  records: ScoreRecord[];
  issues: ImportIssue[];
}
