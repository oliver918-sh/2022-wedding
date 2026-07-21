import test from "node:test";
import assert from "node:assert/strict";
import type { ScoreRecord } from "../lib/score-types";

test("score supports number, unfinished, and blank", () => {
  const values: ScoreRecord["score"][] = [88, "未完成", null];
  assert.deepEqual(values, [88, "未完成", null]);
});
