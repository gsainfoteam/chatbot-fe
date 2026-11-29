import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  Code2,
  Copy,
  Globe,
  KeyRound,
  Plus,
  Smartphone,
  Trash2,
  Users,
} from "lucide-react";
import {
  getWidgetKeys,
  createWidgetKey,
  addDomainToWidgetKey,
  removeDomainFromWidgetKey,
  addAppIdToWidgetKey,
  removeAppIdFromWidgetKey,
  revokeWidgetKey,
  inviteCollaborator,
  getCollaborators,
  removeCollaborator,
} from "@/api/widgetKeys";
import type { CollaboratorResponse, WidgetKeyResponse } from "@/api/types";
import { adminErrorMessage } from "@/api/adminError";
import {
  Button,
  ConfirmDialog,
  Dialog,
  Input,
  Select,
} from "@/components/common";
import { ConsolePage, ConsolePageHeader } from "@/features/console/ConsolePage";
import { cn } from "@/lib/utils";
import { validateAppId, validateDomain } from "./validation";

function Panel({
  title,
  count,
  description,
  icon,
  actions,
  children,
}: {
  title: string;
  count?: number;
  description?: string;
  icon: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-chat-lg border border-chat-border bg-chat-surface">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-chat-border px-4 py-3.5">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-chat-ink">
            <span className="text-chat-subtle">{icon}</span>
            <span>{title}</span>
            {count !== undefined && (
              <span className="rounded-full bg-chat-hover px-1.5 py-0.5 text-[11px] font-medium text-chat-muted">
                {count}
              </span>
            )}
          </h2>
          {description && (
            <p className="mt-1 text-xs leading-5 text-chat-muted">
              {description}
            </p>
          )}
        </div>
        {actions}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}
function ErrorMessage({ error }: { error: unknown }) {
  return error ? (
    <p
      role="alert"
      className="rounded-chat-md border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive"
    >
      {adminErrorMessage(error)}
    </p>
  ) : null;
}

function CreateKeyDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (key: WidgetKeyResponse) => void;
}) {
  const [name, setName] = useState("");
  const composing = useRef(false);
  const formId = useId();
  const mutation = useMutation({
    mutationFn: () => {
      if (!name.trim()) throw new Error("위젯 이름을 입력해주세요.");
      return createWidgetKey({ name: name.trim() });
    },
    onSuccess: onCreated,
  });
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      closeDisabled={mutation.isPending}
      title="위젯 키 발급"
      description="연결할 서비스나 앱을 구분할 수 있는 이름을 입력하세요."
      icon={<KeyRound className="size-5" />}
      size="sm"
      footer={
        <>
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={mutation.isPending}
          >
            취소
          </Button>
          <Button
            type="submit"
            form={formId}
            loading={mutation.isPending}
            loadingText="발급 중…"
          >
            키 발급
          </Button>
        </>
      }
    >
      <form
        id={formId}
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!composing.current && !mutation.isPending) mutation.mutate();
        }}
      >
        <label className="block text-sm font-medium text-chat-ink">
          위젯 이름
          <Input
            autoFocus
            className="mt-2"
            value={name}
            required
            disabled={mutation.isPending}
            placeholder="예: GIST 홈페이지 챗봇"
            onChange={(event) => setName(event.target.value)}
            onCompositionStart={() => {
              composing.current = true;
            }}
            onCompositionEnd={() => {
              composing.current = false;
            }}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                (event.nativeEvent.isComposing || composing.current)
              )
                event.preventDefault();
            }}
          />
        </label>
        <ErrorMessage error={mutation.error} />
      </form>
    </Dialog>
  );
}

