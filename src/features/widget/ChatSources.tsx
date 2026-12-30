import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Globe2 } from "lucide-react";
import { Streamdown } from "streamdown";
import { code } from "@streamdown/code";
import SourceLink from "../chat/components/SourceLink";
import { isWidgetResourcePath } from "@/api/widgetResourcePath";
import LinkPreview from "@/components/LinkPreview";
import type { ChatMessage } from "./types";
import {
  citationSourceFor,
  rehypeCompactCitations,
  externalLinkInfo,
  type CitationSource,
} from "./sourcePresentation";

const CitationContext = createContext<CitationSource[]>([]);

function SourceMark({
  link,
}: {
  link: NonNullable<ReturnType<typeof externalLinkInfo>>;
}) {
  const [failedUrl, setFailedUrl] = useState<string>();
  return link.isZiggleNotice ? (
    <img
      src="/ziggle-symbol.svg"
      alt=""
      aria-hidden="true"
      className="size-3.5 shrink-0"
    />
  ) : failedUrl === link.faviconUrl ? (
    <Globe2 aria-hidden="true" className="size-3 shrink-0" />
  ) : (
    <img
      src={link.faviconUrl}
      alt=""
      aria-hidden="true"
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailedUrl(link.faviconUrl)}
      className="size-3.5 shrink-0 object-contain"
    />
  );
}

function CitationLink({
  href,
  children,
  node,
}: {
  href?: string;
  children?: ReactNode;
  node?: { properties?: Record<string, unknown> };
}) {
  const sources = useContext(CitationContext);
  if (href && isWidgetResourcePath(href)) {
    return <SourceLink href={href} preview={false} className="underline">{children}</SourceLink>;
  }
  const link = externalLinkInfo(href);
  if (!link) return <span>{children}</span>;
  const source = citationSourceFor(href, sources);
  if (node?.properties?.dataCitationHidden) return null;
  // Old messages and early content chunks can still use the supplied Ziggle URL.
  // Other links only become citations when the backend includes that exact source.
  if (
    (!source && !link.isZiggleNotice) ||
    node?.properties?.dataCitationQuiet
  ) {
    return (
      <LinkPreview href={href} title={source?.title || children}>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="wrap-anywhere text-inherit decoration-current/20 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {children}
        </a>
      </LinkPreview>
    );
  }
  const label = link.isZiggleNotice ? "Ziggle" : link.hostname;
  const title = link.isZiggleNotice
    ? source?.title || children
    : children || source?.title;
  return (
    <LinkPreview href={href} title={title}>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        data-citation="true"
        aria-label={`${typeof title === "string" ? title : label} — ${label} 출처, 새 탭에서 열기`}
        className="mx-0.5 inline-flex max-w-[min(100%,180px)] items-center gap-1 rounded-full px-1.5 py-0.5 align-middle text-[11px] leading-4 font-medium no-underline transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary,#df3326)]"
        style={{
          color: "var(--color-text-secondary, #64748b)",
          background:
            "color-mix(in srgb, var(--color-text-secondary, #64748b) 10%, var(--color-assistant-message-bg, #fff))",
        }}
      >
        <SourceMark link={link} />
        <span className="truncate">{label}</span>
      </a>
    </LinkPreview>
  );
}

const markdownComponents = { a: CitationLink };
// A single tree gives citation placement a deterministic, answer-wide scope,
// including when earlier paragraphs are cached or the stream is rerendered.
const answerBlocks = (text: string) => [text];

export function AnswerContent({ message }: { message: ChatMessage }) {
  const sources = useMemo(
    () => [...(message.externalSources ?? []), ...(message.webSources ?? [])],
    [message.externalSources, message.webSources],
  );
  const citationPlugins = useMemo(
    () => [
      [rehypeCompactCitations, sources] as [
        typeof rehypeCompactCitations,
        CitationSource[],
      ],
    ],
    [sources],
  );
  // Streamdown memoizes parsed blocks without comparing plugin closures. Reparse
  // unchanged text when late source metadata changes citation classification.
  const citationKey = JSON.stringify(
    sources.map(({ url, title }) => [url, title]),
  );
  return (
    <CitationContext.Provider value={sources}>
      <Streamdown
        key={citationKey}
        plugins={{ code }}
        skipHtml
        rehypePlugins={citationPlugins}
        parseMarkdownIntoBlocksFn={answerBlocks}
        components={markdownComponents}
        isAnimating={message.status === "streaming"}
        className="text-[var(--color-text,#1e293b)] [&_[data-streamdown=inline-code]]:bg-[color-mix(in_srgb,var(--color-text,#1e293b)_12%,transparent)]"
      >
        {message.text}
      </Streamdown>
    </CitationContext.Provider>
  );
}

export function ExternalSourceList({ sources }: { sources: CitationSource[] }) {
  return (
    <ul className="m-0 flex min-w-0 list-none flex-wrap gap-1.5 p-0">
      {sources.map((source) => {
        const link = externalLinkInfo(source.url);
        if (!link) return null;
        const label = source.title.replace(/^www\./, "");
        return (
          <li key={source.url} className="min-w-0 max-w-full">
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${source.title} — ${link.hostname}, 새 탭에서 열기`}
              className="flex min-w-0 items-center gap-1.5 rounded-md border border-[var(--color-border,#e2e8f0)] bg-[var(--color-background,#fff)] px-2 py-1 text-[11px] leading-4 text-[var(--color-text-secondary,#64748b)] transition-colors hover:bg-[color-mix(in_srgb,var(--color-text-secondary,#64748b)_8%,var(--color-background,#fff))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary,#df3326)]"
            >
              <SourceMark link={link} />
              <span className="truncate">{label}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
