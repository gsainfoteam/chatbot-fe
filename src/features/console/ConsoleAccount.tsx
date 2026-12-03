import { Button } from "@/components/common";
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { LogIn, LogOut, UserRound } from "lucide-react";
import { getToken, useVerifyToken } from "@/api/auth";
import { performLogout } from "@/features/auth";

export default function ConsoleAccount() {
  const { pathname } = useLocation();
  const hasToken = !!getToken();
  const { data: user, isLoading } = useVerifyToken(hasToken);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await performLogout();
    } finally {
      setLoggingOut(false);
    }
  };

  if (hasToken && isLoading) {
    return (
      <p className="px-2 py-3 text-xs text-chat-subtle" role="status">
        로그인 확인 중…
      </p>
    );
  }

  if (!hasToken || !user?.uuid) {
    const returnTo = pathname === "/login" ? "/console" : pathname;
    return (
      <Link
        to={`/login?returnTo=${encodeURIComponent(returnTo)}`}
        className="mt-3 flex items-center justify-center gap-2 rounded-chat-md bg-chat-brand px-3 py-2.5 text-sm font-medium text-white hover:bg-chat-brand-strong"
      >
        <LogIn className="size-4" />
        로그인
      </Link>
    );
  }

  return (
    <div
      className="mt-4 flex min-w-0 items-center gap-2.5"
      aria-label="로그인한 사용자"
    >
      <div className="flex size-9 shrink-0 items-center justify-center rounded-full border border-chat-border bg-chat-surface text-chat-subtle">
        <UserRound className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p
          className="truncate text-sm font-medium text-chat-ink"
          title={user.name || user.email}
        >
          {user.name || user.email}
        </p>
        <p className="truncate text-xs text-chat-subtle" title={user.email}>
          {user.email}
        </p>
      </div>
      <Button
        variant="ghost"
        size="icon-lg"
        onClick={handleLogout}
        disabled={loggingOut}
        aria-label={loggingOut ? "로그아웃 중…" : "로그아웃"}
        title="로그아웃"
        className="flex size-9 shrink-0 items-center justify-center rounded-chat-md text-chat-subtle transition-colors hover:bg-chat-hover/60 hover:text-chat-ink focus-visible:outline-chat-brand disabled:opacity-50"
      >
        <LogOut className="size-4" />
      </Button>
    </div>
  );
}
