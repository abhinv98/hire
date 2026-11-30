"use client";

import { useEffect, useRef, useState } from "react";
import { AcUnit, Clock, PhoneInHand, Spark, Sweat, Toolbox, Window, Worker, type Mood } from "./art";
import { Face } from "./face";

/**
 * The story, as a flipbook. It has sixteen pages ("beats") in four scenes. Each beat is one drawn state of
 * everything on the set: where each figure stands, what its face does, which words show. Nothing glides:
 * things jump between positions in a few steps, the way stop motion does. Whoever shows the story decides what
 * turns the page (scrolling on a wide screen, a timer on a phone); this file only draws a given beat and
 * answers the pointer: faces follow it, and most things on the set do something when clicked.
 */

export const BEATS = 16;
export type Scene = { n: number; from: number; to: number; name: string; hint: string };
export const SCENES: Scene[] = [
  { n: 1, from: 1, to: 4, name: "The AC", hint: "Tap the AC." },
  { n: 2, from: 5, to: 9, name: "The calls", hint: "Tap the phone to try another number." },
  { n: 3, from: 10, to: 12, name: "Across town", hint: "Tap his phone." },
  { n: 4, from: 13, to: 16, name: "One word", hint: "Tap anywhere to say hi again." },
];
export const sceneOf = (beat: number) => SCENES.find((s) => beat <= s.to) ?? SCENES[3];

const CAPTIONS = [
  "2 pm. Thirty-nine degrees outside.",
  "2 pm. Thirty-nine degrees outside.",
  "The AC coughs.",
  "Then it stops.",
  "You need someone today.",
  "So you call the numbers you have.",
  "The first one rings out.",
  "The second is switched off.",
  "The third can come tomorrow. Maybe.",
  "The fourth wants ₹1,500 just to look.",
  "Across town, Ramesh has been free since 7 am.",
  "He fixes ACs. His phone has not rung all day.",
  "You need him. He needs you. Neither of you knows.",
  "Then you say one thing.",
  "You say hi, and what is wrong.",
  "hire phones the workers near you, all at once.",
  "Ramesh picks up. ₹300, and he can be there by 6.",
];

/** How the face sketch is posed on each beat: [corner, how far], or null to let it follow the pointer. */
const POSES: Array<readonly [number, number] | null> = [null, null, [1, 3], [1, 4], [2, 1], null, null, [1, 2], [2, 1], [2, 4], null, null, null, null, [1, 1], [1, 3], [1, 2]];

const EXCUSES = ["No answer.", "Switched off.", "Tomorrow. Maybe.", "₹1,500 just to look."];
const MORE_EXCUSES = ["Wrong number.", "Not my area.", "Call after 8.", "Who gave you this number?"];
const AC_SAYS = ["Nothing.", "Still nothing.", "Hitting it does not help."];

type Spot = { x: number; y: number; w: number };
type Point = { x: number; y: number };

/** Where everything stands, in percent of the frame. Wide is the 16:9 set; tall is the square one for phones. */
function spots(scene: number, beat: number, tall: boolean): Record<"you" | "ac" | "window" | "phone" | "him" | "clock" | "toolbox" | "hisPhone" | "hi", Spot> {
  if (tall) {
    return {
      you: scene === 1 ? { x: 0, y: 38, w: 52 } : scene === 2 ? { x: -4, y: 42, w: 48 } : { x: -5, y: 30, w: 46 },
      ac: { x: 38, y: 3, w: 60 },
      window: { x: 60, y: 60, w: 36 },
      phone: { x: 31, y: 58, w: 21 },
      him: scene === 3 ? { x: 22, y: 30, w: 56 } : { x: 57, y: 28, w: 46 },
      clock: { x: 3, y: 3, w: 24 },
      toolbox: { x: 0, y: 70, w: 34 },
      hisPhone: scene === 3 ? { x: 74, y: 58, w: 25 } : { x: 39, y: 62, w: 22 },
      hi: beat <= 14 ? { x: 30, y: 30, w: 18 } : beat === 15 ? { x: 40, y: 8, w: 18 } : { x: 44, y: 34, w: 18 },
    };
  }
  return {
    you: scene <= 2 ? { x: 3, y: 30, w: 30 } : scene === 3 ? { x: -40, y: 30, w: 30 } : { x: 2, y: 34, w: 27 },
    ac: scene === 1 ? { x: 50, y: 8, w: 46 } : { x: 50, y: -90, w: 46 },
    window: { x: 68, y: 55, w: 20 },
    phone: { x: 26, y: 45, w: 12.5 },
    him: scene === 3 ? { x: 40, y: 22, w: 34 } : scene === 4 ? { x: 70, y: 30, w: 28 } : { x: 116, y: 22, w: 34 },
    clock: { x: 82, y: 8, w: 13 },
    toolbox: { x: 11, y: 56, w: 25 },
    hisPhone: scene === 3 ? { x: 76, y: 44, w: 15 } : { x: 56, y: 52, w: 13 },
    hi: beat <= 14 ? { x: 30, y: 52, w: 10 } : beat === 15 ? { x: 42, y: 32, w: 10 } : { x: 51, y: 34, w: 10 },
  };
}

