import { Link } from "react-router-dom";
import { Code2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip } from "@/components/common";

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chat-brand";

/** 테두리는 유지하고 호버·누름 상태는 배경색과 글자색으로 표시한다 */
const STATE_CLASS =
  "border border-chat-sidebar-border bg-chat-surface text-chat-sidebar-muted transition-colors hover:bg-chat-brand-50 hover:text-chat-brand-strong active:bg-chat-brand-50 active:text-chat-brand-strong";

interface DevConsoleButtonProps {
  /** row: 사이드바 하단 전체 폭 버튼 / icon: 접힌 레일의 아이콘 버튼 */
  variant?: "row" | "icon";
}

/**
 * 사이드바 하단 '관리자 콘솔 바로가기' 버튼.
 * 공통 관리자 콘솔로 이동하며, 인증이 필요하면 보호 라우트에서 로그인으로 연결합니다.
 */
export default function DevConsoleButton({
  variant = "row",
}: DevConsoleButtonProps) {
  if (variant === "icon") {
    return (
      <Tooltip
        content="관리자 콘솔 바로가기"
        side="right"
        className="font-chat"
      >
        <Link
          to="/console"
          aria-label="관리자 콘솔 바로가기"
          className={cn(
            "flex size-9 items-center justify-center rounded-chat-md",
            STATE_CLASS,
            FOCUS_RING,
          )}
        >
          <Code2 className="size-4" aria-hidden="true" />
        </Link>
      </Tooltip>
    );
  }

  return (
    <Link
      to="/console"
      className={cn(
        "flex w-full shrink-0 items-center justify-center gap-2 rounded-chat-md px-3 py-2 text-sm leading-normal font-medium",
        STATE_CLASS,
        FOCUS_RING,
      )}
    >
      <Code2 className="size-4 shrink-0" aria-hidden="true" />
      관리자 콘솔 바로가기
    </Link>
  );
}
