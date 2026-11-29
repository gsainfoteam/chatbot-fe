import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface SegmentedControlOption<T extends string = string> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
}

export type SegmentedControlSize = "sm" | "md";

export interface SegmentedControlProps<T extends string = string> {
  value: T;
  onValueChange: (value: T) => void;
  options: ReadonlyArray<SegmentedControlOption<T>>;
  ariaLabel: string;
  size?: SegmentedControlSize;
  fullWidth?: boolean;
  disabled?: boolean;
  className?: string;
}

const containerSizeClasses: Record<SegmentedControlSize, string> = {
  sm: "h-8 p-0.5",
  md: "h-10 p-1",
};

const itemSizeClasses: Record<SegmentedControlSize, string> = {
  sm: "px-2.5 text-xs",
  md: "px-3 text-xs",
};

/**
 * 여러 옵션 중 하나를 빠르게 전환하는 세그먼트 버튼 그룹.
 * 기본 높이(`md`, h-10)는 Select/Input과 동일합니다.
 */
export default function SegmentedControl<T extends string = string>({
  value,
  onValueChange,
  options,
  ariaLabel,
  size = "md",
  fullWidth = false,
  disabled = false,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "items-center rounded-chat-md border border-chat-border bg-chat-surface",
        fullWidth ? "flex w-full" : "inline-flex",
        containerSizeClasses[size],
        className,
      )}
    >
      {options.map((option) => {
        const active = value === option.value;
        const itemDisabled = disabled || option.disabled;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            disabled={itemDisabled}
            onClick={() => onValueChange(option.value)}
            className={cn(
              "inline-flex h-full items-center justify-center rounded-[6px] whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-chat-brand/20 disabled:cursor-not-allowed disabled:opacity-50",
              fullWidth && "flex-1",
              !itemDisabled && "cursor-pointer",
              itemSizeClasses[size],
              active
                ? "bg-chat-brand-50 font-semibold text-chat-brand-strong"
                : "font-medium text-chat-muted hover:text-chat-ink",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
