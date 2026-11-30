"use client";

import { DEFAULT_NEED, GLOSS, tradePlural, WORKERS, type Outcome, type Worker } from "@/lib/workers";
import { useDemo } from "./demo";
import { PhoneIcon } from "./icons";
import { SlipPair } from "./slip";
import { Wave } from "./wave";

type Side = "you" | "hire" | "them";

/** One line of the call: who said it, the words, and the English under any Hindi. */
function Say({ side, who, gloss, pop, children }: { side: Side; who: string; gloss?: string; pop: boolean; children: React.ReactNode }) {
  return (
    <div className={`say say--${side}${pop ? " pop" : ""}`}>
      <span className="say__who">{who}</span>
      <p className="say__b">
        {children}
        {gloss && <small>{gloss}</small>}
      </p>
    </div>
  );
}

const STATE_WORD: Record<Outcome, string> = { idle: "Waiting", calling: "Ringing", free: "Free", busy: "Busy today", none: "No answer", unclear: "Unclear" };
const STATE_CHIP: Record<Outcome, string> = { idle: "", calling: " pk-chip--live", free: " pk-chip--yes", busy: "", none: " pk-chip--no", unclear: " pk-chip--no" };
const FINAL: Record<string, Outcome> = Object.fromEntries(WORKERS.map((w) => [w.id, w.result]));

/** One worker being phoned: who, what came back, and the button to hire them. */
function CallRow({ worker, state, trade, picked, hired, dim, canPick, onPick }: { worker: Worker; state: Outcome; trade: string; picked: boolean; hired: boolean; dim: boolean; canPick: boolean; onPick: (id: string) => void }) {
  return (
    <li className="call" data-state={state} data-picked={picked || undefined} data-dim={dim || undefined}>
      <span className="call__avatar" aria-hidden="true">{worker.name[0]}</span>
      <span className="call__who">
        <b>{worker.name}</b>
        <small>{trade}, {worker.area}</small>
      </span>
      <span className="call__end">
        {state === "free" && <span className="call__quote">{worker.price} · {worker.when}</span>}
        {state === "free" && !picked && canPick
          ? <button type="button" className="pk-btn" onClick={() => onPick(worker.id)}><PhoneIcon />Hire</button>
          : <span className={`pk-chip${picked ? (hired ? " pk-chip--yes" : " pk-chip--live") : STATE_CHIP[state]}`}>{picked ? (hired ? "Hired" : "Confirming") : STATE_WORD[state]}</span>}
      </span>
    </li>
  );
}

/**
 * The product, on the page: one call from request to deal.
 * At rest it shows a finished example. When the visitor sends a request it plays live with their words.
 */
export function Console() {
  const demo = useDemo();
  const example = demo.phase === "idle";
  const live = !example;
  const status = example ? FINAL : demo.status;
  const answered = example || demo.phase === "answered" || demo.phase === "deal";
  const picked: Worker | null = example ? WORKERS[0] : demo.picked;
  const stamps = example ? 2 : demo.phase === "deal" ? demo.stamps : 0;
  const done = Boolean(picked) && stamps >= 2 && (example || demo.dealTitle.startsWith("Done"));
  const work = demo.need.trim() || DEFAULT_NEED;
  const free = WORKERS.filter((w) => w.result === "free");

  const badge = example ? ["Example call", ""]
    : demo.phase === "calling" ? ["Ringing 5 phones", " pk-chip--live"]
    : demo.phase === "answered" ? [`${free.length} free`, " pk-chip--yes"]
    : done ? ["Deal done", " pk-chip--yes"] : ["Confirming the deal", " pk-chip--live"];

  return (
    <section className="console" id="call" aria-label="A call, from request to deal" data-ui>
      <header className="console__bar">
        <span className="console__title"><i data-live={live || undefined} />{example ? "A call on hire" : "Your call"}</span>
        <span className="console__where">{demo.trade.en} · Kamothe</span>
        <span className={`pk-chip${badge[1]}`}>{badge[0]}</span>
      </header>

      <div className="console__body">
        <div className="console__talk" aria-live="polite">
          <Say side="you" who="You" gloss={GLOSS[work]} pop={live}>{work}.</Say>
          <Say side="hire" who="hire" pop={live}>Got it. Ringing five {tradePlural(demo.trade)} near Kamothe.</Say>
          {answered && (
            <Say side="hire" who="hire" pop={live}>
              Two are free. {free[0].name} can come by {free[0].when} for a {free[0].price} visit charge. {free[1].name} by {free[1].when} for {free[1].price}.
            </Say>
          )}
          {picked && <Say side="you" who="You" gloss={`Call ${picked.name}`} pop={live}>{picked.name} ko bulao.</Say>}
          {picked && (
            <Say side="hire" who="hire, to both of you" pop={live}>
              {work}. {picked.whenLong}. Visit charge {picked.price}. Say haan if that is right.
            </Say>
          )}
          {picked && stamps >= 1 && <Say side="you" who="You" gloss="Yes" pop={live}>Haan.</Say>}
          {picked && stamps >= 2 && <Say side="them" who={picked.name} gloss="Yes, I'll come" pop={live}>Haan, aa jaunga.</Say>}
          {picked && done && <p className={`console__done${live ? " pop" : ""}`}>Done. {picked.name} comes by {picked.when}, and you both get a reminder.</p>}
        </div>

        <div className="console__side">
          <h3 className="console__label">Calls</h3>
          <ul className="calls">
            {WORKERS.map((w) => (
              <CallRow key={w.id} worker={w} state={status[w.id]} trade={demo.trade.en} picked={picked?.id === w.id} hired={done} dim={Boolean(picked) && picked?.id !== w.id && status[w.id] !== "free"} canPick={answered} onPick={demo.pick} />
            ))}
          </ul>
          <h3 className="console__label">The deal, in two copies</h3>
          <div className="console__slip">
            <SlipPair
              key={picked?.id ?? "blank"}
              work={picked ? work : ""}
              when={picked?.whenLong ?? ""}
              who={picked ? `${picked.name}, ${demo.trade.en}` : ""}
              totalLabel="Visit charge"
              total={picked?.price ?? "₹"}
              customer="You"
              worker={picked?.name ?? "Worker"}
              stamps={stamps}
              blank={!picked}
              live={live && demo.phase === "deal" && !demo.reduced}
            />
          </div>
        </div>
      </div>

      <footer className="console__voice">
        <Wave bars={14} active={live && demo.speaking} />
        <p>{live ? demo.line : "This is an example. Type your own request above and press Call workers to hear it play out."}</p>
        {live && <button type="button" className="pk-btn pk-btn--quiet" onClick={demo.reset}>Show the example</button>}
      </footer>
    </section>
  );
}
