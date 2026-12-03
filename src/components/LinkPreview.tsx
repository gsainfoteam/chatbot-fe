import { useId, useState, type ReactElement, type ReactNode } from "react";
import { ArrowUpRight, Globe2 } from "lucide-react";
import { Popover } from "@base-ui/react/popover";
import { linkPreviewInfo } from "@/lib/linkPreview";

function PreviewCard({ info, title }: { info: NonNullable<ReturnType<typeof linkPreviewInfo>>; title?: ReactNode }) {
  const [failedIcon, setFailedIcon] = useState<string>();
  return (
    <span className="flex w-full min-w-0 flex-col gap-2.5 text-left">
      <span className="flex min-w-0 items-center gap-2 text-xs text-[var(--color-text-secondary,#64748b)]">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-[var(--color-border,#e2e8f0)] bg-[var(--color-background,#fff)]">
          {failedIcon === info.faviconUrl ? <Globe2 className="size-3.5" aria-hidden="true" /> : (
            <img src={info.faviconUrl} alt="" referrerPolicy="no-referrer" className="size-3.5 object-contain" onError={() => setFailedIcon(info.faviconUrl)} />
          )}
        </span>
        <span className="min-w-0 truncate">{info.hostname}</span>
        <ArrowUpRight className="ml-auto size-3.5 shrink-0" aria-hidden="true" />
      </span>
      <span className="line-clamp-3 text-sm leading-5 font-medium wrap-anywhere">{title || info.hostname}</span>
      <span className="line-clamp-2 text-[11px] leading-4 wrap-anywhere text-[var(--color-text-secondary,#64748b)]">{info.displayUrl}</span>
    </span>
  );
}

/** Preview known source metadata on hover/focus without changing link or touch navigation. */
export default function LinkPreview({ href, title, children }: { href?: string; title?: ReactNode; children: ReactElement }) {
  const triggerId = useId();
  const [open, setOpen] = useState(false);
  const info = linkPreviewInfo(href);
  if (!info) return children;
  return (
    <Popover.Root open={open} onOpenChange={setOpen} triggerId={triggerId}>
      <Popover.Trigger id={triggerId} nativeButton={false} role="link" openOnHover delay={250} closeDelay={150}
        render={children} onFocus={() => setOpen(true)} />
      <Popover.Portal>
        <Popover.Positioner side="top" align="start" sideOffset={8} className="isolate z-[80]">
          <Popover.Popup aria-label="링크 미리보기" initialFocus={false} finalFocus={false}>
            <a href={href} target="_blank" rel="noopener noreferrer"
              className="link-preview-card block border no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary,#df3326)]">
              <PreviewCard info={info} title={title} />
              <span className="sr-only"> (새 탭에서 열림)</span>
            </a>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
