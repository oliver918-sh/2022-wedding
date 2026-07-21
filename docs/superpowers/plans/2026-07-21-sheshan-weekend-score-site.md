# Shanghai Sheshan Weekend Score Site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and publish a responsive public score archive for the Shanghai Sheshan Weekend Golf Team, backed by a repeatable importer for the existing and future monthly Excel files.

**Architecture:** A Windows-compatible Node importer reads `.xls` and `.xlsx` files with SheetJS, normalizes each event into a checked JSON data file, and writes a human-readable import report. A single-page Vinext/React site loads that generated JSON and performs all year, month, person, and location filtering locally; deployment contains no Excel files, database, sign-in, external CDN, or runtime API.

**Tech Stack:** Vinext, React, TypeScript, CSS, SheetJS `xlsx`, Node built-in test runner, Cloudflare-compatible Sites hosting.

## Global Constraints

- Site title is “上海佘山周末队”.
- Use the supplied team photo and the photo-derived warm wood brown, cream, and amber palette.
- Hero copy is “一起挥杆，一起走过。每一场，都是我们的故事。”
- Supporting copy is “从多年前的相聚到今天的新赛，在这里重温队友们共同留下的每一次成绩与回忆。”
- Public columns are exactly 年份、月份、人名、成绩、地点; handicap, net score, fines, and Ball remain private.
- A blank `Total` stays blank; only a literal “未完成” displays “未完成”.
- Only numeric ranks 1–5 are displayed.
- Parse both date + location and location + date from the top-left pre-header area; fall back to a location encoded in the filename; never invent a missing location.
- Bundle all site assets and avoid Google Fonts, public CDNs, analytics, authentication, uploads, and runtime database dependencies.
- Source workbooks remain unchanged in `C:\Users\olive\Desktop\score`.

---

### Task 1: Scaffold the Site and Lock the Data Contract

**Files:**
- Create: `sheshan-score-site/package.json`
- Create: `sheshan-score-site/app/page.tsx`
- Create: `sheshan-score-site/app/layout.tsx`
- Create: `sheshan-score-site/app/globals.css`
- Create: `sheshan-score-site/lib/score-types.ts`
- Create: `sheshan-score-site/data/scores.json`
- Test: `sheshan-score-site/tests/score-types.test.ts`

**Interfaces:**
- Produces: `ScoreRecord`, `ScoreDataset`, and `ImportIssue` types used by the importer and UI.
- `ScoreRecord` fields: `eventId`, `date`, `year`, `month`, `person`, `score`, `rank`, `location`, `sourceFile`.

- [ ] **Step 1: Initialize the Sites project and add the importer dependency**

Run the Sites initializer once in `C:\Users\olive\Documents\Workspace\sheshan-score-site`, preserve its Vinext structure, then install `xlsx` as a production dependency and `tsx` as a development dependency.

Expected: `npm run dev` prints a healthy Local URL and `.openai/hosting.json` exists.

- [ ] **Step 2: Write the failing type-contract test**

```ts
// tests/score-types.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import type { ScoreRecord } from "../lib/score-types";

test("score supports number, unfinished, and blank", () => {
  const values: ScoreRecord["score"][] = [88, "未完成", null];
  assert.deepEqual(values, [88, "未完成", null]);
});
```

- [ ] **Step 3: Run the test and verify it fails**

Run: `npm exec tsx -- --test tests/score-types.test.ts`

Expected: FAIL because `../lib/score-types` does not exist.

- [ ] **Step 4: Define the shared data contract**

```ts
// lib/score-types.ts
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
```

- [ ] **Step 5: Add the test command and a valid empty dataset**

Merge this script into `package.json` without removing the starter scripts:

```json
{
  "scripts": {
    "test": "tsx --test tests/*.test.ts"
  }
}
```

Initialize `data/scores.json` with:

```json
{"generatedAt":"","records":[],"issues":[]}
```

- [ ] **Step 6: Run the test**

Run: `npm test`

Expected: PASS.

- [ ] **Step 7: Commit the scaffold and contract**

```powershell
git add sheshan-score-site/package.json sheshan-score-site/package-lock.json sheshan-score-site/.openai/hosting.json sheshan-score-site/app sheshan-score-site/lib sheshan-score-site/data sheshan-score-site/tests
git commit -m "chore: scaffold sheshan score site"
```

---

### Task 2: Parse Dates, Locations, Scores, and Ranks

**Files:**
- Create: `sheshan-score-site/scripts/score-parser.ts`
- Test: `sheshan-score-site/tests/score-parser.test.ts`

