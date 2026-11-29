import assert from "node:assert/strict";
import test from "node:test";
import { csReportUrl } from "../src/features/support/csReport.ts";

test("답변 제보와 콘솔 기능 제보는 고객지원 service를 나눠 연다", () => {
  const answer = new URL(csReportUrl("answer"));
  const consoleReport = new URL(csReportUrl("console"));

  assert.equal(answer.origin, "https://cs.gistory.me");
  assert.equal(answer.searchParams.get("service"), "chatbot");
  assert.equal(consoleReport.origin, "https://cs.gistory.me");
  assert.equal(consoleReport.searchParams.get("service"), "chatbot-console");
});
