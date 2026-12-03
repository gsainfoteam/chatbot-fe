import assert from "node:assert/strict";
import test from "node:test";
import { AxiosError } from "axios";
import {
  adminUserErrorMessage,
  isCurrentAdmin,
} from "../src/features/admin-users/utils.ts";

test("self identification compares the IDP identifier, never the database ID or email", () => {
  const user = {
    id: "database-id",
    idpUuid: "idp-id",
    email: "admin@example.com",
  };
  assert.equal(isCurrentAdmin(user, "idp-id"), true);
  assert.equal(isCurrentAdmin(user, "database-id"), false);
  assert.equal(isCurrentAdmin(user, "admin@example.com"), false);
  assert.equal(isCurrentAdmin(user, undefined), false);
  assert.equal(isCurrentAdmin({ ...user, idpUuid: "" }, ""), false);
});

test("role management explains each API error including last-super-admin protection", () => {
  for (const [status, pattern] of [
    [400, /검색 조건이나 권한/],
    [401, /인증에 실패/],
    [403, /현재 계정의 권한/],
    [404, /대상 사용자를 찾을 수 없/],
    [409, /마지막 최고 관리자.*다른 최고 관리자를 지정/],
  ]) {
    const error = new AxiosError("error", undefined, undefined, undefined, {
      status,
    });
    assert.match(adminUserErrorMessage(error), pattern);
  }
});

test("uncertain mutation outcomes ask to check the list rather than claiming no change", () => {
  for (const error of [
    new AxiosError("timeout", "ECONNABORTED"),
    new Error("network"),
  ]) {
    assert.match(
      adminUserErrorMessage(error),
      /요청 결과를 확인하지 못했습니다.*목록을 새로고침/,
    );
  }
});
