import type { CSSProperties } from "react";
import {
  DEFAULT_LAUNCHER_ICON,
  LAUNCHER_ICONS,
  LAUNCHER_ICON_ALIASES,
} from "./launcherIcons.generated";

// 아이콘 키별 설명. 키 목록 자체는 loader.js 에서 생성된 launcherIcons.generated.ts 를 따른다.
const LABELS: Record<string, string> = {
  "logo-right": "G 로고 · 오른쪽 꼬리",
  "logo-right-white": "G 로고 · 오른쪽 꼬리 · 흰색 배경",
  "logo-left": "G 로고 · 왼쪽 꼬리",
  "logo-left-white": "G 로고 · 왼쪽 꼬리 · 흰색 배경",
  graduation: "학사모",
  "graduation-white": "학사모 · 흰색 배경",
  chat: "말풍선",
  "chat-white": "말풍선 · 흰색 배경",
  question: "물음표",
  "question-white": "물음표 · 흰색 배경",
};

const buttonStyle: CSSProperties = {
  position: "relative",
  width: 56,
  height: 56,
  borderRadius: 20.4148,
  // 실제 loader.js 런처와 같은 그림자로 흰색 버튼의 윤곽도 보여준다.
  boxShadow:
    "0 2px 4px rgba(15,23,42,.10), 0 10px 24px -8px rgba(15,23,42,.30)",
};

export default function LauncherIconGallery() {
  const aliasEntries = Object.entries(LAUNCHER_ICON_ALIASES);

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 not-prose">
        {LAUNCHER_ICONS.map(({ key, html }) => {
          const isDefault = key === DEFAULT_LAUNCHER_ICON;
          return (
            <div
              key={key}
              className="flex flex-col items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-4"
            >
              <div className="mb-2 flex h-28 w-full items-center justify-center rounded-lg bg-gray-100">
                <span
                  className="inline-flex shrink-0 overflow-hidden"
                  style={buttonStyle}
                  aria-hidden="true"
                  dangerouslySetInnerHTML={{ __html: html }}
                />
              </div>
              <code className="text-xs font-mono text-gray-900 bg-gray-100 px-2 py-0.5 rounded">
                {key}
              </code>
              <span className="text-xs text-gray-600 text-center">
                {LABELS[key] ?? key}
                {isDefault && (
                  <span className="ml-1 rounded-full bg-[#df3326]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#df3326]">
                    기본
                  </span>
                )}
              </span>
            </div>
          );
        })}
      </div>

      <p className="text-sm text-gray-600 mt-4">
        별칭도 받습니다:{" "}
        {aliasEntries.map(([alias, target], i) => (
          <span key={alias}>
            <code className="bg-gray-100 px-1.5 py-0.5 rounded text-xs">
              {alias}
            </code>
            {" → "}
            <code className="bg-gray-100 px-1.5 py-0.5 rounded text-xs">
              {target}
            </code>
            {i < aliasEntries.length - 1 ? ", " : ""}
          </span>
        ))}
        . 모르는 값은{" "}
        <code className="bg-gray-100 px-1.5 py-0.5 rounded text-xs">
          {DEFAULT_LAUNCHER_ICON}
        </code>
        으로 처리됩니다.
      </p>
    </div>
  );
}
