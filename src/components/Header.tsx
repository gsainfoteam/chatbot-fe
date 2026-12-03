import { Fragment, type Ref } from "react";
import { useLocation } from "react-router-dom";
import { ChevronRight, Flag, Menu } from "lucide-react";
import { Button } from "@/components/common";
import { navItems } from "@/features/docs/navigation";
import { csReportUrl } from "@/features/support/csReport";

interface HeaderProps {
  onOpenMenu: () => void;
  menuOpen: boolean;
  menuButtonRef: Ref<HTMLButtonElement>;
}
const sections: Record<string, string[]> = {
  "/dashboard": ["위젯 관리", "사용량 대시보드"],
  "/keys": ["위젯 관리", "키·설치 관리"],
  "/limits": ["위젯 관리", "위젯별 한도 설정"],
  "/upload": ["지식 관리", "문서 관리"],
  "/unanswered": ["지식 관리", "미답변 질문"],
  "/suggested-questions": ["서비스 운영", "추천 질문 관리"],
  "/users": ["서비스 운영", "사용자 권한 관리"],
  "/login": ["관리자 콘솔", "로그인"],
};
function breadcrumbs(path: string) {
  if (!path.startsWith("/docs")) return sections[path] ?? ["관리자 콘솔"];
  for (const item of navItems) {
    const child = item.children?.find((child) => child.path === path);
    if (child) return ["개발 문서", item.title, child.title];
    if (item.path === path) return ["개발 문서", item.title];
  }
  return ["관리자 콘솔", "개발 문서"];
}

export default function Header({
  onOpenMenu,
  menuOpen,
  menuButtonRef,
}: HeaderProps) {
  const { pathname } = useLocation();
  const section = breadcrumbs(pathname);
  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-chat-border bg-chat-surface/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <Button
        ref={menuButtonRef}
        variant="ghost"
        size="icon"
        onClick={onOpenMenu}
        aria-label="콘솔 메뉴 열기"
        aria-expanded={menuOpen}
        className="lg:hidden"
      >
        <Menu className="size-5" />
      </Button>
      <nav
        aria-label="현재 위치"
        className="flex min-w-0 items-center gap-2 text-xs"
      >
        {section.map((label, index) => (
          <Fragment key={label}>
            {index > 0 && (
              <ChevronRight
                aria-hidden="true"
                className="size-3 shrink-0 text-chat-subtle"
              />
            )}
            <span
              aria-current={index === section.length - 1 ? "page" : undefined}
              className={
                index === section.length - 1
                  ? "truncate font-medium text-chat-ink-2"
                  : "shrink-0 text-chat-subtle"
              }
            >
              {label}
            </span>
          </Fragment>
        ))}
      </nav>
      <a
        href={csReportUrl("console")}
        target="_blank"
        rel="noopener noreferrer"
        className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-chat-md px-2 py-1.5 text-xs font-medium text-chat-muted transition-colors hover:bg-chat-hover hover:text-chat-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chat-brand"
      >
        <Flag className="size-3.5" strokeWidth={1.8} aria-hidden="true" />
        버그·피드백 제보
        <span className="sr-only">(새 탭)</span>
      </a>
    </header>
  );
}