**Interfaces:**
- Consumes: `ScoreRecord`, `RankValue`, and `ImportIssue` from `lib/score-types.ts`.
- Produces: `parseHeader(lines, filename)`, `normalizeScore(value)`, `normalizeRank(value)`, and `parseWorksheet(rows, filename)`.

- [ ] **Step 1: Write failing tests for the confirmed parsing rules**

```ts
// tests/score-parser.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import { normalizeRank, normalizeScore, parseHeader } from "../scripts/score-parser";

test("parses date followed by location", () => {
  assert.deepEqual(parseHeader(["2019/12/13 期忠", "6/17 东庄园景"], "20260617成绩.xlsx"), {
    date: "2026-06-17", location: "东庄园景", issues: [],
  });
});

test("parses location followed by date", () => {
  assert.equal(parseHeader(["佘山 3/20"], "20210320成绩.xlsx").location, "佘山");
});

test("uses filename location when matching header has only a date", () => {
  assert.equal(parseHeader(["3/20"], "20210320佘山成绩.xlsx").location, "佘山");
});

test("reports a missing location instead of guessing", () => {
  const parsed = parseHeader(["2011/8/27"], "201108成绩表.xlsx");
  assert.equal(parsed.location, null);
  assert.equal(parsed.issues[0]?.type, "missing-location");
});

test("preserves blank and literal unfinished scores", () => {
  assert.equal(normalizeScore(undefined), null);
  assert.equal(normalizeScore(""), null);
  assert.equal(normalizeScore("未完成"), "未完成");
  assert.equal(normalizeScore(94), 94);
});

test("publishes only ranks one through five", () => {
  assert.equal(normalizeRank(1), 1);
  assert.equal(normalizeRank("5"), 5);
  assert.equal(normalizeRank(6), null);
  assert.equal(normalizeRank("7+BB"), null);
  assert.equal(normalizeRank("BB"), null);
});
```

- [ ] **Step 2: Run the parser tests and verify they fail**

Run: `npm exec tsx -- --test tests/score-parser.test.ts`

Expected: FAIL because `scripts/score-parser.ts` does not exist.

- [ ] **Step 3: Implement strict normalization and header selection**

Implement `parseHeader` so it:

1. Gets year/month/day from the first 6–8 filename digits.
2. searches pre-header lines from closest-to-header to oldest;
3. selects only a date matching the filename year/month/day, thereby ignoring stale template text;
4. removes the date token from either end and trims separators to obtain location;
5. falls back to location text between the filename date and `成绩`, `成绩表`, or `超越赛成绩`;
6. emits `missing-location` when neither source contains a location.

Implement `normalizeScore` with the exact return set `number | "未完成" | null`, and `normalizeRank` with the exact return set `1 | 2 | 3 | 4 | 5 | null`.

- [ ] **Step 4: Run parser tests**

Run: `npm exec tsx -- --test tests/score-parser.test.ts`

Expected: all parser tests PASS.

- [ ] **Step 5: Commit parser behavior**

```powershell
git add sheshan-score-site/scripts/score-parser.ts sheshan-score-site/tests/score-parser.test.ts
git commit -m "feat: parse score workbook metadata"
```

---

### Task 3: Import All Workbooks and Produce a Review Report

**Files:**
- Create: `sheshan-score-site/scripts/import-scores.ts`
- Create: `sheshan-score-site/tests/fixtures/date-location.xlsx`
- Create: `sheshan-score-site/tests/fixtures/location-date.xls`
- Test: `sheshan-score-site/tests/import-scores.test.ts`
- Modify: `sheshan-score-site/package.json`
- Generate: `sheshan-score-site/data/scores.json`
- Generate: `sheshan-score-site/data/import-report.md`

**Interfaces:**
- Consumes: `parseWorksheet(rows, filename)` from Task 2.
- Produces: `importScoreDirectory(sourceDir: string): Promise<ScoreDataset>` and the command `npm run import:scores -- "C:\Users\olive\Desktop\score"`.

- [ ] **Step 1: Create compact `.xlsx` and `.xls` fixtures and write a failing directory-import test**

```ts
// tests/import-scores.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { importScoreDirectory } from "../scripts/import-scores";

test("imports xls and xlsx and keeps blank participants", async () => {
  const result = await importScoreDirectory(path.resolve("tests/fixtures"));
  assert.equal(result.records.some(r => r.score === null), true);
  assert.equal(result.records.some(r => r.score === "未完成"), true);
  assert.equal(result.records.every(r => r.rank === null || r.rank <= 5), true);
});
```

