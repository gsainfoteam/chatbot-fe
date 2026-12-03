import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { generate, OUTPUT_PATH } from "../scripts/extract-launcher-icons.mjs";

test("docs icon module is in sync with loader.js (run: npm run icons:extract)", () => {
  const current = readFileSync(OUTPUT_PATH, "utf8");
  assert.equal(current, generate());
});

// 누락된 에셋이나 배포 URL이 문서에 섞이면 갤러리가 실제 런처와 달라진다.
test("all gallery assets exist locally and keep their exported SVG dimensions", () => {
  const generated = generate();
  const sources = [...generated.matchAll(/src=\\"(\/launcher-icons\/[^"\\]+)\\"/g)].map((match) => match[1]);
  assert.equal(sources.length, 10);
  assert.equal(new Set(sources).size, 10);
  for (const source of sources) {
    const asset = readFileSync(new URL(`../public${source}`, import.meta.url), "utf8");
    assert.match(asset, /<svg[^>]+width="[\d.]+"[^>]+height="[\d.]+"/);
    assert.ok(asset.length > 100);
  }
  assert.ok(!generated.includes("https://"));
});
