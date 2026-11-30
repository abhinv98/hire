"use client";

import { useEffect } from "react";

/**
 * Entrances. Everything on the page is visible by default. On load, parts that sit below the first screen
 * are marked to wait, and each one rises into place the first time it scrolls into view.
 * With reduced motion, or without IntersectionObserver, nothing is hidden at all.
 */
export function Reveals() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.remove("will");
        entry.target.classList.add("in");
        observer.unobserve(entry.target);
      }
    }, { rootMargin: "0px 0px -8% 0px" });
    document.querySelectorAll<HTMLElement>(".reveal").forEach((el) => {
      if (el.getBoundingClientRect().top > window.innerHeight) { el.classList.add("will"); observer.observe(el); }
    });
    return () => observer.disconnect();
  }, []);
  return null;
}