- [ ] **Step 2: Run the importer test and verify it fails**

Run: `npm exec tsx -- --test tests/import-scores.test.ts`

Expected: FAIL because `importScoreDirectory` is missing.

- [ ] **Step 3: Implement the directory importer**

Use `xlsx.readFile(file, { cellDates: true, raw: true })`, select the first sheet containing the `姓名` and `Total` headers, and convert it with `XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null, raw: true })`.

Filter files to `.xls` and `.xlsx`; ignore temporary names beginning with `~$`. Deduplicate by event date + normalized location + person, preserve the newest source file when identical records repeat, sort records by date descending then source row, and emit issues for duplicates, parse failures, missing locations, and mismatched dates.

Write `data/scores.json` and a UTF-8 `data/import-report.md` containing totals and four issue sections with source filenames.

- [ ] **Step 4: Add the monthly update command**

```json
{
  "scripts": {
    "import:scores": "tsx scripts/import-scores.ts"
  }
}
```

Preserve all existing starter scripts when merging this entry.

- [ ] **Step 5: Run importer tests and import the real folder**

Run:

```powershell
npm exec tsx -- --test tests/import-scores.test.ts
npm run import:scores -- "C:\Users\olive\Desktop\score"
```

Expected:

- tests PASS;
- output contains records from every successfully parsed source year 2011–2026;
- latest event is `2026-06-17` at `东庄园景`;
- latest event contains 20 people;
- the report lists every workbook that still lacks a location or fails to parse.

- [ ] **Step 6: Commit importer and generated data**

```powershell
git add sheshan-score-site/package.json sheshan-score-site/package-lock.json sheshan-score-site/scripts sheshan-score-site/tests sheshan-score-site/data
git commit -m "feat: import historical golf scores"
```

---

### Task 4: Implement Search and Recent-Event Selection

**Files:**
- Create: `sheshan-score-site/lib/score-query.ts`
- Test: `sheshan-score-site/tests/score-query.test.ts`

**Interfaces:**
- Consumes: `ScoreRecord[]`.
- Produces: `filterScores(records, filters)`, `getFilterOptions(records)`, and `getLatestEvent(records)`.

- [ ] **Step 1: Write failing query tests**

```ts
// tests/score-query.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import { filterScores, getLatestEvent } from "../lib/score-query";

const records = [
  { eventId:"a", date:"2026-06-17", year:2026, month:6, person:"王裕民", score:94, rank:2, location:"东庄园景", sourceFile:"a.xlsx" },
  { eventId:"a", date:"2026-06-17", year:2026, month:6, person:"富国平", score:null, rank:null, location:"东庄园景", sourceFile:"a.xlsx" },
  { eventId:"b", date:"2025-12-17", year:2025, month:12, person:"王裕民", score:"未完成", rank:null, location:null, sourceFile:"b.xlsx" },
] as const;

test("combines year month person and location filters", () => {
  assert.equal(filterScores([...records], { year:2026, month:6, person:"王", location:"东庄" }).length, 1);
});

test("latest event contains blank participants", () => {
  assert.equal(getLatestEvent([...records]).records.length, 2);
});
```

- [ ] **Step 2: Run tests and verify they fail**

Run: `npm exec tsx -- --test tests/score-query.test.ts`

Expected: FAIL because `lib/score-query.ts` does not exist.

- [ ] **Step 3: Implement pure query helpers**

Filters use exact numeric matches for year/month and case-insensitive trimmed substring matches for person/location. `getLatestEvent` selects the maximum ISO date and returns every record with that `eventId`, including `score: null`.

- [ ] **Step 4: Run query tests**

