import { Flag } from "lucide-react";
import { cn } from "@/lib/utils";
import { csReportUrl } from "@/features/support/csReport";

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chat-brand";

/** 이 답변에 대한 제보. 위젯 헤더의 신고와 같이 고객지원으로 새 탭을 연다. */
export default function AnswerReportLink({ className }: { className?: string }) {
  return (
    <a
      href={csReportUrl("answer")}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="이 답변 제보, 새 탭에서 열림"
      className={cn(
        "inline-flex h-8 items-center gap-1 rounded-chat-md px-2 text-xs text-chat-sidebar-muted transition-colors hover:bg-chat-hover hover:text-chat-ink pointer-coarse:h-9",
        FOCUS_RING,
        className,
      )}
    >
      <Flag className="size-3.5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
      제보
    </a>
  );
}
