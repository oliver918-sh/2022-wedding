import test from "node:test";
import assert from "node:assert/strict";
import type { ScoreRecord } from "../lib/score-types";
import { filterScores, getFilterOptions, getLatestEvent } from "../lib/score-query";

const records: ScoreRecord[] = [
  {
    eventId: "a",
    date: "2026-06-17",
    year: 2026,
    month: 6,
    person: "Alice Wang",
    score: 94,
    rank: 2,
    location: "East Garden",
    sourceFile: "a.xlsx",
  },
  {
    eventId: "a",
    date: "2026-06-17",
    year: 2026,
    month: 6,
    person: "Bob Fu",
    score: null,
    rank: null,
    location: "East Garden",
    sourceFile: "a.xlsx",
  },
  {
    eventId: "b",
    date: "2025-12-17",
    year: 2025,
    month: 12,
    person: "Alice Wang",
    score: "未完成",
    rank: null,
    location: null,
    sourceFile: "b.xlsx",
  },
  {
    eventId: "c",
    date: "2026-01-20",
    year: 2026,
    month: 1,
    person: "Carla Li",
    score: 88,
    rank: 1,
    location: "West Course",
    sourceFile: "c.xlsx",
  },
];

test("combines exact year and month with trimmed case-insensitive text filters", () => {
  const result = filterScores(records, {
    year: 2026,
    month: 6,
    person: "  ALICE ",
    location: " garden ",
  });

  assert.deepEqual(result, [records[0]]);
});

test("does not match a location filter against missing locations", () => {
  assert.deepEqual(filterScores(records, { location: "garden" }), [records[0], records[1]]);
});

test("returns unique sorted values for every filter control", () => {
  assert.deepEqual(getFilterOptions(records), {
    years: [2026, 2025],
    months: [1, 6, 12],
    people: ["Alice Wang", "Bob Fu", "Carla Li"],
    locations: ["East Garden", "West Course"],
  });
});

test("excludes known non-person placeholders from person options", () => {
  const nonPeople = ["\u5434\u6e0a", "姓名", "李珂民", "目前报名的20位", "黄皓"];
  const options = getFilterOptions([
    ...records,
    ...nonPeople.map((person, index) => ({
      ...records[0],
      eventId: `placeholder-${index}`,
      person,
    })),
    { ...records[0], eventId: "normal-person", person: "王小明" },
  ]);

  for (const person of nonPeople) {
    assert.ok(!options.people.includes(person), `${person} should not be a selectable person`);
  }
  assert.ok(options.people.includes("王小明"));
  assert.deepEqual(options.people, [...options.people].sort((a, b) => a.localeCompare(b)));
});

test("latest event contains every participant including blank scores", () => {
  assert.deepEqual(getLatestEvent(records), {
    eventId: "a",
    date: "2026-06-17",
    records: [records[0], records[1]],
  });
});

test("latest event is absent for an empty archive", () => {
  assert.equal(getLatestEvent([]), null);
});
