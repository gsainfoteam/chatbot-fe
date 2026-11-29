import { cn } from "@/lib/utils";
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
 * 대화 화면에서는 입력창 바로 아래 한 줄 면책 문구만 조용히 표시한다.
 */
export default function ChatFooter({ showCredit = false, className }: ChatFooterProps) {
  return (
    <footer
      className={cn(
        "flex shrink-0 flex-col items-center gap-1 bg-transparent px-5 text-center",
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

      {showCredit && (
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[11px] leading-normal text-chat-subtle/85">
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
          <span>
            문의하기 :{" "}
            <a href="mailto:chatbot@gistory.me" className={FOOTER_LINK_CLASS}>
              chatbot@gistory.me
            </a>
          </span>
          <span aria-hidden="true" className="hidden opacity-35 sm:inline">
            |
          </span>
          <span className="font-medium text-chat-sidebar-muted">GIST · INFOTEAM</span>
        </div>
      )}
    </footer>
  );
}
