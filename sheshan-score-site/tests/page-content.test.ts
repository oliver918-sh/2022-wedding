import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

import { filterScores, getLatestEvent } from "../lib/score-query";
import type { ScoreDataset } from "../lib/score-types";

const page = fs.readFileSync("app/page.tsx", "utf8");
const css = fs.readFileSync("app/globals.css", "utf8");
const dataset = JSON.parse(fs.readFileSync("data/scores.json", "utf8")) as ScoreDataset;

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

test("filtering changes the result set and reset restores the unfiltered state", () => {
  const filtered = filterScores(dataset.records, { person: "柴斌荣", year: 2026, month: 6 });
  const reset = filterScores(dataset.records, {});

  assert.deepEqual(filtered.map((record) => record.person), ["柴斌荣"]);
  assert.equal(reset.length, dataset.records.length);
  assert.match(page, /setYear\(""\)[\s\S]*setMonth\(""\)[\s\S]*setPerson\(""\)[\s\S]*setLocation\(""\)/);
  assert.match(page, /onClick=\{resetFilters\}/);
});

test("unfiltered page uses every participant from the latest event", () => {
  const latest = getLatestEvent(dataset.records);
  assert.ok(latest);
  assert.equal(latest.date, "2026-06-17");
  assert.equal(latest.records.length, 20);
  assert.equal(new Set(latest.records.map((record) => record.person)).size, 20);
  assert.match(page, /:\s*latestEvent\?\.records\s*\?\?\s*\[\]/);
});

test("page has an accessible no-results status and exactly five public columns", () => {
  assert.match(page, /className="no-results" role="status"/);
  assert.match(page, /没有找到符合条件的成绩/);
  assert.deepEqual(
    [...page.matchAll(/<th scope="col">([^<]+)<\/th>/g)].map((match) => match[1]),
    ["年份", "月份", "人名", "成绩", "地点"],
  );
});

test("desktop rows and mobile cards expose all five fields", () => {
  for (const field of ["年份", "月份", "人名", "成绩", "地点"]) {
    assert.match(page, new RegExp(`data-label="${field}"`));
  }

  const mobileCss = css.slice(css.indexOf("@media (max-width: 640px)"));
  assert.doesNotMatch(mobileCss, /td:nth-child\(1\)\s*\{\s*display:\s*none/);
  assert.match(mobileCss, /td:nth-child\(1\)[\s\S]*grid-row:\s*2/);
  assert.match(mobileCss, /td:nth-child\(2\)[\s\S]*grid-row:\s*2/);
  assert.match(mobileCss, /td\.place[\s\S]*grid-row:\s*3/);
});

test("page preserves score, rank, and missing-location display rules", () => {
  assert.match(page, /record\.score\s*===\s*null\s*\?\s*""/);
  assert.match(page, /record\.rank\s*!==\s*null/);
  assert.match(page, /record\.location\s*\?\?\s*"未标明"/);
  assert.match(page, /record\.score\s*===\s*"未完成"/);
});

test("branding header does not claim to be navigation", () => {
  assert.doesNotMatch(page, /<nav\b/);
  assert.match(page, /<div className="nav">/);
});
