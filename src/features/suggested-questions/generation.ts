import axios from "axios";
import type { GenerateSuggestedQuestionsResponse } from "./types";

export function generationResultMessage(
  result: GenerateSuggestedQuestionsResponse,
): string {
  const message =
    result.saved > 0
      ? `질문 ${result.saved}개가 검수 대기로 등록되었습니다.`
      : "새로 등록된 질문이 없습니다.";
  return result.failed > 0
    ? `${message} 일부 공지(${result.failed}건)의 질문 생성에 실패했습니다.`
    : message;
}

export function generationErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    switch (error.response?.status) {
      case 401:
        return "인증이 필요합니다. 다시 로그인해주세요.";
      case 403:
        return "질문을 생성할 권한이 없습니다. 최고 관리자 계정을 확인해주세요.";
      case 409:
        return "이미 질문 생성이 진행 중입니다. 잠시 후 검수 대기 목록을 확인해주세요.";
      case 500:
        return "질문 생성 실행에 실패했습니다. 검수 대기 목록을 확인해주세요.";
      case 503:
        return "서버 종료 중으로 질문을 생성할 수 없습니다. 잠시 후 목록을 확인해주세요.";
    }
    if (!error.response || [408, 502, 504, 524].includes(error.response.status)) {
      return "응답 대기 시간이 초과되었거나 연결이 끊겼습니다. 서버에서 작업이 계속될 수 있으므로 다시 실행하기 전에 잠시 후 검수 대기 목록을 확인해주세요. 자동으로 재실행하지 않습니다.";
    }
  }
  return "질문 생성 결과를 확인하지 못했습니다. 다시 실행하기 전에 검수 대기 목록을 확인해주세요.";
}
