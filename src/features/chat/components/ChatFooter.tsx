import { cn } from "@/lib/utils";
import { csReportUrl } from "@/features/support/csReport";
import PartnersDialog from "./PartnersDialog";
import {
  FOOTNOTE_TEXT,
  FOOTNOTE_TEXT_SHORT,
  FOOTNOTE_TEXT_THREAD,
} from "../suggestions";

interface ChatFooterProps {
  /** 홈 화면에서 면책 문구 아래 약관·문의·크레딧 줄을 함께 보여줄 때 */
  showCredit?: boolean;
  className?: string;
}

const TERMS_URL = "https://terms.gistory.me/chatbot/tos/261201/";
const PRIVACY_URL = "https://terms.gistory.me/chatbot/privacy/261201/";

const FOOTER_LINK_CLASS =
  "rounded-sm transition-colors hover:text-chat-ink hover:underline hover:underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chat-brand";

/**
 * 메인 영역 하단 투명 푸터 (ChatGPT · Claude 스타일).
 * 홈에서는 .chat-home-bg 내부에 놓여 상단 배경과 끊김 없이 이어지고,
 * 입력창 아래에 안내 문구와 기술 파트너 크레딧을 함께 표시한다.
 */
export default function ChatFooter({
  showCredit = false,
  className,
}: ChatFooterProps) {
  return (
    <footer
      className={cn(
        "flex shrink-0 flex-col items-center gap-1 bg-transparent px-5 text-center sm:px-6 lg:px-12",
        showCredit ? "pt-2 pb-4" : "pt-0 pb-3.5",
        className,
      )}
    >
      <p className="break-keep text-[11px] leading-relaxed text-chat-subtle sm:text-xs">
        <span className="sm:hidden">{FOOTNOTE_TEXT_SHORT}</span>
        <span className="hidden sm:inline">
          {showCredit ? FOOTNOTE_TEXT : FOOTNOTE_TEXT_THREAD}
        </span>
      </p>

      <div className="flex w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] leading-normal text-chat-subtle/85">
        {showCredit && (
          <div className="flex min-w-0 flex-wrap items-center justify-center gap-x-2 gap-y-0.5">
            <a
              href={TERMS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={FOOTER_LINK_CLASS}
            >
              이용약관
            </a>
            <span aria-hidden="true" className="opacity-45">
              ·
            </span>
            <a
              href={PRIVACY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={FOOTER_LINK_CLASS}
            >
              개인정보 처리방침
            </a>
            <span aria-hidden="true" className="opacity-45">
              ·
            </span>
            <PartnersDialog className={FOOTER_LINK_CLASS} />
            <span aria-hidden="true" className="opacity-45">
              ·
            </span>
            <a
              href={csReportUrl("answer")}
              target="_blank"
              rel="noopener noreferrer"
              className={FOOTER_LINK_CLASS}
            >
              답변 제보
              <span className="sr-only"> (새 탭)</span>
            </a>
            <span aria-hidden="true" className="opacity-45">
              ·
            </span>
            <span>
              문의 :{" "}
              <a href="mailto:chatbot@gistory.me" className={FOOTER_LINK_CLASS}>
                chatbot@gistory.me
              </a>
            </span>
          </div>
        )}
        {showCredit && (
          <span aria-hidden="true" className="hidden opacity-45 xl:inline">
            |
          </span>
        )}
        <div className="inline-flex items-center justify-center gap-2 whitespace-nowrap">
          {showCredit && (
            <>
              <span className="font-medium text-chat-sidebar-muted">
                © 2026. INFOTEAM
              </span>
              <span aria-hidden="true" className="opacity-45">
                |
              </span>
            </>
          )}
          <span className="inline-flex items-center gap-1.5 text-[10px] leading-5 text-chat-subtle">
            <span>Powered by</span>
            <a
              href="https://letsur.ai"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LETSUR 웹사이트 (새 탭)"
              className={cn("inline-flex items-center py-1", FOOTER_LINK_CLASS)}
            >
              <img
                src="/letsur-logo.svg"
                alt="LETSUR"
                width={78}
                height={10}
                className="h-2.5 w-auto"
              />
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
