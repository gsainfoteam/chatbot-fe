import { useCallback, useEffect, useRef, useState } from "react";
import { createOrganization } from "@/api/organizations";
import { canManageOrg } from "@/api/roles";
import type { Organization } from "@/api/types";
import {
  ChevronLeft as ChevronLeftIcon,
  ChevronRight as ChevronRightIcon,
  Layers as LayersIcon,
  Plus as PlusIcon,
  Users as UsersIcon,
} from "lucide-react";
import { Button, Dialog } from "@/components/common";
import { cn } from "@/lib/utils";
import InvitationBanner from "./InvitationBanner";
import MemberManageModal from "./MemberManageModal";
import OrganizationAvatar from "./OrganizationAvatar";

interface OrganizationPanelProps {
  organizations: Organization[];
  loading: boolean;
  error: string | null;
  isGlobalSuperAdmin: boolean;
  selectedOrganizationId: string | "all";
  documentCounts: Record<string, number>;
  totalDocumentCount: number;
  onOrganizationSelect: (organizationId: string | "all") => void;
  onRefresh: () => void;
  onInvitationAccepted: () => void;
}

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export default function OrganizationPanel({
  organizations,
  loading,
  error,
  isGlobalSuperAdmin,
  selectedOrganizationId,
  documentCounts,
  totalDocumentCount,
  onOrganizationSelect,
  onRefresh,
  onInvitationAccepted,
}: OrganizationPanelProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [managingOrg, setManagingOrg] = useState<Organization | null>(null);
  const [scrollState, setScrollState] = useState({ left: false, right: false });
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const updateScrollState = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const nextLeft = el.scrollLeft > 2;
    const nextRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setScrollState((prev) =>
      prev.left === nextLeft && prev.right === nextRight
        ? prev
        : { left: nextLeft, right: nextRight },
    );
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const frameId = window.requestAnimationFrame(updateScrollState);
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(updateScrollState)
        : null;
    observer?.observe(el);
    window.addEventListener("resize", updateScrollState);
    return () => {
      window.cancelAnimationFrame(frameId);
      observer?.disconnect();
      window.removeEventListener("resize", updateScrollState);
    };
  }, [organizations.length, loading, selectedOrganizationId, updateScrollState]);

  const scrollOrganizations = (direction: -1 | 1) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distance = Math.max(180, Math.round(el.clientWidth * 0.6));
    el.scrollBy({ left: direction * distance, behavior: "smooth" });
  };

  useEffect(() => {
    if (!managingOrg) return;

    const currentOrganization = organizations.find(
      (organization) => organization.id === managingOrg.id,
    );
    if (
      !currentOrganization ||
      !canManageOrg(currentOrganization.effectiveRole)
    ) {
      setManagingOrg(null);
      return;
    }

    if (currentOrganization !== managingOrg) {
      setManagingOrg(currentOrganization);
    }
  }, [managingOrg, organizations]);

  const handleCreate = async () => {
    const trimmedName = name.trim();
    const trimmedSlug = slug.trim().toLowerCase();

    if (!trimmedName) {
      setFormError("조직 이름을 입력해주세요.");
      return;
    }
    if (!trimmedSlug) {
      setFormError("슬러그를 입력해주세요.");
      return;
    }
    if (!SLUG_PATTERN.test(trimmedSlug)) {
      setFormError(
        "슬러그는 소문자, 숫자, 하이픈만 사용할 수 있습니다. (예: student-team)",
      );
      return;
    }

    setCreating(true);
    setFormError(null);
    try {
      await createOrganization({
        name: trimmedName,
        slug: trimmedSlug,
      });
      setName("");
      setSlug("");
      setShowCreate(false);
      onRefresh();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "조직 생성에 실패했습니다.",
      );
    } finally {
      setCreating(false);
    }
  };

  const selectedOrganization =
    selectedOrganizationId === "all"
      ? null
      : (organizations.find((org) => org.id === selectedOrganizationId) ??
        null);
  const canManageSelectedOrg =
    selectedOrganization != null &&
    canManageOrg(selectedOrganization.effectiveRole);

  return (
    <>
      <div className="space-y-3">
        <InvitationBanner onAccepted={onInvitationAccepted} />

        <section
          aria-labelledby="organization-panel-heading"
          className="flex min-w-0 flex-col gap-2.5 rounded-chat-lg border border-chat-border bg-chat-sidebar px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <div className="flex shrink-0 items-center gap-1.5 pl-1">
              <h2
                id="organization-panel-heading"
                className="text-xs font-semibold text-chat-subtle"
              >
                조직
              </h2>
              {!loading && (
                <span className="rounded-full bg-chat-surface px-1.5 py-0.5 text-[11px] leading-none font-medium text-chat-subtle ring-1 ring-chat-border">
                  {organizations.length}
                </span>
              )}
            </div>

            {loading ? (
              <p className="py-1 text-sm text-chat-subtle">
                조직 목록 불러오는 중...
              </p>
            ) : organizations.length === 0 ? (
              <p className="py-1 text-sm text-chat-subtle">
                소속된 조직이 없습니다. 초대를 수락하거나 관리자에게 문의해주세요.
              </p>
            ) : (
              <div className="relative min-w-0 flex-1">
                {scrollState.left && (
                  <div className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center bg-gradient-to-r from-chat-sidebar via-chat-sidebar/95 to-transparent pr-5">
                    <button
                      type="button"
                      aria-label="이전 조직 보기"
                      onClick={() => scrollOrganizations(-1)}
                      className="pointer-events-auto flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-chat-border bg-chat-surface text-chat-ink-2 shadow-xs transition-colors hover:bg-chat-hover hover:text-chat-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chat-brand/20"
                    >
                      <ChevronLeftIcon className="size-4" />
                    </button>
                  </div>
                )}

                <div
                  ref={scrollContainerRef}
                  onScroll={updateScrollState}
                  className="scrollbar-hide flex min-w-0 items-center gap-1.5 overflow-x-auto py-0.5"
                >
                  <button
                    type="button"
                    aria-pressed={selectedOrganizationId === "all"}
                    onClick={() => onOrganizationSelect("all")}
                    className={cn(
                      "inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-chat-md border px-2.5 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chat-brand/20",
                      selectedOrganizationId === "all"
                        ? "border-chat-brand-100 bg-chat-brand-50 font-semibold text-chat-brand-strong"
                        : "border-transparent font-medium text-chat-ink-2 hover:bg-chat-surface hover:text-chat-ink",
                    )}
                  >
                    <LayersIcon className="size-3.5 shrink-0 opacity-80" />
                    <span>전체</span>
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[11px] leading-none font-medium",
                        selectedOrganizationId === "all"
                          ? "bg-chat-surface/90 text-chat-brand-strong"
                          : "bg-chat-hover text-chat-subtle",
                      )}
                    >
                      {totalDocumentCount}
                    </span>
                  </button>

                  {organizations.map((org) => {
                    const isSelected = selectedOrganizationId === org.id;
                    return (
                      <button
                        key={org.id}
                        type="button"
                        aria-pressed={isSelected}
                        title={org.name}
                        onClick={() => onOrganizationSelect(org.id)}
                        className={cn(
                          "inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-chat-md border px-2.5 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chat-brand/20",
                          isSelected
                            ? "border-chat-brand-100 bg-chat-brand-50 font-semibold text-chat-brand-strong"
                            : "border-transparent font-medium text-chat-ink-2 hover:bg-chat-surface hover:text-chat-ink",
                        )}
                      >
                        <OrganizationAvatar
                          organizationKey={org.id}
                          organizationName={org.name}
                          size="sm"
                        />
                        <span className="max-w-[160px] truncate">
                          {org.name}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-1.5 py-0.5 text-[11px] leading-none font-medium",
                            isSelected
                              ? "bg-chat-surface/90 text-chat-brand-strong"
                              : "bg-chat-hover text-chat-subtle",
                          )}
                        >
                          {documentCounts[org.id] ?? 0}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {scrollState.right && (
                  <div className="pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center bg-gradient-to-l from-chat-sidebar via-chat-sidebar/95 to-transparent pl-5">
                    <button
                      type="button"
                      aria-label="다음 조직 보기"
                      onClick={() => scrollOrganizations(1)}
                      className="pointer-events-auto flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-chat-border bg-chat-surface text-chat-ink-2 shadow-xs transition-colors hover:bg-chat-hover hover:text-chat-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chat-brand/20"
                    >
                      <ChevronRightIcon className="size-4" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {(canManageSelectedOrg || isGlobalSuperAdmin) && (
            <div className="flex shrink-0 items-center justify-end gap-1.5 border-t border-chat-border/70 pt-2 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-2.5">
              {selectedOrganization && canManageSelectedOrg && (
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={`${selectedOrganization.name} 멤버 관리`}
                  title={`${selectedOrganization.name} 멤버 관리`}
                  leftIcon={<UsersIcon className="size-3.5" />}
                  onClick={() => setManagingOrg(selectedOrganization)}
                >
                  멤버 관리
                </Button>
              )}
              {isGlobalSuperAdmin && (
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label="새 조직 생성"
                  title="새 조직 생성"
                  leftIcon={<PlusIcon className="size-3.5" />}
                  onClick={() => {
                    setShowCreate(true);
                    setFormError(null);
                  }}
                >
                  새 조직
                </Button>
              )}
            </div>
          )}
        </section>

        {error && (
          <p
            role="alert"
            className="rounded-chat-md bg-chat-brand-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </p>
        )}
      </div>

      <Dialog
        open={showCreate && isGlobalSuperAdmin}
        onOpenChange={(nextOpen) => {
          if (creating) return;
          setShowCreate(nextOpen);
          if (!nextOpen) setFormError(null);
        }}
        title="조직 생성"
        icon={<UsersIcon className="size-5" />}
        description="새 조직의 이름과 URL에 사용할 슬러그를 입력해주세요."
        size="sm"
        closeDisabled={creating}
        bodyClassName="space-y-4"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setShowCreate(false)}
              disabled={creating}
            >
              취소
            </Button>
            <Button
              onClick={() => void handleCreate()}
              loading={creating}
              loadingText="생성 중..."
            >
              생성
            </Button>
          </>
        }
      >
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium text-chat-ink-2">
            조직 이름
          </span>
          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="학생팀"
            className="w-full rounded-chat-md border border-chat-border bg-chat-surface px-3 py-2.5 text-sm text-chat-ink focus:border-chat-brand focus:outline-none focus:ring-2 focus:ring-chat-brand/20"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium text-chat-ink-2">
            슬러그
          </span>
          <input
            type="text"
            value={slug}
            onChange={(event) => setSlug(event.target.value.toLowerCase())}
            placeholder="student-team"
            className="w-full rounded-chat-md border border-chat-border bg-chat-surface px-3 py-2.5 text-sm text-chat-ink focus:border-chat-brand focus:outline-none focus:ring-2 focus:ring-chat-brand/20"
          />
        </label>
        {formError && <p className="text-sm text-red-600">{formError}</p>}
      </Dialog>

      {managingOrg && (
        <MemberManageModal
          organization={managingOrg}
          onClose={() => setManagingOrg(null)}
          onMembershipChanged={onRefresh}
        />
      )}
    </>
  );
}
