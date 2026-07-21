import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

test("site shell uses the active team identity and local fonts", async () => {
  const [layout, page, favicon] = await Promise.all([
    readFile(new URL("app/layout.tsx", root), "utf8"),
    readFile(new URL("app/page.tsx", root), "utf8"),
    readFile(new URL("public/favicon.svg", root), "utf8"),
  ]);

  assert.match(layout, /const title = "上海佘山周末队成绩档案"/);
  assert.match(layout, /return \{\s*title,/);
  assert.match(layout, /openGraph:\s*\{\s*title,/);
  assert.doesNotMatch(layout, /next\/font\/google|Starter Project/);
  assert.doesNotMatch(page, /Your site is taking shape|SkeletonPreview/);
  assert.match(page, /上海佘山周末队/);
  assert.match(favicon, /#5a2d1d|#9b4c25/);
  assert.match(favicon, />佘</);
  for (const starterAsset of ["file.svg", "globe.svg", "window.svg"]) {
    await assert.rejects(readFile(new URL(`public/${starterAsset}`, root), "utf8"));
  }
});
