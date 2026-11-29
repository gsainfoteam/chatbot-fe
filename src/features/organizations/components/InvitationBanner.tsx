import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  acceptOrganizationInvitation,
  getOrganizationInvitations,
  rejectOrganizationInvitation,
} from "@/api/organizations";
import type { OrgInvitation } from "@/api/types";
import { Mail as MailIcon } from "lucide-react";
import { Button, ConfirmDialog } from "@/components/common";
import { organizationQueryKeys } from "../queryKeys";
import { organizationRoleLabel } from "../utils";

interface InvitationBannerProps {
  onAccepted: () => void;
}

export default function InvitationBanner({
  onAccepted,
}: InvitationBannerProps) {
  const queryClient = useQueryClient();
  const [invitations, setInvitations] = useState<OrgInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);
  const [rejectingInvite, setRejectingInvite] = useState<OrgInvitation | null>(
    null,
  );

  const fetchInvitations = async () => {
    setError(null);
    try {
      setLoading(true);
      const list = await getOrganizationInvitations();
      setInvitations(list.filter((item) => item.status === "PENDING"));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "초대 목록을 불러오지 못했습니다.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchInvitations();
  }, []);

  const handleAccept = async (membershipId: string) => {
    setActingId(membershipId);
    setError(null);
    try {
      await acceptOrganizationInvitation(membershipId);
      setInvitations((prev) => prev.filter((item) => item.id !== membershipId));
      await queryClient.invalidateQueries({
        queryKey: organizationQueryKeys.all,
      });
      onAccepted();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "초대 수락에 실패했습니다.",
      );
    } finally {
      setActingId(null);
    }
  };

  const handleReject = async (membershipId: string) => {
    setActingId(membershipId);
    setError(null);
    try {
      await rejectOrganizationInvitation(membershipId);
      setInvitations((prev) => prev.filter((item) => item.id !== membershipId));
      await queryClient.invalidateQueries({
        queryKey: organizationQueryKeys.all,
      });
    } catch (err) {
      throw err instanceof Error ? err : new Error("초대 거절에 실패했습니다.");
    } finally {
      setActingId(null);
    }
  };

  if (loading || (invitations.length === 0 && !error)) {
    return null;
  }

  return (
    <>
      <section
        aria-labelledby="org-invitation-heading"
        className="rounded-chat-lg border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-chat-sm bg-amber-100/80 text-amber-700">
            <MailIcon className="h-3.5 w-3.5" />
          </span>
          <h2
            id="org-invitation-heading"
            className="text-xs font-semibold text-amber-900"
          >
            받은 조직 초대
          </h2>
          <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
            {invitations.length}
          </span>
        </div>
        {error && (
          <p className="mt-2 rounded-chat-md bg-chat-brand-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="mt-2 space-y-1.5">
          {invitations.map((invite) => (
            <div
              key={invite.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-chat-md border border-amber-200/70 bg-chat-surface px-3 py-2"
            >
              <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                <p className="truncate text-sm font-semibold text-chat-ink">
                  {invite.organizationName}
                </p>
                <p className="truncate text-xs text-chat-subtle">
                  {organizationRoleLabel(invite.role)}(으)로 초대됨 ·{" "}
                  {invite.organizationSlug}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setRejectingInvite(invite)}
                  disabled={actingId !== null}
                  className="text-chat-subtle"
                >
                  거절
                </Button>
                <Button
                  size="sm"
                  onClick={() => void handleAccept(invite.id)}
                  loading={actingId === invite.id}
                  loadingText="처리 중..."
                  disabled={actingId !== null}
                >
                  수락
                </Button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <ConfirmDialog
        open={rejectingInvite !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setRejectingInvite(null);
        }}
        title="조직 초대를 거절할까요?"
        description={
          rejectingInvite
            ? `${rejectingInvite.organizationName} 조직의 초대를 거절합니다.`
            : ""
        }
        confirmLabel="초대 거절"
        loadingLabel="거절 중..."
        variant="danger"
        fallbackErrorMessage="초대 거절에 실패했습니다."
        onConfirm={() =>
          rejectingInvite ? handleReject(rejectingInvite.id) : Promise.resolve()
        }
      />
    </>
  );
}
