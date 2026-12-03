import assert from "node:assert/strict";
import test from "node:test";
import {
  isZiggleSuggestedSource,
  suggestedSourceLabel,
} from "../src/features/suggested-questions/sourceLabel.ts";

test("ziggle은 지글, etc와 알 수 없는 출처는 기타", () => {
  assert.equal(suggestedSourceLabel("ziggle"), "지글");
  assert.equal(suggestedSourceLabel("etc"), "기타");
  assert.equal(suggestedSourceLabel("portal"), "기타");
  assert.equal(suggestedSourceLabel(""), "기타");
  assert.equal(suggestedSourceLabel(undefined), "기타");
  assert.equal(isZiggleSuggestedSource("ziggle"), true);
  assert.equal(isZiggleSuggestedSource("etc"), false);
  assert.equal(isZiggleSuggestedSource("ziggle-notice"), false);
});
