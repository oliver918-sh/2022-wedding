import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

test("site shell uses the active team identity and local fonts", async () => {
  const [layout, page] = await Promise.all([
    readFile(new URL("app/layout.tsx", root), "utf8"),
    readFile(new URL("app/page.tsx", root), "utf8"),
  ]);

  assert.match(layout, /title:\s*"上海佘山周末队成绩档案"/);
  assert.doesNotMatch(layout, /next\/font\/google|Starter Project/);
  assert.doesNotMatch(page, /Your site is taking shape|SkeletonPreview/);
  assert.match(page, /上海佘山周末队/);
});
