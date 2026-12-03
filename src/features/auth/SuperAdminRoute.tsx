import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { getToken, useVerifyToken } from "@/api/auth";
import { isSuperAdmin } from "@/api/roles";
import ConsolePageSkeleton from "@/features/console/ConsolePageSkeleton";

/** ProtectedRoute 내부에서 사용하며, 검증된 최고 관리자에게만 관리 화면을 마운트합니다. */
export default function SuperAdminRoute({ children }: { children: ReactNode }) {
  const hasToken = !!getToken();
  const { data, isPending, isError, isFetchedAfterMount } = useVerifyToken(
    hasToken,
    true,
  );
  if (hasToken && (isPending || !isFetchedAfterMount)) {
    return <ConsolePageSkeleton label="관리 권한을 확인하는 중…" />;
  }
  if (!hasToken || isError || !data?.uuid || !isSuperAdmin(data.role))
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-bold text-chat-ink">
          접근 권한이 없습니다
        </h1>
        <p className="mt-3 text-sm text-chat-muted">
          이 화면은 최고 관리자 계정만 이용할 수 있습니다.
        </p>
        <Link
          to="/dashboard"
          className="mt-6 inline-block text-sm font-medium text-chat-brand-strong underline"
        >
          대시보드로 돌아가기
        </Link>
      </main>
    );
  return children;
}