Run: `npm exec tsx -- --test tests/score-query.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit query behavior**

```powershell
git add sheshan-score-site/lib/score-query.ts sheshan-score-site/tests/score-query.test.ts
git commit -m "feat: add score archive filtering"
```

---

### Task 5: Build the Confirmed Responsive Page

**Files:**
- Modify: `sheshan-score-site/app/page.tsx`
- Modify: `sheshan-score-site/app/layout.tsx`
- Modify: `sheshan-score-site/app/globals.css`
- Create: `sheshan-score-site/public/team.jpg`
- Modify: `sheshan-score-site/public/og.png`
- Test: `sheshan-score-site/tests/page-content.test.ts`

**Interfaces:**
- Consumes: `data/scores.json` and query helpers from Task 4.
- Produces: the single public score archive route.

- [ ] **Step 1: Write a failing page-content test**

```ts
// tests/page-content.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("page contains confirmed public copy and labels", () => {
  const page = fs.readFileSync("app/page.tsx", "utf8");
  for (const text of ["一起挥杆，一起走过。", "每一场，都是我们的故事。", "年份", "月份", "人名", "成绩", "地点"]) {
    assert.equal(page.includes(text), true, text);
  }
});
```

- [ ] **Step 2: Run the content test and verify it fails against the starter**

Run: `npm exec tsx -- --test tests/page-content.test.ts`

Expected: FAIL because starter content lacks the confirmed copy.

- [ ] **Step 3: Implement the complete page**

Build one client page with:

- photo hero, confirmed copy, and photo-derived palette;
- four labeled filters and one clear/reset action;
- a recent-results section sourced from `getLatestEvent`;
- a results table with only 年份、月份、人名、成绩、地点;
- blank score cells rendered as an empty string;
- literal unfinished score rendered as “未完成”;
- rank badge rendered only for `rank !== null`;
- missing location rendered as “未标明”;
- desktop table and mobile card presentation from the same semantic list;
- an accessible no-results message and keyboard-visible focus styles.

Remove the starter preview skeleton and `codex-preview` metadata. Set the title to `上海佘山周末队成绩档案` and description to the confirmed supporting copy.

- [ ] **Step 4: Copy and optimize the supplied photo**

Copy `C:\Users\olive\AppData\Local\Temp\codex-clipboard-cf3af28f-62c1-4227-94bb-14ea9867a02c.jpg` to `public/team.jpg` without changing faces or content. Use CSS `object-position` so the group remains visible on desktop and mobile.

- [ ] **Step 5: Create and validate one social preview**

Generate one landscape `public/og.png` matching the finished palette and exact title text. Inspect it once for incorrect or invented text; retry at most once. Wire absolute host-derived Open Graph and X metadata, or omit `og:image` if the image does not pass inspection.

- [ ] **Step 6: Run page tests and production build**

Run:

```powershell
npm exec tsx -- --test tests/*.test.ts
npm run build
```

Expected: all tests PASS and the production build exits 0.

- [ ] **Step 7: Commit the page**

```powershell
git add sheshan-score-site/app sheshan-score-site/public sheshan-score-site/tests/page-content.test.ts
git commit -m "feat: build sheshan score archive page"
```

---

### Task 6: Verify Historical Coverage, Document Monthly Updates, and Publish

**Files:**
- Create: `sheshan-score-site/README.md`
- Modify: `sheshan-score-site/data/import-report.md`
- Modify: `sheshan-score-site/.openai/hosting.json` only if Sites validation requires it

**Interfaces:**
- Consumes: the importer command, generated report, tests, and production build.
- Produces: a repeatable monthly update procedure and the public HTTPS URL.

- [ ] **Step 1: Add the exact update procedure**

```md
## 每月更新

1. 将新的 `.xls` 或 `.xlsx` 成绩表放入 `C:\Users\olive\Desktop\score`。
2. 在本站目录运行 `npm run import:scores -- "C:\Users\olive\Desktop\score"`。
3. 查看 `data/import-report.md`，补充所有“地点未标明”项目并处理解析失败或重复赛事。
4. 运行 `npm test` 与 `npm run build`。
5. 验证通过后重新发布。
```

- [ ] **Step 2: Run a compact data audit**

Add or run an audit script that asserts:

- distinct years equal `[2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026]`;
- latest event is `2026-06-17`;
- latest location is `东庄园景`;
- latest event has 20 people;
- every public rank is 1–5;
- null scores remain present;
- every issue references a source filename.

Expected: audit exits 0; any exception is corrected in parser logic or explicitly documented in `data/import-report.md` before publishing.

- [ ] **Step 3: Perform final verification**

Run:

```powershell
npm test
npm run build
```

Expected: all tests PASS and build exits 0. Do not claim China mainland reachability from a local build; verify the deployed URL after hosting and report the hosting limitation described in the design.

- [ ] **Step 4: Publish with Sites**

Use the Sites hosting workflow from the validated project directory. Confirm the returned HTTPS URL opens and serves the generated 2011–2026 dataset.

- [ ] **Step 5: Commit documentation and final report**

```powershell
git add sheshan-score-site/README.md sheshan-score-site/data/import-report.md sheshan-score-site/.openai/hosting.json
git commit -m "docs: add monthly score update workflow"
```
