// 이 파일은 scripts/extract-launcher-icons.mjs 가 public/loader.js 에서 생성합니다. 직접 수정하지 마세요.
// 갱신: npm run icons:extract

export const DEFAULT_LAUNCHER_ICON = "logo-right";

export const LAUNCHER_ICON_ALIASES: Record<string, string> = {
  "logo": "logo-right",
  "g": "logo-right"
};

export const LAUNCHER_ICONS: { key: string; html: string }[] = [
  {
    "key": "logo-right",
    "html": "<div style=\"position:absolute;left:0;top:0;width:100px;height:100px;overflow:hidden;border-radius:36.455px;background:linear-gradient(180deg,#ff7a67,#ff3516);transform:scale(var(--launcher-icon-scale,.56));transform-origin:top left\"><img src=\"/launcher-icons/logo-right.svg\" alt=\"\" aria-hidden=\"true\" draggable=\"false\" style=\"position:absolute;display:block;max-width:none;left:0px;top:0px\"></div>"
  },
  {
    "key": "logo-right-white",
    "html": "<div style=\"position:absolute;left:0;top:0;width:100px;height:100px;overflow:hidden;border-radius:36.455px;background:#fff;transform:scale(var(--launcher-icon-scale,.56));transform-origin:top left\"><img src=\"/launcher-icons/logo-right-white.svg\" alt=\"\" aria-hidden=\"true\" draggable=\"false\" style=\"position:absolute;display:block;max-width:none;left:18.599609375px;top:20.474609375px\"></div>"
  },
  {
    "key": "logo-left",
    "html": "<div style=\"position:absolute;left:0;top:0;width:100px;height:100px;overflow:hidden;border-radius:36.455px;background:linear-gradient(180deg,#ff7a67,#ff3516);transform:scale(var(--launcher-icon-scale,.56));transform-origin:top left\"><img src=\"/launcher-icons/logo-left.svg\" alt=\"\" aria-hidden=\"true\" draggable=\"false\" style=\"position:absolute;display:block;max-width:none;left:0px;top:0px\"></div>"
  },
  {
    "key": "logo-left-white",
    "html": "<div style=\"position:absolute;left:0;top:0;width:100px;height:100px;overflow:hidden;border-radius:36.455px;background:#fff;transform:scale(var(--launcher-icon-scale,.56));transform-origin:top left\"><img src=\"/launcher-icons/logo-left-white.svg\" alt=\"\" aria-hidden=\"true\" draggable=\"false\" style=\"position:absolute;display:block;max-width:none;left:0px;top:0px\"></div>"
  },
  {
    "key": "graduation",
    "html": "<div style=\"position:absolute;left:0;top:0;width:100px;height:100px;overflow:hidden;border-radius:36.455px;background:linear-gradient(180deg,#ff7a67,#ff3516);transform:scale(var(--launcher-icon-scale,.56));transform-origin:top left\"><img src=\"/launcher-icons/graduation.svg\" alt=\"\" aria-hidden=\"true\" draggable=\"false\" style=\"position:absolute;display:block;max-width:none;left:21px;top:28px\"></div>"
  },
  {
    "key": "graduation-white",
    "html": "<div style=\"position:absolute;left:0;top:0;width:100px;height:100px;overflow:hidden;border-radius:36.455px;background:#fff;transform:scale(var(--launcher-icon-scale,.56));transform-origin:top left\"><img src=\"/launcher-icons/graduation-white.svg\" alt=\"\" aria-hidden=\"true\" draggable=\"false\" style=\"position:absolute;display:block;max-width:none;left:21px;top:28px\"></div>"
  },
  {
    "key": "chat",
    "html": "<div style=\"position:absolute;left:0;top:0;width:100px;height:100px;overflow:hidden;border-radius:36.455px;background:linear-gradient(180deg,#ff7a67,#ff3516);transform:scale(var(--launcher-icon-scale,.56));transform-origin:top left\"><img src=\"/launcher-icons/chat.svg\" alt=\"\" aria-hidden=\"true\" draggable=\"false\" style=\"position:absolute;display:block;max-width:none;left:0px;top:0px\"></div>"
  },
  {
    "key": "chat-white",
    "html": "<div style=\"position:absolute;left:0;top:0;width:100px;height:100px;overflow:hidden;border-radius:36.455px;background:#fff;transform:scale(var(--launcher-icon-scale,.56));transform-origin:top left\"><img src=\"/launcher-icons/chat-white.svg\" alt=\"\" aria-hidden=\"true\" draggable=\"false\" style=\"position:absolute;display:block;max-width:none;left:0px;top:0px\"></div>"
  },
  {
    "key": "question",
    "html": "<div style=\"position:absolute;left:0;top:0;width:100px;height:100px;overflow:hidden;border-radius:36.455px;background:linear-gradient(180deg,#ff7a67,#ff3516);transform:scale(var(--launcher-icon-scale,.56));transform-origin:top left\"><img src=\"/launcher-icons/question.svg\" alt=\"\" aria-hidden=\"true\" draggable=\"false\" style=\"position:absolute;display:block;max-width:none;left:0px;top:0px\"></div>"
  },
  {
    "key": "question-white",
    "html": "<div style=\"position:absolute;left:0;top:0;width:100px;height:100px;overflow:hidden;border-radius:36.455px;background:#fff;transform:scale(var(--launcher-icon-scale,.56));transform-origin:top left\"><img src=\"/launcher-icons/question-white.svg\" alt=\"\" aria-hidden=\"true\" draggable=\"false\" style=\"position:absolute;display:block;max-width:none;left:0px;top:0px\"></div>"
  }
];
