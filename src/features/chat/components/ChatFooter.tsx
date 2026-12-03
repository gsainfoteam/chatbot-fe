import { useState } from "react";
import { ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { Dialog } from "@/components/common";
import { csReportUrl } from "@/features/support/csReport";
import PartnersDialog from "./PartnersDialog";
import { FOOTNOTE_TEXT, FOOTNOTE_TEXT_SHORT, FOOTNOTE_TEXT_THREAD } from "../suggestions";

interface ChatFooterProps {
  showCredit?: boolean;
  /** Keep conversation space available on desktop as well as mobile. */
  compact?: boolean;
  className?: string;
}

const TERMS_URL = "https://terms.gistory.me/chatbot/tos/261201/";
const PRIVACY_URL = "https://terms.gistory.me/chatbot/privacy/261201/";
const FOOTER_LINK_CLASS =
  "rounded-sm transition-colors hover:text-chat-ink hover:underline hover:underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chat-brand";

function ServiceLinks({ expanded = false }: { expanded?: boolean }) {
  const linkClass = cn(FOOTER_LINK_CLASS, expanded && "flex min-h-11 items-center");
  return (
    <nav aria-label="서비스 안내" className={cn("flex flex-wrap items-center", expanded ? "flex-col items-stretch text-sm" : "justify-center gap-x-4 gap-y-1 text-[11px]")}>
      <a href={TERMS_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>이용약관<span className="sr-only"> (새 탭)</span></a>
      <a href={PRIVACY_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>개인정보 처리방침<span className="sr-only"> (새 탭)</span></a>
      <PartnersDialog className={linkClass} />
      <a href={csReportUrl("answer")} target="_blank" rel="noopener noreferrer" className={linkClass}>답변 제보<span className="sr-only"> (새 탭)</span></a>
      <a href="mailto:chatbot@gistory.me" className={linkClass}>문의<span className="ml-1">: chatbot@gistory.me</span></a>
    </nav>
  );
}

function Credits({ showCopyright }: { showCopyright: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] leading-5 text-chat-subtle">
      {showCopyright && <span>© 2026. INFOTEAM</span>}
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <span>Powered by</span>
        <a href="https://letsur.ai" target="_blank" rel="noopener noreferrer" aria-label="LETSUR 웹사이트 (새 탭)" className={cn("inline-flex min-h-6 items-center", FOOTER_LINK_CLASS)}>
          <img src="/letsur-logo.svg" alt="LETSUR" width={78} height={10} className="h-2.5 w-auto" />
        </a>
      </span>
    </div>
  );
}

/** Mobile and conversation footers stay one row; all service links remain accessible. */
export default function ChatFooter({ showCredit = false, compact = false, className }: ChatFooterProps) {
  const [infoOpen, setInfoOpen] = useState(false);
  return (
    <footer className={cn("shrink-0 bg-transparent px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-chat-subtle sm:px-6 lg:px-12", className)}>
      <div className="mx-auto flex max-w-[832px] items-center justify-center gap-3">
        <p className="min-w-0 flex-1 text-[11px] leading-4 break-keep sm:flex-none sm:text-center">
          <span className="sm:hidden">{FOOTNOTE_TEXT_SHORT}</span>
          <span className="hidden sm:inline">{compact || !showCredit ? FOOTNOTE_TEXT_THREAD : FOOTNOTE_TEXT}</span>
        </p>
        <button type="button" onClick={() => setInfoOpen(true)} aria-haspopup="dialog" className={cn("flex min-h-11 shrink-0 items-center gap-1 px-2 text-[11px]", FOOTER_LINK_CLASS, !compact && "sm:hidden")}>
          서비스 정보 <ChevronUp className="size-3" aria-hidden="true" />
        </button>
      </div>

      {!compact && (
        <div className="mt-1 hidden flex-wrap items-center justify-center gap-x-4 gap-y-1 sm:flex">
          {showCredit && <ServiceLinks />}
          <Credits showCopyright={showCredit} />
        </div>
      )}

      <Dialog open={infoOpen} onOpenChange={setInfoOpen} title="서비스 정보" description={FOOTNOTE_TEXT} size="sm" closeLabel="서비스 정보 닫기">
        <ServiceLinks expanded />
        <div className="mt-4 border-t border-chat-border pt-4"><Credits showCopyright={showCredit} /></div>
      </Dialog>
    </footer>
  );
}
