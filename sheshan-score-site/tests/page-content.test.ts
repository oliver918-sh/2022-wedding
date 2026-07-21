import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const page = fs.readFileSync("app/page.tsx", "utf8");

test("page contains confirmed public copy and labels", () => {
  for (const text of [
    "一起挥杆，一起走过。",
    "每一场，都是我们的故事。",
    "从多年前的相聚到今天的新赛，在这里重温队友们共同留下的每一次成绩与回忆。",
    "年份",
    "月份",
    "人名",
    "成绩",
    "地点",
  ]) {
    assert.equal(page.includes(text), true, text);
  }
});

test("page wires real score data, filters, and the latest event", () => {
  assert.match(page, /scores\.json/);
  assert.match(page, /filterScores/);
  assert.match(page, /getFilterOptions/);
  assert.match(page, /getLatestEvent/);
  assert.match(page, /latestEvent\.records/);
});

test("page preserves score, rank, and missing-location display rules", () => {
  assert.match(page, /record\.score\s*===\s*null\s*\?\s*""/);
  assert.match(page, /record\.rank\s*!==\s*null/);
  assert.match(page, /record\.location\s*\?\?\s*"未标明"/);
  assert.match(page, /未完成/);
});
