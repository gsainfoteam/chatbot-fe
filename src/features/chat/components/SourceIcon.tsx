import { useState } from "react";
import { sourceFavicon } from "../sourceUtils";

/** A fixed-size favicon with a local icon fallback keeps badges and reference cards aligned. */
export default function SourceIcon({ url, icon }: { url: string; icon: string }) {
  const favicon = icon === "globe" ? sourceFavicon(url) : null;
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const useFavicon = favicon !== null && failedUrl !== favicon;

  return (
    <img
      src={useFavicon ? favicon : `/chat-icons/${icon}.svg`}
      alt=""
      className="size-3.5 shrink-0 object-contain"
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={useFavicon ? () => setFailedUrl(favicon) : undefined}
    />
  );
}
