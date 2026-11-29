import { useEffect, type RefObject } from "react";

const EDGE_WIDTH = 24;
const DIRECTION_THRESHOLD = 12;
const OPEN_DISTANCE = 64;
const HORIZONTAL_RATIO = 1.5;

interface SwipeStart {
  id: number;
  x: number;
  y: number;
  horizontal: boolean;
}

/** Only claim a single-finger, rightward gesture that starts at the screen edge. */
export function useSidebarSwipe({
  targetRef,
  enabled,
  onOpen,
  desktopQuery,
  pathname,
}: {
  targetRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  onOpen: () => void;
  desktopQuery: string;
  pathname: string;
}) {
  useEffect(() => {
    const target = targetRef.current;
    if (!enabled || !target) return;
    const desktop = window.matchMedia(desktopQuery);
    let start: SwipeStart | null = null;

    const cancel = () => { start = null; };
    const onStart = (event: TouchEvent) => {
      cancel();
      if (desktop.matches || event.touches.length !== 1) return;
      const touch = event.touches[0];
      if (touch.clientX < 0 || touch.clientX > EDGE_WIDTH) return;
      // Preserve text editing, links, controls and gestures inside other dialogs.
      if (event.target instanceof Element && event.target.closest(
        "button, a, input, textarea, select, [contenteditable]:not([contenteditable='false']), [role='dialog'], [role='slider']",
      )) return;
      start = { id: touch.identifier, x: touch.clientX, y: touch.clientY, horizontal: false };
    };

    const onMove = (event: TouchEvent) => {
      if (!start) return;
      if (desktop.matches || event.touches.length !== 1) return cancel();
      const touch = Array.from(event.touches).find((item) => item.identifier === start?.id);
      if (!touch) return cancel();
      const dx = touch.clientX - start.x;
      const dy = Math.abs(touch.clientY - start.y);
      if (!start.horizontal) {
        // Once vertical scrolling wins, don't reinterpret it as a sidebar swipe.
        if (dx < -DIRECTION_THRESHOLD || (dy > DIRECTION_THRESHOLD && dy >= Math.abs(dx))) return cancel();
        if (dx < DIRECTION_THRESHOLD || dx < dy * HORIZONTAL_RATIO) return;
        if (!event.cancelable) return cancel();
        start.horizontal = true;
      }
      if (event.cancelable) event.preventDefault();
    };

    const onEnd = (event: TouchEvent) => {
      const gesture = start;
      cancel();
      if (!gesture?.horizontal || desktop.matches || event.touches.length !== 0) return;
      const touch = Array.from(event.changedTouches).find((item) => item.identifier === gesture.id);
      if (!touch) return;
      if (event.cancelable) event.preventDefault();
      const dx = touch.clientX - gesture.x;
      const dy = Math.abs(touch.clientY - gesture.y);
      if (dx >= OPEN_DISTANCE && dx > dy * HORIZONTAL_RATIO) onOpen();
    };

    // Observe the existing content instead of placing an invisible layer over it.
    target.addEventListener("touchstart", onStart, { passive: true });
    target.addEventListener("touchmove", onMove, { passive: false });
    target.addEventListener("touchend", onEnd, { passive: false });
    target.addEventListener("touchcancel", cancel);
    desktop.addEventListener("change", cancel);
    return () => {
      target.removeEventListener("touchstart", onStart);
      target.removeEventListener("touchmove", onMove);
      target.removeEventListener("touchend", onEnd);
      target.removeEventListener("touchcancel", cancel);
      desktop.removeEventListener("change", cancel);
    };
  }, [targetRef, enabled, onOpen, desktopQuery, pathname]);
}
