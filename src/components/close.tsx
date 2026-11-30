"use client";

import { SPOKEN } from "@/lib/workers";
import { useRef } from "react";
import { useDemo } from "./demo";
import { Face } from "./face";
import { GrowText } from "./grow-text";
import { MicIcon } from "./icons";

/**
 * The close hands the first line back to the visitor: "You say", then a speech bubble they type their own request into,
 * then "It hires." The face looks over the top of the bubble and reads along as they type.
 * Sending it scrolls back up to the console and plays the call.
 */
export function Close() {
  const demo = useDemo();
  const spoken = useRef(0);
  const calling = demo.phase === "calling";
  return (
    <section className="close wrap" id="start" aria-label="Your turn">
      <div className="close__top">
        <p className="close__say" aria-hidden="true">You say</p>
        <Face className="close__face" watch="#say-again" />
      </div>
      <form className="close__bubble" data-state={demo.listening ? "listening" : undefined} autoComplete="off" onSubmit={(e) => { e.preventDefault(); demo.goToDemo(true); }}>
        <GrowText id="say-again" value={demo.need} onChange={(e) => demo.setNeed(e.target.value)} onEnter={() => demo.goToDemo(true)} placeholder="what needs doing" aria-label="What needs doing?" spellCheck={false} />
        <div className="close__row">
          <button type="button" className="close__mic" aria-label="Speak your request" onClick={() => demo.typeIn(SPOKEN[spoken.current++ % SPOKEN.length], true)}><MicIcon /></button>
          <span className="close__hint">Type over this, or tap the mic. One sentence is enough.</span>
          <button className="pk-btn pk-btn--lg pk-btn--ink" type="submit" disabled={calling} data-busy={calling ? "true" : undefined}>{calling ? "Ringing" : "Call workers"}</button>
        </div>
      </form>
      <p className="close__it" aria-label="It hires."><span aria-hidden="true">It </span><span className="close__hi" aria-hidden="true">hi</span><span aria-hidden="true">res.</span></p>
    </section>
  );
}
