import { forwardRef, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Native input semantics with the shared application field tokens. */
const Input = forwardRef<HTMLInputElement, ComponentProps<"input">>(
  function Input({ className, ...props }, ref) {
    return (
      <input
        ref={ref}
        {...props}
        className={cn(
          "min-h-10 w-full min-w-0 rounded-chat-md border border-chat-border bg-chat-surface px-3 py-2 text-sm text-chat-ink outline-none transition-colors placeholder:text-chat-subtle focus-visible:border-chat-brand focus-visible:ring-2 focus-visible:ring-chat-brand/20 disabled:cursor-not-allowed disabled:bg-chat-sidebar disabled:text-chat-subtle aria-invalid:border-destructive",
          className,
        )}
      />
    );
  },
);
export default Input;
