"use client";

import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "./demo";

/** A row of bars that moves while someone speaks. The bars are drawn by the design system's .pk-wave styles. */
export function Wave({ bars = 12, active, className = "" }: { bars?: number; active: boolean; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const set = (t: number, on: boolean) => {
      for (let i = 0; i < el.children.length; i++) {
        const envelope = Math.abs(Math.sin(t / 240 + i * 0.5)) * Math.abs(Math.sin(t / 900 + i * 0.17));
        const v = on ? 0.16 + 0.84 * envelope * (0.6 + 0.4 * Math.random()) : 0.16;
        (el.children[i] as HTMLElement).style.setProperty("--v", v.toFixed(3));
      }
    };
    if (!active || reduced) { set(700, active); return; }
    let frame = 0;
    let last = 0;
    const loop = (now: number) => {
      if (now - last > 80 && !document.hidden) { set(now, true); last = now; }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [active, reduced]);

  return (
    <div ref={ref} className={`pk-wave ${className}`} aria-hidden="true">
      {Array.from({ length: bars }, (_, i) => <i key={i} />)}
    </div>
  );
}
