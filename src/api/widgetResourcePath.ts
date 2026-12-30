export const RESOURCE_PREFIX = "/api/v1/widget/messages/resources/";

export function isWidgetResourcePath(value: string): boolean {
  if (!value.startsWith(RESOURCE_PREFIX) || /[\\\r\n\t]/.test(value)) return false;
  const url = new URL(value, "https://resource.invalid");
  return url.pathname.startsWith(RESOURCE_PREFIX) && url.pathname.length > RESOURCE_PREFIX.length;
}
