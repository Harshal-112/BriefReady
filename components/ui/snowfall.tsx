"use client";

import { useEffect, useRef } from "react";

type Flake = {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  drift: number;
  alpha: number;
  phase: number;
};

type SnowfallProps = {
  /** Number of flakes. Keep moderate for performance. */
  count?: number;
  className?: string;
};

/**
 * Full-viewport "snow" particle layer (Antigravity-style drifting specks).
 * Fixed to the viewport and pointer-events disabled so it never affects layout
 * or blocks scrolling.
 */
export function Snowfall({ count = 120, className = "" }: SnowfallProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const total = Math.max(24, Math.round(count * (coarse ? 0.6 : 1) * (reduce ? 0.25 : 1)));

    let w = 0;
    let h = 0;
    let raf = 0;
    let last = 0;
    const flakes: Flake[] = [];

    const rand = (a: number, b: number) => a + Math.random() * (b - a);
    const makeFlake = (spawnTop = false): Flake => ({
      x: rand(0, w),
      y: spawnTop ? rand(-40, -4) : rand(0, h),
      r: rand(0.6, 2.6),
      vy: rand(18, 52),
      vx: rand(-10, 10),
      drift: rand(10, 28),
      alpha: rand(0.18, 0.72),
      phase: rand(0, Math.PI * 2),
    });

    // Size to the viewport (never the document), so scrolling cannot resize the canvas.
    const resize = () => {
      w = Math.max(1, Math.floor(window.innerWidth));
      h = Math.max(1, Math.floor(window.innerHeight));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const reset = () => {
      flakes.length = 0;
      for (let i = 0; i < total; i++) flakes.push(makeFlake(false));
    };

    const render = (dt: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.phase += dt * (0.35 + f.r * 0.08);
        f.y += f.vy * dt;
        f.x += (f.vx + Math.sin(f.phase) * f.drift) * dt;

        if (f.y > h + 8) {
          f.y = rand(-20, -4);
          f.x = rand(0, w);
        }
        if (f.x < -12) f.x = w + 12;
        if (f.x > w + 12) f.x = -12;

        const glow = f.r > 1.8;
        ctx.beginPath();
        ctx.fillStyle = `rgba(255,255,255,${f.alpha.toFixed(3)})`;
        ctx.shadowColor = "rgba(255,255,255,0.55)";
        ctx.shadowBlur = glow ? 8 : 2;
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    };

    const draw = (now: number) => {
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      render(dt);
      raf = window.requestAnimationFrame(draw);
    };

    resize();
    reset();
    if (reduce) {
      render(0);
      window.addEventListener("resize", resize);
      return () => window.removeEventListener("resize", resize);
    }

    raf = window.requestAnimationFrame(draw);
    window.addEventListener("resize", resize);
    const vv = window.visualViewport;
    vv?.addEventListener("resize", resize);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      vv?.removeEventListener("resize", resize);
    };
  }, [count]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-[6] ${className}`}
    />
  );
}
