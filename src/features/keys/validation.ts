export function validateEmail(email: string): {
  isValid: boolean;
  error?: string;
} {
  const trimmed = email.trim().toLowerCase();
  if (!trimmed) {
    return { isValid: false, error: "이메일을 입력해주세요." };
  }
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(trimmed)) {
    return { isValid: false, error: "유효한 이메일 형식이 아닙니다." };
  }
  return { isValid: true };
}

export function validateDomain(domain: string): {
  isValid: boolean;
  error?: string;
} {
  const trimmed = domain.trim();

  if (!trimmed) {
    return { isValid: false, error: "도메인을 입력해주세요." };
  }
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return {
      isValid: false,
      error: "프로토콜(http://, https://)은 포함하지 마세요.",
    };
  }
  if (trimmed.includes(":")) {
    return {
      isValid: false,
      error: "포트 번호는 포함하지 마세요.",
    };
  }
  if (trimmed.includes("/")) {
    return {
      isValid: false,
      error: "경로는 포함하지 마세요.",
    };
  }
  if (trimmed === "localhost") {
    return { isValid: true };
  }

  // 와일드카드 도메인 패턴: *.example.com
  const wildcardPattern =
    /^\*\.([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;
  if (wildcardPattern.test(trimmed)) {
    return { isValid: true };
  }

  // 일반 도메인 패턴: example.com, sub.example.com 등
  const domainPattern =
    /^([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;
  if (domainPattern.test(trimmed)) {
    return { isValid: true };
  }

  return {
    isValid: false,
    error: "유효한 도메인 형식이 아닙니다. (예: example.com, *.example.com)",
  };
}

export function validateAppId(appId: string): {
  isValid: boolean;
  error?: string;
} {
  const trimmed = appId.trim();
  if (!trimmed) {
    return { isValid: false, error: "앱 ID를 입력해주세요." };
  }
  // Android applicationId / iOS bundle identifier: at least one dot (e.g. com.company.myapp)
  const segment = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/;
  if (!segment.test(trimmed)) {
    return {
      isValid: false,
      error:
        "유효한 앱 ID 형식이 아닙니다. (예: com.company.myapp, io.example.app)",
    };
  }
  return { isValid: true };
}
