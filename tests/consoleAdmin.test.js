import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";

// 실행 코드 자체를 변환해 검사합니다. 검증 로직을 테스트에 복제하지 않습니다.
async function loadUtility(path) {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
}
const limits = await loadUtility("../src/features/widget-limits/utils.ts");
const questions = await loadUtility("../src/features/suggested-questions/utils.ts");
const now = Date.parse("2030-01-01T00:00:00Z");
const pending = { question: "장학금 신청은 언제인가요?", prompt: "원문을 확인해주세요", status: "PENDING", expiresAt: null };

test("question limits enforce backend bounds and integer precision", () => {
  assert.deepEqual(limits.parseQuestionLimit("1", "1", "minutes"), { maxQuestions: 1, windowSeconds: 60 });
  assert.deepEqual(limits.parseQuestionLimit("10000", "30", "days"), { maxQuestions: 10000, windowSeconds: 2592000 });
  assert.deepEqual(limits.parseQuestionLimit("20", "61", "seconds"), { maxQuestions: 20, windowSeconds: 61 });
  for (const args of [["", "1", "hours"], ["0", "1", "hours"], ["10001", "1", "hours"], ["1.1", "1", "hours"], ["NaN", "1", "hours"], ["20", "59", "seconds"], ["20", "31", "days"], ["20", "", "days"], ["20", "1.5", "hours"]]) {
    assert.throws(() => limits.parseQuestionLimit(...args));
  }
});

test("existing arbitrary second windows round trip without rounding", () => {
  for (const seconds of [60, 61, 3599, 3600, 86400, 2592000]) {
    const input = limits.windowInput(seconds);
    assert.equal(limits.parseQuestionLimit("20", input.value, input.unit).windowSeconds, seconds);
  }
  assert.equal(limits.formatQuestionLimit(null), "제한 없음");
});

test("creating a question requires explicit expiry and omits an empty prompt", () => {
  const initial = questions.initialQuestionForm();
  assert.throws(() => questions.createQuestionPayload({ ...initial, question: "질문" }, now), /노출/);
  assert.deepEqual(questions.createQuestionPayload({ ...initial, question: "  질문  ", expiryMode: "none" }, now), { question: "질문", expiresAt: null });
  const form = { ...initial, question: "질문", prompt: "  요청문  ", expiryMode: "date", expiresAt: "2100-06-01T18:30:00" };
  assert.deepEqual(questions.createQuestionPayload(form, now), { question: "질문", prompt: "요청문", expiresAt: new Date(form.expiresAt).toISOString() });
});

test("approval always sends an explicit expiry; rejecting pending questions does not require one", () => {
  const form = questions.initialQuestionForm(pending);
  assert.throws(() => questions.updateQuestionPayload(form, pending, "approve", now), /노출/);
  assert.deepEqual(questions.updateQuestionPayload({ ...form, expiryMode: "none" }, pending, "approve", now), { status: "APPROVED", expiresAt: null });
  assert.deepEqual(questions.updateQuestionPayload(form, pending, "reject", now), { status: "REJECTED" });
});

test("expired questions can be edited or rejected without resending expired dates", () => {
  const original = { ...pending, status: "APPROVED", expiresAt: "2020-01-01T00:00:00.123Z" };
  const initial = questions.initialQuestionForm(original);
  assert.deepEqual(questions.updateQuestionPayload({ ...initial, question: "수정한 질문" }, original, "save", now), { question: "수정한 질문" });
  assert.deepEqual(questions.updateQuestionPayload(initial, original, "reject", now), { status: "REJECTED" });
  assert.throws(() => questions.updateQuestionPayload(initial, original, "approve", now), /이후/);
  assert.deepEqual(questions.updateQuestionPayload({ ...initial, expiryMode: "none" }, original, "approve", now), { status: "APPROVED", expiresAt: null });
});

test("content-only edits preserve review status, empty prompts are cleared with null", () => {
  const form = questions.initialQuestionForm(pending);
  assert.deepEqual(questions.updateQuestionPayload({ ...form, prompt: "  " }, pending, "save", now), { prompt: null });
  assert.deepEqual(questions.updateQuestionPayload({ ...form, question: "수정" }, pending, "save", now), { question: "수정" });
  assert.throws(() => questions.updateQuestionPayload(form, pending, "save", now), /변경된 내용/);
});

test("question and prompt lengths and invalid expiration dates are rejected", () => {
  const form = { ...questions.initialQuestionForm(), question: "질문", expiryMode: "none" };
  for (const patch of [{ question: "  " }, { question: "가".repeat(101) }, { prompt: "가".repeat(4001) }, { expiryMode: "date", expiresAt: "invalid" }, { expiryMode: "date", expiresAt: "2020-01-01T00:00:00" }]) {
    assert.throws(() => questions.createQuestionPayload({ ...form, ...patch }, now));
  }
});

test("notice links permit only HTTP(S)", () => {
  assert.equal(questions.safeNoticeUrl("https://ziggle.gistory.me/notice/123"), "https://ziggle.gistory.me/notice/123");
  for (const value of [null, "javascript:alert(1)", "data:text/html,test", "//example.com", "invalid"]) assert.equal(questions.safeNoticeUrl(value), undefined);
});
