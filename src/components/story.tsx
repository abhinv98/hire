"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { BoilFilter } from "./art";
import { useDemo } from "./demo";
import { Face } from "./face";
import { Ask, TryButton } from "./hero";
import { BEATS, SCENES, Tale, type Scene } from "./tale";

/**
 * The first screen and the story that grows out of it.
 *
 * On a wide screen the section is tall and its content is pinned. As you scroll, the yellow speech bubble in
 * the headline grows until it is the whole screen, and the story plays on it, one beat for each stretch of
 * scroll. The page only moves on once the story has ended. On phones, on short windows and with reduced motion
 * nothing is pinned: the first screen is an ordinary one and the four scenes follow as yellow panels whose beats
 * turn as each panel travels up the screen. Which of the two you get is decided in CSS, so the page does not jump on load.
 */

const EXPAND = 0.75; // screens of scroll for the bubble to grow
const BEAT = 0.27; // screens of scroll for one beat
const HOLD = 0.4; // screens the last beat is held before the page moves on
const LENGTH = 1 + EXPAND + BEATS * BEAT + HOLD;

/** Steps the wobble of every drawn line on the page, about seven times a second. */
function Boil() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const noise = document.querySelector("#boil feTurbulence");
    let seed = 1;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      seed = (seed % 5) + 1;
      noise?.setAttribute("seed", String(seed));
    }, 150);
    return () => window.clearInterval(timer);
  }, []);
  return <BoilFilter />;
}

const NARROW = "(max-width: 700px)";
function useNarrow() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(NARROW);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(NARROW).matches,
    () => false,
  );
}

/** One scene as a panel in the page. Its beats turn as the panel travels up the screen, and turn back if you scroll back. */
function Panel({ scene, tall }: { scene: Scene; tall: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [beat, setBeat] = useState(scene.from);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const count = scene.to - scene.from + 1;
    let frame = 0;
    const update = () => {
      frame = 0;
      const box = el.getBoundingClientRect();
      if (!box.height) return;
      const screen = window.innerHeight;
      // First beat as the panel's top comes up past four fifths of the screen, last beat by the time it nears the top.
      const travelled = (screen * 0.8 - box.top) / (screen * 0.68);
      const now = calm ? scene.to : scene.from + Math.max(0, Math.min(count - 1, Math.floor(travelled * count)));
      setBeat((was) => (was === now ? was : now));
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    queue();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, [scene]);

  return (
    <div className="panel" ref={ref}>
      <Tale beat={beat} only={scene} tall={tall} />
      {scene.to === BEATS && <p className="panel__foot"><TryButton className="pk-btn pk-btn--ink">Now try it yourself</TryButton></p>}
    </div>
  );
}

export function Story({ nav }: { nav: React.ReactNode }) {
  const demo = useDemo();
  const narrow = useNarrow();
  const root = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const [beat, setBeat] = useState(0);

  useEffect(() => {
    const section = root.current, pinned = pin.current, sheet = field.current, front = first.current;
    if (!section || !pinned || !sheet || !front) return;
    let frame = 0;
    let box = { top: 0, right: 0, bottom: 0, left: 0, radius: 0 };

    // Where the headline's bubble and face sit inside the pinned screen: the field grows out of the first,
    // and the story's face starts exactly on top of the second, so the yellow seems to sweep over him.
    const measure = () => {
      const bubble = section.querySelector<HTMLElement>(".shout__bubble");
      const face = section.querySelector<HTMLElement>(".shout__face");
      const set = sheet.querySelector<HTMLElement>(".tale__frame");
      if (!bubble || !face || !set) return;
      const p = pinned.getBoundingClientRect(), b = bubble.getBoundingClientRect(), f = face.getBoundingClientRect(), s = set.getBoundingClientRect();
      if (!s.width) return;
      box = { top: b.top - p.top, right: p.right - b.right, bottom: p.bottom - b.bottom, left: b.left - p.left, radius: parseFloat(getComputedStyle(bubble).borderTopLeftRadius) || 0 };
      sheet.style.setProperty("--ax", `${((f.left - s.left) / s.width) * 100}%`);
      sheet.style.setProperty("--ay", `${((f.top - s.top) / s.height) * 100}%`);
      sheet.style.setProperty("--aw", `${(f.width / s.width) * 100}%`);
    };

    const update = () => {
      frame = 0;
      if (getComputedStyle(pinned).position !== "sticky") {
        sheet.style.clipPath = "";
        front.inert = false;
        return;
      }
      const screen = window.innerHeight;
      const scrolled = Math.min(Math.max(-section.getBoundingClientRect().top, 0), section.offsetHeight - screen);
      const grown = Math.min(1, scrolled / (screen * EXPAND));
      if (grown < 0.02) measure();
      const left = 1 - grown;
      sheet.style.visibility = grown > 0 ? "visible" : "hidden";
      sheet.style.clipPath = grown >= 1 ? "none" : `inset(${box.top * left}px ${box.right * left}px ${box.bottom * left}px ${box.left * left}px round ${box.radius * left}px)`;
      section.style.setProperty("--grown", grown.toFixed(3));
      front.inert = grown >= 1;
      const now = grown < 1 ? 0 : Math.min(BEATS, 1 + Math.floor((scrolled - screen * EXPAND) / (screen * BEAT)));
      setBeat((was) => (was === now ? was : now));
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    queue();
    const settle = window.setTimeout(queue, 900); // after the bubble's entrance has finished
    document.fonts?.ready.then(queue);
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, []);

  return (
    <section className="story" ref={root} style={{ "--len": LENGTH } as React.CSSProperties}>
      <Boil />
      <div className="story__pin" ref={pin}>
        <div className="story__first" ref={first}>
          {nav}
          <div className="hero wrap">
            {/* "You say hi. It hires." The two "hi"s sit in one speech bubble, the way the logo is drawn. */}
            <h1 className="shout" aria-label="You say hi. It hires.">
              <span className="shout__bubble" aria-hidden="true" />
              <span className="shout__pre" style={{ gridRow: 1 }} aria-hidden="true">You say</span>
              <span className="shout__hi" style={{ gridRow: 1 }} aria-hidden="true">hi</span>
              <span className="shout__post" style={{ gridRow: 1 }} aria-hidden="true">.</span>
              <span className="shout__pre" style={{ gridRow: 2 }} aria-hidden="true">It</span>
              <span className="shout__hi" style={{ gridRow: 2 }} aria-hidden="true">hi</span>
              <span className="shout__post" style={{ gridRow: 2 }} aria-hidden="true">res.</span>
              <Face className="shout__face boil" watch="#say-first" hello=".shout__bubble" />
            </h1>
            <div className="hero__row">
              <p className="hero__lead">hire is an AI that phones five local workers at once, tells you who is free and what they charge, and keeps a record of what you both agreed.</p>
              <div className="hero__ask"><Ask id="say-first" /></div>
            </div>
          </div>
          <p className="story__cue" aria-hidden="true"><i />Scroll. The bubble has a story in it.</p>
        </div>
        <div className="story__field" ref={field}>
          <Tale beat={beat} anchored>
            <TryButton className="pk-btn pk-btn--lg pk-btn--ink">Now try it yourself</TryButton>
          </Tale>
          <button type="button" className="story__skip" onClick={() => demo.goToDemo(false)}>Skip the story</button>
        </div>
      </div>
      <div className="story__stack">
        <p className="story__intro">A short story, in four scenes.</p>
        {SCENES.map((scene) => <Panel key={scene.n} scene={scene} tall={narrow} />)}
      </div>
    </section>
  );
}
