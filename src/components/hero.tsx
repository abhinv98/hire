"use client";

import { EXAMPLES, SPOKEN } from "@/lib/workers";
import { useRef } from "react";
import { useDemo } from "./demo";
import { GrowText } from "./grow-text";
import { MicIcon } from "./icons";

/** The request box: type or speak one sentence, then send it. It grows downward so words never scroll sideways. */
export function Ask({ id }: { id: string }) {
  const demo = useDemo();
  const spoken = useRef(0);
  const calling = demo.phase === "calling";
  return (
    <>
      <form className="pk-ask pk-ask--lg ask" data-state={demo.listening ? "listening" : undefined} autoComplete="off" onSubmit={(e) => { e.preventDefault(); demo.goToDemo(true); }}>
        <button type="button" className="pk-ask__mic" aria-label="Speak your request" onClick={() => demo.typeIn(SPOKEN[spoken.current++ % SPOKEN.length], true)}><MicIcon /></button>
        <GrowText id={id} value={demo.need} onChange={(e) => demo.setNeed(e.target.value)} onEnter={() => demo.goToDemo(true)} placeholder="Say what needs doing" aria-label="What needs doing?" spellCheck={false} />
        <button className="pk-btn pk-btn--lg" type="submit" disabled={calling} data-busy={calling ? "true" : undefined}>{calling ? "Ringing" : "Call workers"}</button>
      </form>
      <div className="tries">
        <span>Try</span>
        <div>{EXAMPLES.map((text) => <button type="button" key={text} onClick={() => demo.typeIn(text)}>{text}</button>)}</div>
      </div>
    </>
  );
}

/** A button that takes the visitor to the request box above the demo, ready to type. */
export function TryButton({ className = "pk-btn", children = "Try the demo" }: { className?: string; children?: React.ReactNode }) {
  const demo = useDemo();
  return <button type="button" className={className} onClick={() => demo.goToDemo(false)}>{children}</button>;
}
