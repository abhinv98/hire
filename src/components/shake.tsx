"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The deal, as a handshake you scroll through. The hands are a real handshake, traced a frame at a time into
 * line drawings (scripts/make-hands.py writes them to public/img/hands). Scrolling is the only thing that moves
 * them: first the two hands come in from either side of the screen, then they swing together and lock into a
 * clasp, and two "yes" stamps land. Scroll back up and it all runs backwards.
 *
 * On a wide screen the section is pinned while this plays. On phones, short windows and with reduced motion it is
 * not pinned: the drawing sits in the page and follows its own trip up the screen (or, with reduced motion,
 * shows the finished clasp).
 */

const FRAMES = 24;
const ENTER = 0.2; // share of the scroll spent bringing the two hands in from the sides (they start half in view)
const CLASPED = 0.84; // from here on the hands are locked and the stamps are down
const SPLIT = 0.45; // in the first drawing, everything left of this is one hand and everything right of it the other
const NARROW = "(max-width: 700px)";

const TERMS: Array<[string, React.ReactNode, React.ReactNode]> = [
  ["The work, as you said it", <>AC not cooling</>, "What you asked for, in your words."],
  ["The time he gave", <>Today, 6 pm</>, "Said by him on the call, not picked from a slot."],
  ["The visit charge", <>₹300</>, "What he asks to come and look. A bigger price counts only when you agree to it."],
  ["Two yeses", <><span lang="hi">हाँ</span> + <span lang="hi">हाँ</span></>, <>That reads haan, which is yes. No number or address is shared before both of you have said it.</>],
];

export function Shake({ children }: { children: React.ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [clasped, setClasped] = useState(false);

  useEffect(() => {
    const rail = track.current, stage = pin.current, sheet = canvas.current;
    const pen = sheet?.getContext("2d");
    if (!rail || !stage || !sheet || !pen) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const size = window.matchMedia(NARROW).matches ? "s" : "w";
    const drawings: HTMLImageElement[] = [];
    let frame = 0, drawn = "", loaded = false;

    // The drawings are fetched once the section is a couple of screens away, not with the page.
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || loaded) return;
      loaded = true;
      near.disconnect();
      for (let i = 0; i < FRAMES; i++) {
        const drawing = new Image();
        drawing.decoding = "async";
        drawing.onload = queue;
        drawing.src = `/img/hands/${size}-${String(i).padStart(2, "0")}.webp`;
        drawings.push(drawing);
      }
    }, { rootMargin: "200% 0px" });
    near.observe(rail);

    const update = () => {
      frame = 0;
      const screen = window.innerHeight;
      const pinned = getComputedStyle(stage).position === "sticky";
      const box = pinned ? rail.getBoundingClientRect() : sheet.getBoundingClientRect();
      // Pinned: how far through the tall track we are. In the flow: how far the drawing has travelled up the screen.
      const raw = pinned ? -box.top / Math.max(1, box.height - screen) : (screen * 0.96 - box.top) / (screen * 0.7);
      const at = calm ? 1 : Math.min(1, Math.max(0, raw));

      // Which drawing, and during the entrance how far apart the two hands still are (in six steps, not a glide).
      const entering = at < ENTER;
      const index = entering ? 0 : Math.min(FRAMES - 1, Math.floor(((at - ENTER) / (CLASPED - ENTER)) * (FRAMES - 1)));
      const apart = entering ? Math.ceil((1 - at / ENTER) * 6) / 6 : 0;
      setClasped((was) => (was === at >= CLASPED ? was : at >= CLASPED));

      const drawing = drawings[index];
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const width = Math.round(sheet.clientWidth * ratio), height = Math.round(sheet.clientHeight * ratio);
      const key = `${index}:${apart}:${width}:${drawing?.complete && drawing.naturalWidth > 0}`;
      if (key === drawn || !drawing?.complete || !drawing.naturalWidth) return;
      drawn = key;
      if (sheet.width !== width || sheet.height !== height) {
        sheet.width = width;
        sheet.height = height;
      }
      pen.clearRect(0, 0, width, height);
      if (apart === 0) pen.drawImage(drawing, 0, 0, width, height);
      else {
        const cut = drawing.naturalWidth * SPLIT, shift = apart * width * 0.24;
        pen.drawImage(drawing, 0, 0, cut, drawing.naturalHeight, -shift, 0, width * SPLIT, height);
        pen.drawImage(drawing, cut, 0, drawing.naturalWidth - cut, drawing.naturalHeight, width * SPLIT + shift, 0, width * (1 - SPLIT), height);
      }
    };
    function queue() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    queue();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      near.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, []);

  return (
    <>
      <div className="shake" ref={track}>
        <div className="shake__pin" ref={pin}>
          <div className="wrap">{children}</div>
          <div className="shake__set">
            <div className="shake__frame">
              <canvas className="shake__hands" ref={canvas} role="img" aria-label="Two hands come in from either side and lock into a clasp." />
              {clasped && (
                <>
                  <span className="shake__yes shake__yes--you" aria-hidden="true"><b lang="hi">हाँ</b><small>You</small></span>
                  <span className="shake__yes shake__yes--him" aria-hidden="true"><b lang="hi">हाँ</b><small>Ramesh</small></span>
                </>
              )}
            </div>
          </div>
          <p className="shake__said" data-on={clasped || undefined}>Both said yes. That is the deal.</p>
        </div>
      </div>
      <dl className="terms wrap">
        {TERMS.map(([title, value, note], i) => (
          <div key={title} className="reveal" style={{ "--i": i } as React.CSSProperties}>
            <dt>{title}</dt>
            <dd className="terms__value">{value}</dd>
            <dd className="terms__note">{note}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
