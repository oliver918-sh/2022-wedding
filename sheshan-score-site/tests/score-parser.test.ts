import test from "node:test";
import assert from "node:assert/strict";
import { normalizeRank, normalizeScore, parseHeader, parseWorksheet } from "../scripts/score-parser";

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

test("rejects an impossible filename date and publishes no rows", () => {
  const parsed = parseWorksheet([
    ["2026/2/28 东庄"],
    ["序号", "姓名", "Total"],
    [1, "Alice", 91],
  ], "20260230成绩.xlsx");

  assert.deepEqual(parsed.records, []);
  assert.equal(parsed.issues.some((issue) => issue.type === "parse-error"), true);
});

test("rejects an impossible header date and publishes no rows", () => {
  const parsed = parseWorksheet([
    ["2/30 东庄"],
    ["序号", "姓名", "Total"],
    [1, "Alice", 91],
  ], "20260228成绩.xlsx");

  assert.deepEqual(parsed.records, []);
  assert.equal(parsed.issues.some((issue) => issue.type === "parse-error"), true);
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

test("normalizes rows below the score header", () => {
  const parsed = parseWorksheet([
    ["6/17 东庄园景"],
    ["序号", "姓名", "Total", "名次"],
    [1, "王裕民", 94, 2],
    [2, "富国平", null, "BB"],
  ], "20260617成绩.xlsx");

  assert.deepEqual(parsed.records, [
    {
      eventId: "2026-06-17|东庄园景",
      date: "2026-06-17",
      year: 2026,
      month: 6,
      person: "王裕民",
      score: 94,
      rank: 2,
      location: "东庄园景",
      sourceFile: "20260617成绩.xlsx",
    },
    {
      eventId: "2026-06-17|东庄园景",
      date: "2026-06-17",
      year: 2026,
      month: 6,
      person: "富国平",
      score: null,
      rank: null,
      location: "东庄园景",
      sourceFile: "20260617成绩.xlsx",
    },
  ]);
});

test("uses only the top-left pre-header cells for worksheet metadata", () => {
  const parsed = parseWorksheet([
    ["6/17 东庄园景", ""],
    ["", "6/17 错误地点"],
    ["序号", "姓名", "Total", "名次"],
    [1, "王裕民", 94, 2],
  ], "20260617成绩.xlsx");

  assert.equal(parsed.records[0]?.location, "东庄园景");
});
