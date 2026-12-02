/** Only absolute HTTP(S) URLs have previews; authenticated resources keep their own click flow. */
export function linkPreviewInfo(href?: string) {
  if (!href) return null;
  try {
    const url = new URL(href);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
    return {
      hostname: url.hostname.replace(/^www\./, ''),
      displayUrl: `${url.host}${url.pathname}${url.search}${url.hash}`,
      faviconUrl: new URL('/favicon.ico', url.origin).href,
    };
  } catch {
    return null;
  }
}
