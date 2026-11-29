import { useEffect, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Dialog } from "@base-ui/react/dialog";
import { cn } from "@/lib/utils";
import Header from "@/components/Header";
import ConsoleSidebar from "./ConsoleSidebar";
import {
  hideWidgetLauncher,
  showWidgetLauncher,
} from "@/features/chat/widgetLauncher";

const DRAWER_MOTION =
  "duration-300 ease-out motion-reduce:transition-none motion-reduce:animate-none";

export default function ConsoleLayout() {
  const { pathname } = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [previousPath, setPreviousPath] = useState(pathname);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  if (previousPath !== pathname) {
    setPreviousPath(pathname);
    setDrawerOpen(false);
  }

  useEffect(() => {
    hideWidgetLauncher();
    const media = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = () => {
      if (media.matches) setDrawerOpen(false);
    };
    media.addEventListener("change", closeOnDesktop);
    return () => {
      showWidgetLauncher();
      media.removeEventListener("change", closeOnDesktop);
    };
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="min-h-dvh bg-chat-surface font-chat text-chat-ink antialiased">
      <a
        href="#console-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-chat-md focus:bg-chat-surface focus:p-3"
      >
        본문으로 건너뛰기
      </a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] border-r border-chat-border/80 lg:block">
        <ConsoleSidebar />
      </aside>
      <Dialog.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop
            className={cn(
              "fixed inset-0 z-50 bg-black/30 duration-200 lg:hidden",
              "data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 data-closed:fill-mode-forwards motion-reduce:animate-none",
            )}
          />
          <Dialog.Popup
            aria-label="관리자 콘솔 메뉴"
            finalFocus={menuButtonRef}
            className={cn(
              "fixed inset-y-0 left-0 z-50 w-[min(288px,85vw)] font-chat shadow-xl outline-none lg:hidden",
              "data-open:animate-in data-open:slide-in-from-left data-closed:animate-out data-closed:slide-out-to-left data-closed:fill-mode-forwards",
              DRAWER_MOTION,
            )}
          >
            <ConsoleSidebar onClose={() => setDrawerOpen(false)} />
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
      <div className="min-w-0 lg:pl-[248px]">
        <Header
          menuButtonRef={menuButtonRef}
          onOpenMenu={() => setDrawerOpen(true)}
          menuOpen={drawerOpen}
        />
        <div
          id="console-content"
          tabIndex={-1}
          className="min-w-0 outline-none"
        >
          <Outlet />
        </div>
      </div>
    </div>
  );
}
