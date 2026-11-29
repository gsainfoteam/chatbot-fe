/** 위젯 source, 관리자 sourceProvider 공통. ziggle만 지글이고 나머지 출처는 기타다. */
export function suggestedSourceLabel(source: string | null | undefined): string {
  return source === "ziggle" ? "지글" : "기타";
}

export function isZiggleSuggestedSource(source: string | null | undefined): boolean {
  return source === "ziggle";
}
