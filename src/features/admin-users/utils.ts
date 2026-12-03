import axios from "axios";
import type { AdminRole, AdminUser } from "./types";

export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  ADMIN: "일반 관리자",
  SUPER_ADMIN: "최고 관리자",
};

export function isCurrentAdmin(user: AdminUser, currentUuid?: string): boolean {
  return !!currentUuid && user.idpUuid === currentUuid;
}

export function adminUserErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    switch (error.response?.status) {
      case 400:
        return "입력한 검색 조건이나 권한을 확인해주세요.";
      case 401:
        return "인증에 실패했습니다. 다시 로그인해주세요.";
      case 403:
        return "사용자 권한을 관리할 수 없습니다. 현재 계정의 권한을 확인해주세요.";
      case 404:
        return "대상 사용자를 찾을 수 없습니다. 목록을 새로고침해주세요.";
      case 409:
        return "마지막 최고 관리자는 일반 관리자로 변경할 수 없습니다. 다른 최고 관리자를 지정한 후 변경해주세요.";
    }
  }
  return "요청 결과를 확인하지 못했습니다. 목록을 새로고침한 후 다시 확인해주세요.";
}
