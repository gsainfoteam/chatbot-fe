import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { ChevronLeft, ChevronRight, RefreshCw, Search } from "lucide-react";
import { Button, ConfirmDialog, Input, Select } from "@/components/common";
import { getToken, useVerifyToken, verifyToken } from "@/api/auth";
import { isSuperAdmin } from "@/api/roles";
import { ConsolePage, ConsolePageHeader } from "@/features/console/ConsolePage";
import { adminUserKeys, getAdminUsers, updateAdminUserRole } from "./api";
import {
  ADMIN_ROLE_LABELS,
  adminUserErrorMessage,
  isCurrentAdmin,
} from "./utils";
import type { AdminRole, AdminUser, AdminUserFilters } from "./types";

const ROLE_OPTIONS = [
  { value: "ADMIN", label: ADMIN_ROLE_LABELS.ADMIN },
  { value: "SUPER_ADMIN", label: ADMIN_ROLE_LABELS.SUPER_ADMIN },
];

export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const auth = useVerifyToken(!!getToken());
  const [filters, setFilters] = useState<AdminUserFilters>({
    page: 1,
    role: "all",
    search: "",
  });
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [target, setTarget] = useState<{
    user: AdminUser;
    role: AdminRole;
  } | null>(null);
  const submitting = useRef(false);

  const refreshCurrentUser = async () => {
    const currentUser = await queryClient.fetchQuery({
      queryKey: ["auth", "verify"],
      queryFn: verifyToken,
      staleTime: 0,
      retry: false,
    });
    if (!isSuperAdmin(currentUser.role)) {
      navigate("/dashboard", { replace: true });
      queryClient.removeQueries({ queryKey: adminUserKeys.all });
    }
    return currentUser;
  };

  const recheckForbidden = async (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 403) {
      // Keep the original operation error if verification also fails.
      try {
        await refreshCurrentUser();
      } catch {
        /* Auth query exposes the error. */
      }
    }
  };

  const query = useQuery({
    queryKey: adminUserKeys.list(filters),
    queryFn: async ({ signal }) => {
      try {
        return await getAdminUsers(filters, signal);
      } catch (error) {
        await recheckForbidden(error);
        throw error;
      }
    },
    enabled: !auth.isError && isSuperAdmin(auth.data?.role),
    staleTime: 0,
    retry: false,
  });

  const mutation = useMutation({
    mutationFn: ({ user, role }: { user: AdminUser; role: AdminRole }) =>
      updateAdminUserRole(user.id, role),
    retry: false,
    networkMode: "always",
    onSuccess: async (updated) => {
      if (
        isCurrentAdmin(updated, auth.data?.uuid) &&
        updated.role === "ADMIN"
      ) {
        // Do not request the SUPER_ADMIN-only list after demoting ourselves.
        await queryClient.cancelQueries({ queryKey: adminUserKeys.all });
        try {
          await refreshCurrentUser();
        } catch {
          // The role change succeeded. Leave even if verification is unavailable.
        } finally {
          navigate("/dashboard", { replace: true });
          queryClient.removeQueries({ queryKey: adminUserKeys.all });
        }
        return;
      }
      setNotice(
        `${updated.name || updated.email}님의 권한을 ${ADMIN_ROLE_LABELS[updated.role]}로 변경했습니다.`,
      );
      await queryClient.invalidateQueries({ queryKey: adminUserKeys.all });
    },
    onError: recheckForbidden,
  });

  const confirmChange = async () => {
    if (!target || submitting.current || !isSuperAdmin(auth.data?.role)) return;
    submitting.current = true;
    setNotice("");
    try {
      await mutation.mutateAsync(target);
    } catch (error) {
      throw new Error(adminUserErrorMessage(error));
    } finally {
      submitting.current = false;
    }
  };

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setFilters((current) => ({ ...current, page: 1, search: search.trim() }));
  };
  const data = query.data;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.size)) : 1;
  const busy = mutation.isPending;

  return (
    <ConsolePage>
      <ConsolePageHeader
        title="사용자 권한 관리"
        description="관리자의 전역 권한을 관리합니다. 변경한 권한은 다음 요청부터 적용됩니다."
      />
      <p className="mb-5 text-sm text-chat-subtle">
        한 번 이상 로그인한 사용자만 표시됩니다. 전역 권한은 조직의 관리자·멤버
        권한과 별개입니다.
      </p>
      {notice && (
        <p
          role="status"
          className="mb-5 rounded-chat-md border border-green-100 bg-green-50 p-4 text-sm text-green-800"
        >
          {notice}
        </p>
      )}
      <form
        onSubmit={submitSearch}
        className="flex flex-wrap items-end gap-3 rounded-chat-lg border border-chat-border bg-chat-sidebar/70 p-4"
      >
        <Select
          label="전역 권한"
          className="sm:w-44"
          value={filters.role}
          disabled={busy}
          onValueChange={(role) =>
            setFilters((current) => ({
              ...current,
              role: role as AdminUserFilters["role"],
              page: 1,
            }))
          }
          options={[{ value: "all", label: "전체 권한" }, ...ROLE_OPTIONS]}
        />
        <label className="min-w-0 flex-1 basis-60 text-xs font-medium text-chat-subtle">
          이름 또는 이메일
          <Input
            className="mt-1.5"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            maxLength={100}
            placeholder="이름 또는 이메일 검색"
            disabled={busy}
          />
        </label>
        <Button
          type="submit"
          disabled={busy || query.isFetching}
          leftIcon={<Search className="size-4" />}
        >
          검색
        </Button>
        <Button
          variant="secondary"
          disabled={busy}
          loading={query.isFetching}
          leftIcon={<RefreshCw className="size-4" />}
          onClick={() => void query.refetch()}
        >
          새로고침
        </Button>
      </form>
      <section
        aria-label="사용자 목록"
        className="mt-6 overflow-hidden rounded-chat-lg border border-chat-border"
      >
        <div className="flex items-center justify-between border-b border-chat-border px-5 py-4">
          <h2 className="text-sm font-semibold text-chat-ink">사용자 목록</h2>
          {data && (
            <span className="text-xs text-chat-subtle">
              총 {data.total.toLocaleString()}명
            </span>
          )}
        </div>
        {query.isPending ? (
          <p
            role="status"
            className="p-12 text-center text-sm text-chat-subtle"
          >
            사용자를 불러오는 중…
          </p>
        ) : query.isError ? (
          <div role="alert" className="space-y-4 p-8 text-center">
            <p className="text-sm text-red-700">
              {adminUserErrorMessage(query.error)}
            </p>
            <Button variant="secondary" onClick={() => void query.refetch()}>
              다시 시도
            </Button>
          </div>
        ) : !data?.items.length ? (
          <div className="p-12 text-center text-sm text-chat-subtle">
            <p>조건에 맞는 사용자가 없습니다.</p>
            {filters.page > 1 && (
              <Button
                variant="link"
                onClick={() =>
                  setFilters((current) => ({ ...current, page: 1 }))
                }
              >
                첫 페이지로 이동
              </Button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-chat-border">
            {data.items.map((user) => (
              <li
                key={user.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-5"
              >
                <div className="min-w-0 flex-1 basis-60">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="break-words text-sm font-semibold text-chat-ink">
                      {user.name || "이름 없음"}
                    </span>
                    {isCurrentAdmin(user, auth.data?.uuid) && (
                      <span className="rounded-chat-sm bg-chat-brand-50 px-2 py-0.5 text-xs text-chat-brand-strong">
                        내 계정
                      </span>
                    )}
                    <span className="rounded-chat-sm bg-chat-sidebar px-2 py-0.5 text-xs text-chat-subtle">
                      {ADMIN_ROLE_LABELS[user.role]}
                    </span>
                  </div>
                  <p className="mt-1 break-all text-sm text-chat-muted">
                    {user.email}
                  </p>
                  <p className="mt-2 text-xs text-chat-subtle">
                    최근 변경:{" "}
                    {new Date(user.updatedAt).toLocaleString("ko-KR")}
                  </p>
                </div>
                <Select
                  ariaLabel={`${user.name || user.email} 전역 권한`}
                  width="md"
                  value={user.role}
                  disabled={busy || query.isFetching}
                  options={ROLE_OPTIONS}
                  onValueChange={(role) => {
                    if (
                      role !== user.role &&
                      (role === "ADMIN" || role === "SUPER_ADMIN")
                    ) {
                      setTarget({ user, role });
                    }
                  }}
                />
              </li>
            ))}
          </ul>
        )}
        {data && !query.isError && data.total > 0 && (
          <div className="flex items-center justify-between gap-3 border-t border-chat-border px-5 py-4 text-xs text-chat-subtle">
            <span>
              {data.page} / {totalPages} 페이지
            </span>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={busy || query.isFetching || data.page <= 1}
                leftIcon={<ChevronLeft className="size-3.5" />}
                onClick={() =>
                  setFilters((current) => ({
                    ...current,
                    page: current.page - 1,
                  }))
                }
              >
                이전
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={busy || query.isFetching || data.page >= totalPages}
                rightIcon={<ChevronRight className="size-3.5" />}
                onClick={() =>
                  setFilters((current) => ({
                    ...current,
                    page: current.page + 1,
                  }))
                }
              >
                다음
              </Button>
            </div>
          </div>
        )}
      </section>
      {target && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) setTarget(null);
          }}
          title="전역 권한을 변경할까요?"
          description={
            <>
              {target.user.name || target.user.email} ({target.user.email})님의
              권한을 {ADMIN_ROLE_LABELS[target.user.role]}에서{" "}
              {ADMIN_ROLE_LABELS[target.role]}로 변경합니다.
              {target.role === "SUPER_ADMIN"
                ? " 최고 관리자는 사용자 권한을 포함한 서비스 운영 기능을 관리할 수 있습니다."
                : " 최고 관리자 전용 기능에 더 이상 접근할 수 없습니다."}
              {isCurrentAdmin(target.user, auth.data?.uuid) &&
                target.role === "ADMIN" &&
                " 내 계정의 권한을 변경하면 대시보드로 이동합니다."}
            </>
          }
          variant={target.role === "ADMIN" ? "danger" : "primary"}
          confirmLabel="권한 변경"
          loadingLabel="변경 중…"
          onConfirm={confirmChange}
        />
      )}
    </ConsolePage>
  );
}
