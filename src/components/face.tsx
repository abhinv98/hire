"use client";

import { useEffect, useRef } from "react";

/**
 * The hand-drawn face. Twenty frames sit on one sheet (public/img/face.webp): four rows, one for each corner
 * the head can turn to, and five columns for how far it has turned. The face looks towards the pointer,
 * turns to wherever you click or tap, follows the page as it scrolls, watches the box you type in, and blinks.
 * It moves a frame at a time, the way it was drawn. With reduced motion it stays still, facing forward.
 */

const TOP_LEFT = 0;
const BOTTOM_LEFT = 2;
const FRAME_MS = 45;

type Props = {
  className?: string;
  /** Fields (a selector) the face looks at while someone types in them. */
  watch?: string;
  /** Something (a selector) to turn to right now, such as the console while a call rings. */
  lookAt?: string | null;
  /** Something (a selector) to glance at when the page opens, so the face is seen moving even without a mouse. */
  hello?: string;
  /** Directed: hold this frame, [corner 0 to 3, how far 0 to 4], and ignore the pointer. Used when the story poses the face. */
  pose?: readonly [number, number] | null;
  /** Whether the head follows the page as it scrolls. Off inside the story, where scrolling turns the pages. */
  scrolls?: boolean;
  style?: React.CSSProperties;
};