function ConnectionList({
  widget,
  kind,
  refresh,
}: {
  widget: WidgetKeyResponse;
  kind: "domain" | "app";
  refresh: () => Promise<void>;
}) {
  const [value, setValue] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);
  const composing = useRef(false);
  const isDomain = kind === "domain";
  const title = isDomain ? "허용 도메인" : "허용 앱 ID";
  const values = isDomain
    ? widget.allowedDomains
    : (widget.allowedAppIds ?? []);
  const editable = widget.secretKey !== "***" && widget.status === "ACTIVE";
  const add = useMutation({
    mutationFn: async () => {
      const next = value.trim();
      const validation = isDomain ? validateDomain(next) : validateAppId(next);
      if (!validation.isValid) throw new Error(validation.error);
      if (values.includes(next))
        throw new Error(`이미 등록된 ${isDomain ? "도메인" : "앱 ID"}입니다.`);
      if (isDomain) await addDomainToWidgetKey(widget.id, { domain: next });
      else await addAppIdToWidgetKey(widget.id, { appId: next });
    },
    onSuccess: async () => {
      setValue("");
      await refresh();
    },
  });
  const remove = async () => {
    if (!removing) return;
    if (isDomain) await removeDomainFromWidgetKey(widget.id, removing);
    else await removeAppIdFromWidgetKey(widget.id, removing);
    await refresh();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (editable && !composing.current && !add.isPending) add.mutate();
  };
  return (
    <Panel
      title={title}
      count={values.length}
      description={
        isDomain
          ? "위젯을 사용할 웹사이트 주소입니다."
          : "Android applicationId 또는 iOS Bundle ID입니다."
      }
      icon={
        isDomain ? (
          <Globe className="size-4" />
        ) : (
          <Smartphone className="size-4" />
        )
      }
    >
      <div className="space-y-3.5">
        {editable && (
          <form className="flex items-start gap-2" onSubmit={submit}>
            <Input
              aria-label={`${title} 추가`}
              placeholder={isDomain ? "example.com" : "com.company.app"}
              value={value}
              required
              disabled={add.isPending}
              onChange={(event) => setValue(event.target.value)}
              onCompositionStart={() => {
                composing.current = true;
              }}
              onCompositionEnd={() => {
                composing.current = false;
              }}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  (event.nativeEvent.isComposing || composing.current)
                )
                  event.preventDefault();
              }}
            />
            <Button type="submit" variant="secondary" loading={add.isPending}>
              추가
            </Button>
          </form>
        )}
        <ErrorMessage error={add.error} />
        {values.length ? (
          <ul className="divide-y divide-chat-border rounded-chat-md border border-chat-border">
            {values.map((value) => (
              <li
                key={value}
                className="flex items-center justify-between gap-3 px-3 py-2"
              >
                <span className="min-w-0 break-all font-mono text-xs text-chat-ink-2">
                  {value}
                </span>
                {editable && (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`${value} 삭제`}
                    onClick={() => setRemoving(value)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-chat-md bg-chat-sidebar px-3.5 py-3 text-sm text-chat-subtle">
            등록된 {isDomain ? "도메인이" : "앱 ID가"} 없습니다.
          </p>
        )}
        <p className="text-xs leading-5 text-chat-subtle">
          {isDomain
            ? "프로토콜·포트·경로 없이 입력하세요. 모든 하위 도메인은 *.example.com 형식으로 등록할 수 있습니다."
            : "앱에서 사용하는 식별자를 정확히 등록하세요. 웹사이트만 연결한다면 비워두어도 됩니다."}
        </p>
      </div>
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        title={`${title}${isDomain ? "을" : "를"} 삭제할까요?`}
        description={`${removing ?? ""}의 위젯 연결 허용을 해제합니다.`}
        confirmLabel="삭제"
        variant="danger"
        onConfirm={remove}
      />
    </Panel>
  );
}

function Collaborators({ widgetId }: { widgetId: string }) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [removing, setRemoving] = useState<CollaboratorResponse | null>(null);
  const [notice, setNotice] = useState("");
  const key = ["widgetCollaborators", widgetId];
  const query = useQuery({
    queryKey: key,
    queryFn: () => getCollaborators(widgetId),
  });
  const invite = useMutation({
    mutationFn: () =>
      inviteCollaborator(widgetId, {
        inviteeEmail: email.trim().toLowerCase(),
      }),
    onSuccess: async () => {
      setEmail("");
      setNotice("협업자를 초대했습니다.");
      await queryClient.invalidateQueries({ queryKey: key });
    },
  });
  return (
    <Panel
      title="협업자"
      count={query.data?.length}
      description="협업자는 키와 사용량을 조회할 수 있습니다. 키 설정은 소유자만 변경할 수 있습니다."
      icon={<Users className="size-4" />}
    >
      <div className="space-y-4">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!invite.isPending) {
              setNotice("");
              invite.mutate();
            }
          }}
        >
          <label className="min-w-0 flex-1 basis-60 text-sm font-medium text-chat-ink">
            이메일
            <Input
              className="mt-1.5"
              type="email"
              required
              placeholder="name@gist.ac.kr"
              disabled={invite.isPending}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <Button
            type="submit"
            variant="secondary"
            loading={invite.isPending}
            leftIcon={<Plus className="size-4" />}
          >
            협업자 초대
          </Button>
        </form>
        <ErrorMessage error={invite.error} />
        {notice && (
          <p role="status" className="text-sm text-chat-muted">
            {notice}
          </p>
        )}
        {query.isPending ? (
          <p role="status" className="text-sm text-chat-subtle">
            협업자를 불러오는 중…
          </p>
        ) : query.isError ? (
          <div className="space-y-3">
            <ErrorMessage error={query.error} />
            <Button variant="secondary" onClick={() => void query.refetch()}>
              다시 시도
            </Button>
          </div>
        ) : query.data.length ? (
          <ul className="divide-y divide-chat-border rounded-chat-md border border-chat-border">
            {query.data.map((person) => (
              <li
                key={person.id}
                className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3"
              >
                <div className="min-w-0">
                  <p className="break-all text-sm font-medium text-chat-ink">
                    {person.inviteeEmail}
                  </p>
                  <p className="mt-0.5 text-xs text-chat-subtle">
                    조회 권한 ·{" "}
                    {person.status === "ACCEPTED" ? "참여 중" : "초대 대기"}
                  </p>
                </div>
                <Button
                  variant="dangerLink"
                  size="sm"
                  onClick={() => setRemoving(person)}
                >
                  제거
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-chat-md bg-chat-sidebar px-3.5 py-3 text-sm text-chat-subtle">
            초대된 협업자가 없습니다.
          </p>
        )}
      </div>
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        title="협업자를 제거할까요?"
        description={`${removing?.inviteeEmail ?? ""}의 위젯 키 접근 권한을 제거합니다.`}
        confirmLabel="협업자 제거"
        variant="danger"
        onConfirm={async () => {
          if (removing) {
            await removeCollaborator(widgetId, removing.id);
            await queryClient.invalidateQueries({ queryKey: key });
          }
        }}
      />
    </Panel>
  );
}

type KeyDetailTab = "connection" | "install" | "collaborators";

function KeyDetails({
  keys,
  widget,
  onSelectKey,
  refresh,
}: {
  keys: WidgetKeyResponse[];
  widget: WidgetKeyResponse;
  onSelectKey: (id: string) => void;
  refresh: () => Promise<void>;
}) {
  const [tab, setTab] = useState<KeyDetailTab>("connection");
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [copiedTarget, setCopiedTarget] = useState<"secret" | "code" | null>(
    null,
  );
  const [copyError, setCopyError] = useState<unknown>(null);
  const shared = widget.secretKey === "***";
  const active = widget.status === "ACTIVE";
  const editable = !shared && active;
  const connectionCount =
    widget.allowedDomains.length + (widget.allowedAppIds?.length ?? 0);
  const code = `<script\n  src="https://chatbot.gistory.me/loader.js"\n  data-widget-key="${widget.secretKey.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;")}"\n></script>`;

  const copy = async (value: string, target: "secret" | "code") => {
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(value);
      setCopiedTarget(target);
    } catch {
      setCopiedTarget(null);
      setCopyError(
        new Error("복사하지 못했습니다. 내용을 선택해 직접 복사해주세요."),
      );
    }
  };

  const tabs: Array<{
    id: KeyDetailTab;
    label: string;
    icon: ReactNode;
    badge?: number;
  }> = [
    {
      id: "connection",
      label: "연결 설정",
      icon: <Globe className="size-4" />,
      badge: connectionCount,
    },
    {
      id: "install",
      label: "설치 코드",
      icon: <Code2 className="size-4" />,
    },
    {
      id: "collaborators",
      label: "협업자",
      icon: <Users className="size-4" />,
    },
  ];

  const activeTab: KeyDetailTab = editable ? tab : "connection";

  return (
    <div className="space-y-4">
      <section className="rounded-chat-lg border border-chat-border bg-chat-surface p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
          <Select
            ariaLabel={`위젯 선택 (${keys.length}개)`}
            value={widget.id}
            onValueChange={onSelectKey}
            variant="form"
            size="md"
            width="auto"
            className="w-full sm:w-auto sm:min-w-[240px] sm:max-w-[340px]"
            options={keys.map((key) => ({
              value: key.id,
              label: `${key.name}${key.status === "REVOKED" ? " (폐기됨)" : key.secretKey === "***" ? " (공유받음)" : ""}`,
            }))}
          />
          <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2 text-xs text-chat-subtle">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "rounded-chat-sm px-2 py-0.5 font-medium",
                  !active
                    ? "bg-red-50 text-red-700"
                    : shared
                      ? "bg-sky-50 text-sky-700"
                      : "bg-chat-hover text-chat-muted",
                )}
              >
                {active ? (shared ? "공유받음" : "내 소유") : "폐기됨"}
              </span>
              <span>
                발급일 {new Date(widget.createdAt).toLocaleDateString("ko-KR")}
              </span>
              <span className="text-chat-border" aria-hidden="true">
                ·
              </span>
              <span>전체 {keys.length}개</span>
            </div>
            {editable && (
              <Button
                variant="dangerLink"
                size="sm"
                leftIcon={<Trash2 className="size-4" />}
                onClick={() => setRevokeOpen(true)}
              >
                키 폐기
              </Button>
            )}
          </div>
        </div>

        <div className="mt-3.5 border-t border-chat-border/80 pt-3.5">
          {shared ? (
            <p className="text-sm leading-6 text-chat-muted">
              공유받은 위젯은 연결 설정과 사용량을 조회할 수 있습니다. 키 값과
              설치 코드는 소유자에게 문의하세요.
            </p>
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <label
                className="shrink-0 text-xs font-medium text-chat-muted sm:w-14"
                htmlFor="widget-secret"
              >
                위젯 키
              </label>
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <Input
                  id="widget-secret"
                  className="h-9 bg-chat-sidebar font-mono text-xs"
                  readOnly
                  value={widget.secretKey}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={
                    copiedTarget === "secret" ? (
                      <Check className="size-3.5 text-chat-brand-strong" />
                    ) : (
                      <Copy className="size-3.5" />
                    )
                  }
                  onClick={() => void copy(widget.secretKey, "secret")}
                >
                  {copiedTarget === "secret" ? "복사됨" : "복사"}
                </Button>
              </div>
            </div>
          )}
          {!active && (
            <p className="mt-2.5 text-sm text-chat-muted">
              폐기된 키는 사용할 수 없습니다. 새 키를 발급해 연결해주세요.
            </p>
          )}
          {copyError != null && (
            <div className="mt-2.5">
              <ErrorMessage error={copyError} />
            </div>
          )}
        </div>
      </section>

      {editable && (
        <div
          role="tablist"
          aria-label="키 관리 보기"
          className="scrollbar-hide flex items-center gap-1 overflow-x-auto shadow-[inset_0_-1px_0_0_var(--chat-border)]"
        >
          {tabs.map((item) => {
            const selected = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`keys-tab-${item.id}`}
                aria-selected={selected}
                aria-controls={`keys-tabpanel-${item.id}`}
                onClick={() => setTab(item.id)}
                className={cn(
                  "inline-flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-chat-brand",
                  selected
                    ? "border-chat-brand font-semibold text-chat-brand-strong"
                    : "border-transparent font-medium text-chat-muted hover:text-chat-ink",
                )}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[11px] leading-none font-medium",
                      selected
                        ? "bg-chat-brand-50 text-chat-brand-strong"
                        : "bg-chat-hover text-chat-subtle",
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {activeTab === "connection" && (
        <div
          role={editable ? "tabpanel" : undefined}
          id={editable ? "keys-tabpanel-connection" : undefined}
          aria-labelledby={editable ? "keys-tab-connection" : undefined}
          className="grid items-start gap-4 md:grid-cols-2"
        >
          <ConnectionList widget={widget} kind="domain" refresh={refresh} />
          <ConnectionList widget={widget} kind="app" refresh={refresh} />
        </div>
      )}

      {activeTab === "install" && editable && (
        <div
          role="tabpanel"
          id="keys-tabpanel-install"
          aria-labelledby="keys-tab-install"
          className="space-y-4"
        >
          {widget.allowedDomains.length === 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-chat-md border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-sm text-amber-900">
              <div className="flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0 text-amber-600" />
                <span>
                  아직 허용 도메인이 등록되지 않았습니다. 웹사이트에 설치하기
                  전에 도메인을 등록하세요.
                </span>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setTab("connection")}
              >
                도메인 등록하기
              </Button>
            </div>
          )}
          <Panel
            title="웹사이트 설치"
            description="허용 도메인을 등록한 뒤 웹사이트의 <body> 태그 하단에 코드를 추가하세요."
            icon={<Code2 className="size-4" />}
            actions={
              <Button
                variant="secondary"
                size="sm"
                leftIcon={
                  copiedTarget === "code" ? (
                    <Check className="size-3.5 text-chat-brand-strong" />
                  ) : (
                    <Copy className="size-3.5" />
                  )
                }
                onClick={() => void copy(code, "code")}
              >
                {copiedTarget === "code" ? "복사됨" : "코드 복사"}
              </Button>
            }
          >
            <pre className="overflow-x-auto rounded-chat-md bg-chat-code-bg p-4 text-xs leading-6 text-chat-on-brand">
              <code>{code}</code>
            </pre>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Link
                to="/docs/installation"
                className="group flex items-center justify-between gap-3 rounded-chat-md border border-chat-border bg-chat-sidebar/60 px-3.5 py-3 transition-colors hover:border-chat-brand-100 hover:bg-chat-brand-50/50"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-chat-ink group-hover:text-chat-brand-strong">
                    웹 설치 가이드
                  </p>
                  <p className="mt-0.5 text-xs text-chat-subtle">
                    HTML·React 연동과 위젯 옵션 안내
                  </p>
                </div>
                <ArrowUpRight className="size-4 shrink-0 text-chat-subtle transition-colors group-hover:text-chat-brand-strong" />
              </Link>
              <Link
                to="/docs/flutter/quick-start"
                className="group flex items-center justify-between gap-3 rounded-chat-md border border-chat-border bg-chat-sidebar/60 px-3.5 py-3 transition-colors hover:border-chat-brand-100 hover:bg-chat-brand-50/50"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-chat-ink group-hover:text-chat-brand-strong">
                    Flutter 연동 가이드
                  </p>
                  <p className="mt-0.5 text-xs text-chat-subtle">
                    iOS·Android 앱에 챗봇 위젯 연결
                  </p>
                </div>
                <ArrowUpRight className="size-4 shrink-0 text-chat-subtle transition-colors group-hover:text-chat-brand-strong" />
              </Link>
            </div>
          </Panel>
        </div>
      )}

      {activeTab === "collaborators" && editable && (
        <div
          role="tabpanel"
          id="keys-tabpanel-collaborators"
          aria-labelledby="keys-tab-collaborators"
        >
          <Collaborators widgetId={widget.id} />
        </div>
      )}

      <ConfirmDialog
        open={revokeOpen}
        onOpenChange={setRevokeOpen}
        title="위젯 키를 폐기할까요?"
        description={`‘${widget.name}’ 키를 사용하는 위젯은 더 이상 연결할 수 없습니다.`}
        confirmLabel="키 폐기"
        variant="danger"
        onConfirm={async () => {
          await revokeWidgetKey(widget.id);
          await refresh();
        }}
      />
    </div>
  );
}

export default function KeysContent() {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState("");
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState("");
  const query = useQuery({
    queryKey: ["widgetKeys"],
    queryFn: getWidgetKeys,
    staleTime: 0,
    refetchOnMount: "always",
  });
  const keys = query.data ?? [];
  const selected = keys.find((key) => key.id === selectedId) ?? keys[0];
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["widgetKeys"] });
  };
  return (
    <ConsolePage>
      <ConsolePageHeader
        title="키·설치 관리"
        description="위젯 키를 발급하고 웹사이트·앱 연결과 협업자 권한을 관리하세요."
        actions={
          <Button
            leftIcon={<Plus className="size-4" />}
            onClick={() => {
              setNotice("");
              setCreating(true);
            }}
          >
            위젯 키 발급
          </Button>
        }
      />
      {notice && (
        <p
          role="status"
          className="mb-4 rounded-chat-md border border-chat-brand-100 bg-chat-brand-50 px-4 py-3 text-sm text-chat-brand-strong"
        >
          {notice}
        </p>
      )}
      {query.isPending ? (
        <p role="status" className="py-12 text-center text-sm text-chat-subtle">
          위젯 키를 불러오는 중…
        </p>
      ) : query.isError ? (
        <div className="space-y-4">
          <ErrorMessage error={query.error} />
          <Button variant="secondary" onClick={() => void query.refetch()}>
            다시 시도
          </Button>
        </div>
      ) : !selected ? (
        <div className="rounded-chat-lg border border-dashed border-chat-border p-10 text-center">
          <KeyRound className="mx-auto mb-4 size-8 text-chat-subtle" />
          <h2 className="text-base font-semibold text-chat-ink">
            아직 위젯 키가 없습니다
          </h2>
          <p className="mt-2 mb-5 text-sm text-chat-muted">
            키를 발급하면 웹사이트나 앱에 챗봇을 연결할 수 있습니다.
          </p>
          <Button variant="secondary" onClick={() => setCreating(true)}>
            첫 위젯 키 발급
          </Button>
        </div>
      ) : (
        <KeyDetails
          key={selected.id}
          keys={keys}
          widget={selected}
          onSelectKey={(id) => {
            setSelectedId(id);
            setNotice("");
          }}
          refresh={refresh}
        />
      )}
      {creating && (
        <CreateKeyDialog
          onClose={() => setCreating(false)}
          onCreated={(key) => {
            queryClient.setQueryData<WidgetKeyResponse[]>(
              ["widgetKeys"],
              (previous) => [...(previous ?? []), key],
            );
            void refresh();
            setSelectedId(key.id);
            setCreating(false);
            setNotice(
              `‘${key.name}’ 위젯 키를 발급했습니다. 허용 도메인 또는 앱 ID를 등록해주세요.`,
            );
          }}
        />
      )}
    </ConsolePage>
  );
}
