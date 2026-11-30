"use client";

import { useLayoutEffect, useRef } from "react";

type Props = Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "rows"> & { value: string; onEnter?: () => void };

/**
 * A text box that wraps and grows with its words, so long requests go onto a second line
 * and never scroll sideways inside the box. Enter sends; it does not add a line break.
 */
export function GrowText({ value, onEnter, onKeyDown, ...rest }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => { el.style.height = "auto"; el.style.height = el.scrollHeight + "px"; };
    fit();
    window.addEventListener("resize", fit);
    document.fonts?.ready.then(fit).catch(() => {});
    return () => window.removeEventListener("resize", fit);
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      onKeyDown={(e) => {
        if (e.key === "Enter") { e.preventDefault(); onEnter?.(); }
        onKeyDown?.(e);
      }}
      {...rest}
    />
  );
}