const EXCUSE_SPOTS = {
  wide: [{ x: 44, y: 35 }, { x: 68, y: 24 }, { x: 49, y: 61 }, { x: 71, y: 49 }],
  wideMore: [{ x: 80, y: 76 }, { x: 45, y: 84 }, { x: 64, y: 80 }, { x: 84, y: 36 }],
  tall: [{ x: 50, y: 4 }, { x: 58, y: 23 }, { x: 54, y: 42 }, { x: 60, y: 86 }],
  tallMore: [{ x: 4, y: 4 }, { x: 6, y: 20 }, { x: 2, y: 34 }, { x: 22, y: 12 }],
} satisfies Record<string, Point[]>;

const at = (spot: Spot): React.CSSProperties => ({ left: `${spot.x}%`, top: `${spot.y}%`, width: `${spot.w}%` });

/** Where the pointer is, seen from an element, in half steps from -1 to 1. Drives the worker's eyes. */
function useLook(target: React.RefObject<HTMLElement | null>): [number, number] {
  const [look, setLook] = useState<[number, number]>([0, 0]);
  useEffect(() => {
    const snap = (v: number) => Math.max(-1, Math.min(1, Math.round(v * 2) / 2));
    const onMove = (event: PointerEvent) => {
      const el = target.current;
      if (!el || event.pointerType === "touch") return;
      const box = el.getBoundingClientRect();
      if (!box.width) return;
      const x = snap((event.clientX - (box.left + box.width / 2)) / (window.innerWidth * 0.22));
      const y = snap((event.clientY - (box.top + box.height * 0.4)) / (window.innerHeight * 0.22));
      setLook((was) => (was[0] === x && was[1] === y ? was : [x, y]));
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [target]);
  return look;
}

function moodAt(beat: number, look: [number, number], tall: boolean): Mood {
  if (beat <= 10) return { look, lids: 0, brows: 0, mouth: "flat" };
  if (beat === 11) return { look: [0.9, 1], lids: 1, brows: 0, mouth: "flat" };
  if (beat <= 14) return { look: [0, 1], lids: 1, brows: -1, mouth: "sad" };
  if (beat === 15) return { look: [tall ? -0.4 : -0.9, 1], lids: 0, brows: 1, mouth: "flat" };
  return { look: look[0] === 0 && look[1] === 0 ? [-0.8, 0] : look, lids: 0, brows: 1, mouth: "smile" };
}

type Props = {
  beat: number;
  /** Show one scene only (the stacked version). Without it the whole story plays on one set. */
  only?: Scene;
  tall?: boolean;
  /** On the first beat, stand the face where the headline's face stands (the page sets --ax, --ay, --aw). */
  anchored?: boolean;
  /** Shown on the last beat. */
  children?: React.ReactNode;
};

export function Tale({ beat, only, tall = false, anchored = false, children }: Props) {
  const scene = only ?? sceneOf(Math.max(1, beat));
  const s = scene.n;
  const frame = useRef<HTMLDivElement>(null);
  const him = useRef<HTMLDivElement>(null);
  const look = useLook(him);
  const [taps, setTaps] = useState({ ac: 0, dial: 0, his: 0, hi: 0 });
  const [sparks, setSparks] = useState<Array<{ id: number; x: number; y: number }>>([]);
  const nextSpark = useRef(0);
  const place = spots(s, beat, tall);
  const shows = (n: number) => (only ? only.n === n : true);
  const tap = (what: keyof typeof taps) => setTaps((was) => ({ ...was, [what]: was[what] + 1 }));

  const onDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const id = (nextSpark.current += 1);
    const spark = { id, x: ((event.clientX - box.left) / box.width) * 100, y: ((event.clientY - box.top) / box.height) * 100 };
    setSparks((was) => [...was.slice(-5), spark]);
    window.setTimeout(() => setSparks((was) => was.filter((one) => one.id !== id)), 420);
    if (s === 4 && beat >= 16) tap("hi");
  };

  const acState = beat <= 1 ? "on" : beat === 2 ? "cough" : "dead";
  const excuseSpots = tall ? EXCUSE_SPOTS.tall : EXCUSE_SPOTS.wide;
  const moreSpots = tall ? EXCUSE_SPOTS.tallMore : EXCUSE_SPOTS.wideMore;
  const hisScreen = beat >= 16 ? "0:04" : beat === 15 ? "hire" : taps.his > 0 ? "Still 0" : "0 calls";
  const youAt: React.CSSProperties = anchored && beat <= 1 ? { left: "var(--ax, 4%)", top: "var(--ay, 33%)", width: "var(--aw, 23%)" } : at(place.you);

  return (
    <div className="tale" data-layout={tall ? "tall" : "wide"} data-scene={s} data-beat={beat}>
      <div className="tale__frame" ref={frame} onPointerDown={onDown}>
        <div className="tale__words" aria-live="polite">
          <p className="tale__step"><b>{s} / 4</b>{scene.name}</p>
          <p className="tale__cap" key={beat <= 1 ? 1 : beat}>{CAPTIONS[beat]}</p>
        </div>

        {shows(1) && (
          <div className="tale__actor" style={at(place.ac)}>
            <button type="button" className="tale__prop" aria-label="Hit the AC" key={taps.ac} data-kick={taps.ac > 0 || undefined} onClick={() => tap("ac")}>
              <AcUnit className="boil" state={acState} />
            </button>
            {acState === "dead" && taps.ac > 0 && <p className="tale__pop" key={`pop${taps.ac}`}>{AC_SAYS[(taps.ac - 1) % AC_SAYS.length]}</p>}
          </div>
        )}

        {shows(1) && s === 1 && <div className="tale__actor" style={at(place.window)}><Window className="boil" /></div>}

        {(shows(1) || shows(2) || shows(4)) && (
          <div className="tale__actor tale__you" style={youAt}>
            <Face className="boil" pose={POSES[beat]} scrolls={false} />
            {beat >= 3 && beat <= 9 && <Sweat className="tale__over boil" />}
          </div>
        )}

        {shows(2) && s === 2 && (
          <>
            <div className="tale__actor tale__phone" style={at(place.phone)}>
              <button type="button" className="tale__prop" aria-label="Try another number" key={taps.dial} data-kick={taps.dial > 0 || undefined} onClick={() => tap("dial")}>
                <PhoneInHand className="boil" ringing={beat === 5 || beat === 6} />
              </button>
            </div>
            {EXCUSES.map((text, i) => beat >= 6 + i && (
              <p className="tale__excuse" key={text} style={{ left: `${excuseSpots[i].x}%`, top: `${excuseSpots[i].y}%` }}>{text}</p>
            ))}
            {MORE_EXCUSES.slice(0, Math.min(taps.dial, MORE_EXCUSES.length)).map((text, i) => (
              <p className="tale__excuse tale__excuse--more" key={text} style={{ left: `${moreSpots[i].x}%`, top: `${moreSpots[i].y}%` }}>{text}</p>
            ))}
          </>
        )}

        {(shows(3) || shows(4)) && (
          <div className="tale__actor" ref={him} style={at(place.him)}>
            <Worker className="boil" mood={moodAt(beat, look, tall)} />
          </div>
        )}

        {shows(3) && s === 3 && (
          <>
            <div className="tale__actor" style={at(place.clock)}><Clock className="boil" hour={beat <= 10 ? 7 : 14} /></div>
            <div className="tale__actor" style={at(place.toolbox)}><Toolbox className="boil" /></div>
          </>
        )}

        {(shows(3) || shows(4)) && s >= 3 && (
          <div className="tale__actor" style={at(place.hisPhone)}>
            <button type="button" className="tale__prop" aria-label="Check his phone" key={taps.his} data-kick={taps.his > 0 || undefined} onClick={() => tap("his")}>
              <PhoneInHand className="boil" screen={hisScreen} ringing={beat === 15} />
            </button>
          </div>
        )}

        {shows(4) && s === 4 && beat >= 14 && (
          <div className="tale__actor tale__hi" style={at(place.hi)}><span className="hi-fly boil">hi</span></div>
        )}
        {shows(4) && s === 4 && taps.hi > 0 && (
          <div className="tale__actor tale__hi tale__hi--again" key={taps.hi} style={at(place.hi)}><span className="hi-fly boil">hi</span></div>
        )}

        {sparks.map((spark) => <span className="tale__spark" key={spark.id} style={{ left: `${spark.x}%`, top: `${spark.y}%` }}><Spark /></span>)}

        <p className="tale__reel" aria-hidden="true">{Array.from({ length: scene.to - scene.from + 1 }, (_, i) => <i key={i} data-on={beat >= scene.from + i || undefined} />)}</p>
        <p className="tale__hint">{scene.hint}</p>
        {children && beat >= BEATS && <div className="tale__cta">{children}</div>}
      </div>
    </div>
  );
}
