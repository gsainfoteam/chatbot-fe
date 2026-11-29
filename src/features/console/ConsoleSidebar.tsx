import { Button } from "@/components/common";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  Code2,
  Files,
  Flag,
  PanelsTopLeft,
  Settings2,
  X,
} from "lucide-react";
import { csReportUrl } from "@/features/support/csReport";
import { useDocumentManagementAccess } from "@/features/organizations";
import DocsSidebar from "@/features/docs/DocsSidebar";
import ConsoleNavGroup from "./ConsoleNavGroup";
import ConsoleAccount from "./ConsoleAccount";
import { cn } from "@/lib/utils";

export default function ConsoleSidebar({ onClose }: { onClose?: () => void }) {
  const { pathname } = useLocation();
  const { canAccess, isSuperAdmin } = useDocumentManagementAccess();
  const navigationLink = (to: string, label: string) => (
    <NavLink
      to={to}
      onClick={onClose}
      className={({ isActive }) =>
        cn(
          "block rounded-chat-md px-3 py-2 text-[13px] transition-colors focus-visible:outline-chat-brand",
          isActive
            ? "bg-chat-brand-50 font-semibold text-chat-brand-strong"
            : "text-chat-subtle hover:bg-chat-hover hover:text-chat-ink",
        )
      }
    >
      {label}
    </NavLink>
  );

  return (
    <div className="flex h-full flex-col bg-chat-sidebar text-chat-ink-2">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-chat-border/80 px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            to="/"
            onClick={onClose}
            aria-label="홈으로 이동"
            className="shrink-0 rounded-chat-md focus-visible:outline-chat-brand"
          >
            <img src="/logo-mark.svg" alt="" className="size-7" />
          </Link>
          <Link
            to="/console"
            onClick={onClose}
            className="flex min-w-0 items-center gap-2.5 rounded-chat-md focus-visible:outline-chat-brand"
          >
            <span className="truncate text-[15px] font-semibold tracking-tight text-chat-ink">
              관리자 콘솔
            </span>
            <span
              aria-hidden="true"
              className="inline-flex shrink-0 items-center rounded-chat-sm border border-chat-border bg-chat-surface px-1.5 py-0.5 text-chat-subtle"
            >
              <Code2 className="size-3.5" />
            </span>
          </Link>
        </div>
        {onClose && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="메뉴 닫기"
            className="rounded-chat-md p-2 hover:bg-chat-hover"
          >
            <X className="size-5" />
          </Button>
        )}
      </div>
      <div
        className="min-h-0 flex-1 overflow-y-auto px-4 py-4"
        style={{ overflowAnchor: "none" }}
      >
        <nav aria-label="관리자 콘솔 메뉴" className="space-y-3">
          <ConsoleNavGroup
            label="위젯 관리"
            icon={PanelsTopLeft}
            active={
              pathname === "/dashboard" ||
              pathname === "/keys" ||
              pathname === "/limits"
            }
          >
            {navigationLink("/dashboard", "사용량 대시보드")}
            {navigationLink("/keys", "키·설치 관리")}
            {navigationLink("/limits", "위젯별 한도 설정")}
          </ConsoleNavGroup>
          <ConsoleNavGroup
            label="지식 관리"
            icon={Files}
            active={pathname === "/upload" || pathname === "/unanswered"}
          >
            {canAccess && navigationLink("/upload", "문서 관리")}
            {navigationLink("/unanswered", "미답변 질문")}
          </ConsoleNavGroup>
          {isSuperAdmin && (
            <ConsoleNavGroup
              label="서비스 운영"
              icon={Settings2}
              active={pathname === "/suggested-questions"}
            >
              {navigationLink("/suggested-questions", "추천 질문 관리")}
            </ConsoleNavGroup>
          )}
          <ConsoleNavGroup
            label="개발 문서"
            icon={BookOpen}
            active={pathname.startsWith("/docs")}
            defaultOpen={false}
          >
            <DocsSidebar onNavigate={onClose} />
          </ConsoleNavGroup>
        </nav>
      </div>
      <div className="shrink-0 border-t border-chat-border/80 p-4">
        <a
          href={csReportUrl("console")}
          target="_blank"
          rel="noopener noreferrer"
          className="mb-2 flex items-center justify-center gap-2 rounded-chat-md px-3 py-2 text-sm font-medium text-chat-muted transition-colors hover:bg-chat-hover hover:text-chat-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chat-brand"
        >
          <Flag className="size-4" strokeWidth={1.8} aria-hidden="true" />
          기능 제보
          <span className="sr-only">(새 탭)</span>
        </a>
        <Link
          to="/"
          onClick={onClose}
          className="flex items-center justify-center gap-2 rounded-chat-md border border-chat-border bg-chat-surface px-3 py-2.5 text-sm font-medium text-chat-muted transition-colors hover:border-chat-border hover:bg-chat-sidebar hover:text-chat-ink"
        >
          <ArrowLeft className="size-[18px]" />
          채팅으로 돌아가기
        </Link>
        <ConsoleAccount />
      </div>
    </div>
  );
}
