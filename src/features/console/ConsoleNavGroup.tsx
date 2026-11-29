import { useId, useState, type ReactNode } from "react";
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
  const [open, setOpen] = useState(active || defaultOpen);
  const [previousActive, setPreviousActive] = useState(active);
  if (previousActive !== active) {
    setPreviousActive(active);
    if (active) setOpen(true);
  }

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
            "size-3.5 text-chat-subtle transition-transform motion-reduce:transition-none",
            !open && "-rotate-90",
          )}
        />
      </button>
      <div
        id={id}
        hidden={!open}
        className="my-1 ml-5 border-l border-chat-border pl-3"
      >
        {children}
      </div>
    </div>
  );
}
