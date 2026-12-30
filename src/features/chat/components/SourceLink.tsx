import { useContext, useRef, useState, type ComponentProps, type MouseEvent } from "react";
import { WidgetSessionContext } from "../widgetKey";
import { fetchWidgetResource } from "@/api/widgetGenerations";
import { GenerationHttpError } from "@/api/generationProtocol";
import { isWidgetResourcePath } from "../sourceUtils";
import LinkPreview from "@/components/LinkPreview";

/** Resource URLs use the current widget session; external links remain ordinary anchors. */
export default function SourceLink({ previewTitle, preview = true, onResourceError, href, children, ...props }: ComponentProps<"a"> & {
  previewTitle?: string;
  preview?: boolean;
  /** Reference lists own one error area; standalone links retain their local feedback. */
  onResourceError?: (message: string) => void;
}) {
  const { getWidgetKey, getPageUrl } = useContext(WidgetSessionContext);
  const [error, setError] = useState("");
  const latestAttempt = useRef(0);
  const reportError = onResourceError ?? setError;
  async function openResource(event: MouseEvent<HTMLAnchorElement>) {
    if (!href || !isWidgetResourcePath(href)) return;
    event.preventDefault();
    const attempt = ++latestAttempt.current;
    const popup = window.open("about:blank", "_blank");
    if (popup) popup.opener = null;
    reportError("");
    try {
      if (!popup) throw new Error("팝업을 허용한 뒤 자료를 다시 열어 주세요.");
      const blob = await fetchWidgetResource(href, getWidgetKey(), getPageUrl());
      // Never execute an unexpected HTML/SVG response in the app's origin.
      if (!/^(application\/pdf|text\/plain|image\/(png|jpeg|webp))$/i.test(blob.type.split(";")[0].trim())) {
        throw new Error("이 자료의 파일 형식을 열 수 없어요.");
      }
      const url = URL.createObjectURL(blob);
      try {
        popup.location.replace(url);
      } catch (error) {
        URL.revokeObjectURL(url);
        throw error;
      }
      const cleanup = window.setInterval(() => {
        if (popup.closed) { URL.revokeObjectURL(url); clearInterval(cleanup); }
      }, 1000);
    } catch (reason) {
      popup?.close();
      if (attempt === latestAttempt.current) {
        reportError(reason instanceof GenerationHttpError && reason.status === 401
          ? "자료를 조회할 수 있는 세션이 만료되었어요."
          : reason instanceof GenerationHttpError && reason.status === 404
          ? "자료를 찾을 수 없어요."
          : reason instanceof Error ? reason.message : "자료를 불러오지 못했어요.");
      }
    }
  }
  const link = <a {...props} href={href} target="_blank" rel="noopener noreferrer" onClick={openResource}
    onAuxClick={(event) => { if (event.button === 1) void openResource(event); }}>{children}</a>;
  return <>
    {preview ? <LinkPreview href={href} title={previewTitle || (typeof children === "string" ? children : undefined)}>
      {link}
    </LinkPreview> : link}
    {!onResourceError && error && <span role="alert" className="mt-2 block text-xs leading-5 break-words text-chat-sidebar-muted">{error}</span>}
  </>;
}
