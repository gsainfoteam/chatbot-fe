import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface ConsoleNavGroupProps {
  label: string;
  icon: LucideIcon;
  active: boolean;
  defaultOpen?: boolean;
  children: ReactNode;
}

export default function ConsoleNavGroup({
  label,
  icon: Icon,
  active,
  defaultOpen = true,
  children,
}: ConsoleNavGroupProps) {
  const id = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const skipAnimation = useRef(true);
  const [open, setOpen] = useState(active || defaultOpen);
  const [previousActive, setPreviousActive] = useState(active);
  if (previousActive !== active) {
    setPreviousActive(active);
    if (active) setOpen(true);
  }

  useLayoutEffect(() => {
    const panel = panelRef.current;
    const inner = panel?.firstElementChild;
    if (!panel || !(inner instanceof HTMLElement)) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (skipAnimation.current || reduceMotion) {
      skipAnimation.current = false;
      panel.style.height = open ? "auto" : "0px";
      panel.style.visibility = open ? "" : "hidden";
      return;
    }

    if (open) {
      panel.style.visibility = "";
      const from = panel.getBoundingClientRect().height;
      const target = inner.getBoundingClientRect().height;
      panel.style.height = `${from}px`;
      panel.getBoundingClientRect();
      panel.style.height = `${target}px`;
      const onEnd = (event: TransitionEvent) => {
        if (event.target !== panel || event.propertyName !== "height") return;
        panel.style.height = "auto";
        panel.removeEventListener("transitionend", onEnd);
      };
      panel.addEventListener("transitionend", onEnd);
      return () => panel.removeEventListener("transitionend", onEnd);
    }

    const current = panel.getBoundingClientRect().height;
    panel.style.height = `${current}px`;
    panel.getBoundingClientRect();
    panel.style.height = "0px";
    if (current === 0) {
      panel.style.visibility = "hidden";
      return;
    }
    const onEnd = (event: TransitionEvent) => {
      if (event.target !== panel || event.propertyName !== "height") return;
      panel.style.visibility = "hidden";
      panel.removeEventListener("transitionend", onEnd);
    };
    panel.addEventListener("transitionend", onEnd);
    return () => panel.removeEventListener("transitionend", onEnd);
  }, [open]);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={id}
        className={cn(
          "flex w-full items-center gap-3 rounded-chat-md px-3 py-2.5 text-sm font-medium transition-colors hover:bg-chat-hover focus-visible:outline-chat-brand",
          active ? "text-chat-ink" : "text-chat-muted",
        )}
      >
        <Icon className="size-[18px]" />
        <span className="flex-1 text-left">{label}</span>
        <ChevronDown
          className={cn(
            "size-3.5 text-chat-subtle transition-transform duration-200 ease-out motion-reduce:transition-none",
            !open && "-rotate-90",
          )}
        />
      </button>
      <div
        id={id}
        ref={panelRef}
        inert={!open}
        aria-hidden={!open}
        className="overflow-hidden transition-[height] duration-200 ease-out motion-reduce:transition-none"
      >
        <div className={cn(!open && "pointer-events-none")}>
          <div className="py-1">
            <div className="ml-5 border-l border-chat-border pl-3">
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