export function Face({ className = "", watch, lookAt, hello, pose = null, scrolls = true, style }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const glanceAt = useRef<(selector: string, ms: number) => void>(() => {});
  const posed = useRef(pose);
  const wakeUp = useRef<() => void>(() => {});

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let row = TOP_LEFT, step = 0; // the frame on screen
    let aimRow = TOP_LEFT, aimStep = 0; // where the pointer asks it to look
    let glanceRow = TOP_LEFT, glanceUntil = 0; // a short look that overrides the pointer
    let pointer: { x: number; y: number } | null = null;
    let ticking = 0, blinkTimer = 0, helloTimer = 0, visible = false, lastScroll = window.scrollY;

    // Facing forward is one drawing whichever corner comes next, so the head does not wobble between rows.
    const draw = (r: number, c: number) => {
      el.style.setProperty("--r", String(c === 0 ? 0 : r));
      el.style.setProperty("--c", String(c));
    };
    const eyes = () => {
      const box = el.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height * 0.36 };
    };
    const cornerOf = (x: number, y: number) => {
      const e = eyes();
      return (y < e.y ? 0 : 2) + (x < e.x ? 0 : 1);
    };

    const tick = () => {
      const directed = posed.current;
      const glancing = !directed && performance.now() < glanceUntil;
      const wantRow = directed ? directed[0] : glancing ? glanceRow : aimRow;
      const wantStep = directed ? directed[1] : glancing ? 4 : aimStep;
      // To change corner the head first comes back to the front, then turns the other way.
      if (row !== wantRow && step > 0) step -= 1;
      else {
        row = wantRow;
        step += Math.sign(wantStep - step);
      }
      draw(row, step);
      if (!glancing && row === wantRow && step === wantStep) {
        window.clearInterval(ticking);
        ticking = 0;
      }
    };
    const wake = () => {
      if (!ticking && visible) ticking = window.setInterval(tick, FRAME_MS);
    };
    wakeUp.current = wake;

    // The drawings only turn to the corners, so the head turns as far as the pointer is into a corner:
    // straight above, below or beside the face it looks forward, and crossing over passes through the front.
    const aim = () => {
      if (!pointer) {
        aimStep = 0;
        return;
      }
      const e = eyes();
      const nx = Math.min(1, Math.abs(pointer.x - e.x) / (window.innerWidth * 0.3));
      const ny = Math.min(1, Math.abs(pointer.y - e.y) / (window.innerHeight * 0.3));
      const amount = Math.sqrt(nx * ny);
      const corner = cornerOf(pointer.x, pointer.y);
      if (corner < BOTTOM_LEFT) {
        aimRow = corner;
        aimStep = amount < 0.16 ? 0 : Math.round(amount * 4);
        return;
      }
      // Looking down passes through closed eyes, so it is all or nothing, with some give so it does not flutter.
      const held = aimRow === corner && aimStep === 4;
      if (amount > (held ? 0.3 : 0.46)) {
        aimRow = corner;
        aimStep = 4;
      } else aimStep = 0;
    };

    const blink = () => {
      if (ticking || step !== 0 || !visible) return;
      draw(BOTTOM_LEFT, 1);
      window.setTimeout(() => {
        if (!ticking && step === 0) draw(TOP_LEFT, 0);
      }, 120);
    };
    // Blinks fall on a shared clock, so two copies of the face drawn in the same place blink together.
    const blinkLater = () => {
      const slot = 3400;
      const next = Math.floor(Date.now() / slot) + 1;
      blinkTimer = window.setTimeout(() => {
        blink();
        blinkLater();
      }, next * slot + ((next * 7919) % 1400) - Date.now());
    };

    const glance = (x: number, y: number, ms: number) => {
      if (!visible) return;
      const box = el.getBoundingClientRect();
      if (x > box.left && x < box.right && y > box.top && y < box.bottom) {
        blink();
        return;
      }
      glanceRow = cornerOf(x, y);
      glanceUntil = performance.now() + ms;
      wake();
    };
    const glanceAtElement = (target: Element, ms: number) => {
      const box = target.getBoundingClientRect();
      glance(box.left + box.width / 2, box.top + box.height / 2, ms);
    };
    glanceAt.current = (selector, ms) => {
      const target = document.querySelector(selector);
      if (target) glanceAtElement(target, ms);
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      pointer = { x: event.clientX, y: event.clientY };
      if (!visible) return;
      aim();
      wake();
    };
    const onLeave = () => {
      pointer = null;
      aim();
      wake();
    };
    const onDown = (event: PointerEvent) => glance(event.clientX, event.clientY, event.pointerType === "touch" ? 1300 : 900);
    const onScroll = () => {
      const y = window.scrollY;
      const moved = y - lastScroll;
      lastScroll = y;
      if (!scrolls || !visible || Math.abs(moved) < 2) return;
      // Scrolling down, the head follows the page down; scrolling up, it looks back up. It turns towards the middle of the screen.
      glanceRow = (moved > 0 ? 2 : 0) + (eyes().x < window.innerWidth / 2 ? 1 : 0);
      glanceUntil = performance.now() + 420;
      aim();
      wake();
    };
    const onType = (event: Event) => {
      const target = event.target as Element | null;
      if (watch && target?.matches?.(watch)) glanceAtElement(target, 1500);
    };

    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) {
        aim();
        wake();
      } else if (ticking) {
        window.clearInterval(ticking);
        ticking = 0;
      }
    });
    seen.observe(el);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    document.addEventListener("input", onType);
    document.addEventListener("focusin", onType);
    blinkLater();
    if (hello) helloTimer = window.setTimeout(() => glanceAt.current(hello, 1100), 900);

    return () => {
      seen.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("scroll", onScroll);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("input", onType);
      document.removeEventListener("focusin", onType);
      window.clearInterval(ticking);
      window.clearTimeout(blinkTimer);
      window.clearTimeout(helloTimer);
      glanceAt.current = () => {};
      wakeUp.current = () => {};
    };
  }, [watch, hello, scrolls]);

  const row = pose ? pose[0] : -1;
  const step = pose ? pose[1] : -1;
  useEffect(() => {
    posed.current = row < 0 ? null : [row, step];
    if (ref.current && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      ref.current.style.setProperty("--r", String(row < 0 || step === 0 ? 0 : row));
      ref.current.style.setProperty("--c", String(Math.max(0, step)));
    }
    wakeUp.current();
  }, [row, step]);

  useEffect(() => {
    if (lookAt) glanceAt.current(lookAt, 1800);
  }, [lookAt]);

  return <span ref={ref} className={`face ${className}`.trim()} style={style} aria-hidden="true" />;
}
