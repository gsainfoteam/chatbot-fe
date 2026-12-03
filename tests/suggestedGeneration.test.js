import assert from "node:assert/strict";
import test from "node:test";
import { AxiosError } from "axios";
import { generationErrorMessage, generationResultMessage } from "../src/features/suggested-questions/generation.ts";

test("completed generation reports saved questions and partial failures independently", () => {
  const result = { pending: 3, processed: 2, saved: 2, skipped: 1, failed: 1 };
  assert.equal(generationResultMessage(result), "질문 2개가 검수 대기로 등록되었습니다. 일부 공지(1건)의 질문 생성에 실패했습니다.");
  assert.equal(generationResultMessage({ ...result, failed: 0 }), "질문 2개가 검수 대기로 등록되었습니다.");
});

test("zero saved is normal for no pending notices or skipped notices, but still reports failures", () => {
  for (const result of [
    { pending: 0, processed: 0, saved: 0, skipped: 0, failed: 0 },
    { pending: 2, processed: 2, saved: 0, skipped: 2, failed: 0 },
  ]) assert.equal(generationResultMessage(result), "새로 등록된 질문이 없습니다.");
  assert.equal(generationResultMessage({ pending: 2, processed: 0, saved: 0, skipped: 0, failed: 2 }), "새로 등록된 질문이 없습니다. 일부 공지(2건)의 질문 생성에 실패했습니다.");
});

test("generation-specific HTTP errors explain the appropriate recovery", () => {
  for (const [status, expected] of [
    [401, /인증이 필요/], [403, /권한이 없/], [409, /이미 질문 생성이 진행 중/],
    [500, /실행에 실패/], [503, /서버 종료 중/],
  ]) {
    const error = new AxiosError("error", undefined, undefined, undefined, { status });
    assert.match(generationErrorMessage(error), expected);
  }
});

test("client and proxy timeouts and network errors warn that work may continue without retry", () => {
  const errors = [
    new AxiosError("timeout", "ECONNABORTED"),
    new AxiosError("timeout", "ETIMEDOUT"),
    new AxiosError("Network Error", "ERR_NETWORK"),
    ...[408, 502, 504, 524].map(status => new AxiosError("proxy error", undefined, undefined, undefined, { status })),
  ];
  for (const error of errors) {
    const message = generationErrorMessage(error);
    assert.match(message, /서버에서 작업이 계속될 수/);
    assert.match(message, /검수 대기 목록을 확인/);
    assert.match(message, /자동으로 재실행하지 않습니다/);
  }
});
