import axios from "axios";

export function adminErrorMessage(
  error: unknown,
  fallback = "요청을 처리하지 못했습니다.",
): string {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 403)
      return "이 작업을 수행할 권한이 없습니다. 계정과 대상 항목을 확인해주세요.";
    if (status === 404)
      return "항목을 찾을 수 없습니다. 목록을 새로고침해주세요.";
    if (status === 409)
      return "같은 질문이 이미 등록되어 있습니다. 다른 질문을 입력해주세요.";
    const message = error.response?.data?.message;
    if (Array.isArray(message))
      return (
        message
          .filter((item): item is string => typeof item === "string")
          .join("\n") || fallback
      );
    if (typeof message === "string" && message.trim()) return message;
    return fallback;
  }
  return error instanceof Error ? error.message : fallback;
}
