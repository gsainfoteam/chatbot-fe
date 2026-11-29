import { useCallback, useLayoutEffect, useRef, useState } from "react";

const BOTTOM_THRESHOLD = 48;

/** Follow new content only while the reader stays near the latest message. */
export function useChatScroll(threadId: string | undefined, lastUserMessageId: string | undefined) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const followingRef = useRef(true);
  const [scrollState, setScrollState] = useState({ showScrollButton: false, showBottomFade: false });

  const onScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const remaining = el.scrollHeight - el.clientHeight - el.scrollTop;
    const nearBottom = remaining <= BOTTOM_THRESHOLD;
    followingRef.current = nearBottom;
    setScrollState((previous) => {
      const next = { showScrollButton: !nearBottom, showBottomFade: remaining > 1 };
      return previous.showScrollButton === next.showScrollButton && previous.showBottomFade === next.showBottomFade
        ? previous : next;
    });
  }, []);

  const scrollToLatest = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    followingRef.current = true;
    // Instant positioning keeps incoming chunks from interrupting a smooth scroll.
    el.scrollTop = el.scrollHeight;
    setScrollState((previous) => previous.showScrollButton || previous.showBottomFade
      ? { showScrollButton: false, showBottomFade: false } : previous);
  }, []);

  useLayoutEffect(() => {
    // Opening a thread or sending a new question always returns to the conversation.
    followingRef.current = true;
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [threadId, lastUserMessageId]);

  useLayoutEffect(() => {
    const viewport = scrollRef.current;
    const content = contentRef.current;
    if (!viewport || !content) return;

    const observer = new ResizeObserver(() => {
      if (followingRef.current) scrollToLatest();
      else onScroll();
    });
    // Also handle image loading, source expansion, textarea growth and mobile resizing.
    observer.observe(viewport);
    observer.observe(content);
    return () => observer.disconnect();
  }, [threadId, onScroll, scrollToLatest]);

  return { scrollRef, contentRef, onScroll, ...scrollState, scrollToLatest };
}
