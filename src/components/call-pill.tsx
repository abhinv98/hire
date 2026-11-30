"use client";

import { useEffect, useRef } from "react";
import { useDemo } from "./demo";
import { PhoneIcon } from "./icons";

/** Where each part of the page falls in the example call, in seconds. The page is laid out as one call, top to bottom. */
const MARKS: Array<[string, number]> = [["try", 0], ["product", 4], ["deal", 49], ["record", 72]];
const END = 72;

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/**
 * The "call in progress" pill a phone shows when you leave a call open.
 * It appears once the story is behind you and keeps the call's clock as you scroll:
 * the time only moves while the page moves. Pressing it goes back to the request box.
 */
export function CallPill() {
  const demo = useDemo();
  const pill = useRef<HTMLButtonElement>(null);
  const time = useRef<HTMLSpanElement>(null);
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const el = pill.current;
      if (!el || !time.current || !label.current) return;
      const at = window.scrollY + window.innerHeight * 0.4;
      const tops = MARKS.map(([id, s]) => [(document.getElementById(id)?.getBoundingClientRect().top ?? 0) + window.scrollY, s] as const);
      let seconds = 0;
      for (let i = 0; i < tops.length; i++) {
        const [y, s] = tops[i];
        const next = tops[i + 1];
        if (at < y) break;
        seconds = next && at < next[0] ? s + ((at - y) / Math.max(1, next[0] - y)) * (next[1] - s) : s;
      }
      const done = seconds >= END;
      time.current.textContent = clock(Math.min(seconds, END));
      label.current.textContent = done ? "Deal done" : "into the call";
      el.toggleAttribute("data-done", done);
      el.toggleAttribute("data-on", window.scrollY > Math.max(240, tops[0][0] - 120));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); };
  }, []);

  return (
    <button
      ref={pill}
      type="button"
      className="callpill"
      aria-label="Back to the request box"
      onClick={() => demo.goToDemo(false)}
    >
      <PhoneIcon />
      <span ref={time} className="callpill__time">0:00</span>
      <span ref={label} className="callpill__label">into the call</span>
    </button>
  );
}
