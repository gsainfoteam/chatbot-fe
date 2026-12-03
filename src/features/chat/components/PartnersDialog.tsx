import { Dialog } from "@base-ui/react/dialog";
import { ArrowUpRight, X } from "lucide-react";
import { cn } from "@/lib/utils";

const FOCUS_RING = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chat-brand";
const WEBSITE_LINK = cn("inline-flex min-h-6 items-center gap-1 self-start rounded-chat-sm text-xs font-medium text-chat-muted transition-colors hover:text-chat-ink", FOCUS_RING);

/** Keep partner promotion available from the footer without taking up conversation space. */
export default function PartnersDialog({ className }: { className?: string }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger className={className}>함께하는 파트너</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/30" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-chat-border bg-chat-surface font-chat text-chat-ink shadow-xl outline-none">
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-chat-border p-5 sm:p-6">
            <div className="min-w-0">
              <Dialog.Title className="text-lg font-semibold">함께하는 파트너</Dialog.Title>
              <Dialog.Description className="mt-1.5 text-sm leading-relaxed break-keep text-chat-muted">
                GIST 챗봇을 함께 만들어가는 기술 파트너와 학교를 소개합니다.
              </Dialog.Description>
            </div>
            <Dialog.Close aria-label="파트너 소개 닫기" className={cn("-mt-1 -mr-1 flex size-9 shrink-0 items-center justify-center rounded-full text-chat-muted transition-colors hover:bg-chat-hover", FOCUS_RING)}>
              <X className="size-5" aria-hidden="true" />
            </Dialog.Close>
          </div>

          <div className="flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain p-5 sm:p-6">
            <section aria-label="LETSUR 기술 파트너" className="flex flex-col gap-3 rounded-2xl border border-chat-border bg-chat-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <img src="/partners/letsur-color.svg" alt="LETSUR" width={500} height={67} className="h-4 w-auto" />
                <span className="text-[11px] text-chat-subtle">기술 파트너</span>
              </div>
              <div>
                <h3 className="text-sm font-medium">Powered by LETSUR AI Gateway</h3>
                <p className="mt-1.5 text-sm leading-relaxed break-keep text-chat-muted">
                  LETSUR의 AI Gateway와 모델 라우팅 기술이 GIST 챗봇의 답변 생성과 안정적인 응답을 지원합니다.
                </p>
              </div>
              <a href="https://letsur.ai" target="_blank" rel="noopener noreferrer" className={WEBSITE_LINK}>
                LETSUR 알아보기 <ArrowUpRight className="size-3.5" aria-hidden="true" /><span className="sr-only"> (새 탭)</span>
              </a>
            </section>

            <section aria-label="GIST 학생팀 지원" className="flex flex-col gap-3 rounded-2xl border border-chat-border p-4">
              <div className="flex items-center justify-between gap-3">
                <img src="/partners/gist-color.svg" alt="GIST" width={1530} height={468} className="h-6 w-auto" />
                <span className="text-[11px] text-chat-subtle">운영 지원</span>
              </div>
              <div>
                <h3 className="text-sm font-medium">GIST 학생팀</h3>
                <p className="mt-1.5 text-sm leading-relaxed break-keep text-chat-muted">
                  서버 인프라부터 학내 홍보까지, GIST의 지원으로 학생들을 위한 정보 서비스를 함께 만들어갑니다.
                </p>
              </div>
              <a href="https://ewww.gist.ac.kr/" target="_blank" rel="noopener noreferrer" className={WEBSITE_LINK}>
                GIST 알아보기 <ArrowUpRight className="size-3.5" aria-hidden="true" /><span className="sr-only"> (새 탭)</span>
              </a>
            </section>

            <div className="border-t border-chat-border pt-4">
              <p className="text-sm font-medium">GIST 챗봇과 함께하고 싶으신가요?</p>
              <p className="mt-1 text-xs leading-relaxed text-chat-muted">기술 후원, 인프라 지원, 협업 제안을 기다립니다.</p>
              <a href="mailto:chatbot@gistory.me?subject=GIST%20챗봇%20파트너%20문의" className={cn(WEBSITE_LINK, "mt-1")}>
                파트너 문의 <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
