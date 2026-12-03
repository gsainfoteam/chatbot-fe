import { useEffect, useRef } from "react";

/** 글로우가 커서를 따라가는 정도 (main 브랜치 랜딩 HeroMouseInteraction과 같은 값) */
const LERP = 0.06;
/** 목표 위치와 이만큼(%) 가까워지면 프레임 루프를 멈춘다 */
const REST_DISTANCE = 0.05;

/**
 * 마우스 커서를 부드럽게 따라다니는 배경 글로우 (main 브랜치 랜딩 히어로의 효과를 홈 배경으로 옮김).
 * 부모는 `relative isolate`여야 한다. 글로우는 -z-10이라 부모 배경 위, 내용 아래에 그려진다.
 * - 마우스가 움직일 때만 프레임 루프를 돌고, 따라잡으면 멈춘다
 * - 동작 줄이기 설정이거나 마우스가 없는 기기에서는 가운데에 고정된다
 */
export default function CursorGlow() {
  const containerRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const glow = glowRef.current;
    if (!container || !glow) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const target = { x: 50, y: 50 };
    const current = { x: 50, y: 50 };
    let rafId = 0;

    const apply = () => {
      glow.style.left = `${current.x}%`;
      glow.style.top = `${current.y}%`;
    };

    const tick = () => {
      current.x += (target.x - current.x) * LERP;
      current.y += (target.y - current.y) * LERP;
      apply();
      const settled =
        Math.abs(target.x - current.x) < REST_DISTANCE &&
        Math.abs(target.y - current.y) < REST_DISTANCE;
      rafId = settled ? 0 : requestAnimationFrame(tick);
    };

    const handleMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || reducedMotion.matches) return;
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      target.x = ((e.clientX - rect.left) / rect.width) * 100;
      target.y = ((e.clientY - rect.top) / rect.height) * 100;
      if (!rafId) rafId = requestAnimationFrame(tick);
    };

    const handleMotionChange = () => {
      if (!reducedMotion.matches) return;
      cancelAnimationFrame(rafId);
      rafId = 0;
      target.x = current.x = 50;
      target.y = current.y = 50;
      apply();
    };

    window.addEventListener("pointermove", handleMove, { passive: true });
    reducedMotion.addEventListener("change", handleMotionChange);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      reducedMotion.removeEventListener("change", handleMotionChange);
      cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    >
      <div
        ref={glowRef}
        className="absolute top-1/2 left-1/2 size-[min(80vw,600px)] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-70 blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgb(217 61 42 / 0.25) 0%, rgb(255 152 0 / 0.12) 40%, transparent 65%)",
        }}
      />
    </div>
  );
}
