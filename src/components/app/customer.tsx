"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AREAS, rupees, type Action, type Ask, type Call, type Lang, type Need, type Person } from "@/lib/engine";
import { isNo, isYes, LANGS, say, type Line } from "@/lib/words";
import { DealPanel, Said, type DealView } from "./deal";
import { api, useVoice } from "./voice";

/**
 * The customer's side, start to finish on one screen: say what needs doing, hear it read back, watch the calls go
 * out, pick a worker, send him the deal, and then follow the job until it is paid and closed.
 */

type Card = { id: string; name: string; area: string; trades?: string[]; number: string; jobs: number; repeat: number; onTime: number; isNew: boolean; hiredBefore: number; call: Call; google?: { rating?: number; reviews?: number } };
type Asked = { ask: Ask; cards: Card[]; intro: Line; calling: Line; answers: Line; note?: string };
type Me = { person: Person; deals: Array<{ id: string; work: string; worker?: string; workerId: string; step: string; price: number; at: string }>; record: { jobs: number; paidAsAgreed: number }; live?: boolean; livePhones?: number; places?: boolean; ownPhone?: boolean; dialShops?: boolean };
type Memory = { found: boolean; workerId?: string; line: Line };

const TRADES = ["AC mechanic", "Plumber", "Electrician", "Carpenter", "Painter", "Tailor"];
const EXAMPLES: Record<Lang, string[]> = {
  hi: ["AC thanda nahi kar raha, aaj shaam tak koi chahiye", "Nal tapak raha hai", "Kal subah 10 baje pankha lagana hai"],
  mr: ["AC thanda hot nahi, aaj sandhyakal paryant koni pahije", "Nal galat aahe", "Udya sakali pankha lavaycha aahe"],
  en: ["The AC is not cooling, I need someone by this evening", "The kitchen tap is leaking", "Fit a ceiling fan tomorrow at 10 am"],
};
const OUTCOME: Record<Call["outcome"], string> = { free: "Free", busy: "Busy", none: "No answer", unclear: "Unclear" };

function useLang(): [Lang, (lang: Lang) => void] {
  const [lang, setLang] = useState<Lang>("hi");
  useEffect(() => {
    const saved = window.localStorage.getItem("hire-lang") as Lang | null;
    const later = window.setTimeout(() => { if (saved && LANGS.some((l) => l.id === saved)) setLang(saved); }, 0);
    return () => window.clearTimeout(later);
  }, []);
  return [lang, (next) => { setLang(next); window.localStorage.setItem("hire-lang", next); }];
}

export function Customer() {
  const [lang, setLang] = useLang();
  const voice = useVoice(lang);
  const speak = voice.speak;
  const [me, setMe] = useState<Me | null>(null);
  const [stage, setStage] = useState<"ask" | "check" | "calls" | "deal">("ask");
  const [text, setText] = useState("");
  const [check, setCheck] = useState<{ need: Need; line: Line } | null>(null);
  const [asked, setAsked] = useState<Asked | null>(null);
  const [count, setCount] = useState(5);
  const [near, setNear] = useState<{ lat: number; lng: number } | null>(null);
  const [mine, setMine] = useState({ digits: "", code: "", note: "" });
  /** The answers said back again once every real call is in (live mode only). */
  const [late, setLate] = useState<Line | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [deal, setDeal] = useState<DealView | null>(null);
  const [error, setError] = useState("");
  const [memory, setMemory] = useState<Memory | null>(null);
  const [question, setQuestion] = useState("");
  const [copied, setCopied] = useState(false);
  const [adding, setAdding] = useState({ name: "", phone: "", trade: TRADES[0], area: AREAS[0], done: "" });
  const wasStep = useRef("");

  const refresh = useCallback(async (id: string) => setMe(await api<Me>(`me?id=${id}`)), []);

  useEffect(() => {
    let id = window.localStorage.getItem("hire-id");
    if (!id) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
      window.localStorage.setItem("hire-id", id);
    }
    api<Me>(`me?id=${id}`).then(setMe).catch(() => setError("The server is not answering. Is it running?"));
  }, []);

  /* The deal on screen is fetched again every second and a half, so what the worker does on his phone shows up here. */
  const dealId = deal?.id;
  useEffect(() => {
    if (!dealId || stage !== "deal") return;
    const timer = window.setInterval(() => { api<DealView>(`deal?id=${dealId}`).then(setDeal).catch(() => {}); }, 1500);
    return () => window.clearInterval(timer);
  }, [dealId, stage]);

  const step = deal?.state.step ?? "";
  useEffect(() => {
    if (wasStep.current === "offered" && step === "confirmed") speak(say.agreed(lang));
    wasStep.current = step;
  }, [step, lang, speak]);

  /* While the calls are out, a clock runs so each answer appears when that worker "picks up". */
  const askId = asked?.ask.id;
  const answers = asked?.answers;
  const hasReal = asked?.cards.some((c) => c.call.real) ?? false;
  useEffect(() => {
    if (!askId || stage !== "calls") return;
    const began = Date.now();
    const timer = window.setInterval(() => setElapsed(Date.now() - began), 200);
    const spoken = window.setTimeout(() => { if (answers && !hasReal) speak(answers); }, 5000);
    return () => { window.clearInterval(timer); window.clearTimeout(spoken); };
  }, [askId, stage, answers, speak, hasReal]);

  /* Real calls (live mode) are asked about every two seconds until each one is answered or has timed out. */
  const pending = asked?.cards.some((c) => c.call.real && !c.call.real.done) ?? false;
  useEffect(() => {
    if (!askId || stage !== "calls" || !pending) return;
    const timer = window.setInterval(() => {
      api<{ cards: Card[]; answers: Line }>(`live?ask=${askId}`).then((got) => {
        setAsked((a) => (a && a.ask.id === askId ? { ...a, cards: got.cards } : a));
        if (!got.cards.some((c) => c.call.real && !c.call.real.done)) setLate(got.answers);
      }).catch(() => {});
    }, 2000);
    return () => window.clearInterval(timer);
  }, [askId, stage, pending]);
  useEffect(() => { if (late) speak(late); }, [late, speak]);

  const fault = (e: unknown) => setError(e instanceof Error ? e.message : "Something went wrong.");

  const understand = async (said: string, at = near) => {
    if (!me || !said.trim()) return;
    setError("");
    try {
      const got = await api<{ need: Need; line: Line }>("understand", { text: said, lang, customerId: me.person.id, near: at });
      setCheck(got);
      setStage("check");
      voice.speak(got.line);
    } catch (e) { fault(e); }
  };
  /* When the sentence names no area, the browser's location picks the nearest one (and, with Google Maps on, who is near). */
  const locate = () => navigator.geolocation?.getCurrentPosition(
    (p) => { const at = { lat: p.coords.latitude, lng: p.coords.longitude }; setNear(at); if (check) understand(check.need.need, at); },
    () => setError("The browser did not give a location. Say the area instead."),
  );
  /* Live mode with Twilio: the visitor has Twilio check their own phone, and then that phone rings in place of a worker. */
  const verifyPhone = async (step: "verify-phone" | "verify-phone/check") => {
    if (!me) return;
    setError("");
    try {
      const got = await api<{ verified: boolean; code?: string }>(step, { customerId: me.person.id, phone: `+91${mine.digits}` });
      if (got.verified) { setMine({ ...mine, code: "", note: "" }); await refresh(me.person.id); }
      else if (got.code) setMine({ ...mine, code: got.code, note: "" });
      else setMine({ ...mine, note: "Twilio does not list it as checked yet. Finish the call, then press again." });
    } catch (e) { fault(e); }
  };
  const hear = async () => {
    const heard = await voice.listen();
    if (!heard) return setError("I did not hear anything. Try again, or type it.");
    setText(heard);
    await understand(heard);
  };
  const callThem = async () => {
    if (!me || !check) return;
    try {
      const got = await api<Asked>("ask", { customerId: me.person.id, need: check.need, lang, count, near });
      setElapsed(0);
      setLate(null);
      setAsked(got);
      setStage("calls");
      voice.speak(got.calling);
    } catch (e) { fault(e); }
  };
  const hearYes = async () => {
    const heard = await voice.listen();
    if (isYes(heard)) await callThem();
    else if (isNo(heard)) setStage("ask");
    else setError(heard ? `I heard "${heard}". Say haan or nahin.` : "I did not hear anything.");
  };
  const hire = async (workerId: string) => {
    if (!asked) return;
    try {
      setDeal(await api<DealView>("deal", { askId: asked.ask.id, workerId }));
      setStage("deal");
      window.speechSynthesis?.cancel();
    } catch (e) { fault(e); }
  };
  const send = async (action: Action) => {
    if (!deal) return "No deal is open.";
    try {
      setDeal(await api<DealView>("act", { id: deal.id, action }));
      return null;
    } catch (e) { return e instanceof Error ? e.message : "That did not work."; }
  };
  const openDeal = async (id: string) => {
    try { setDeal(await api<DealView>(`deal?id=${id}`)); setStage("deal"); } catch (e) { fault(e); }
  };
  const startOver = () => {
    setStage("ask"); setDeal(null); setAsked(null); setLate(null); setCheck(null); setText(""); setError("");
    if (me) refresh(me.person.id).catch(() => {});
  };
  const ask = async (q: string) => {
    if (!me || !q.trim()) return;
    try {
      const got = await api<Memory>(`memory?customerId=${me.person.id}&lang=${lang}&q=${encodeURIComponent(q)}`);
      setMemory(got);
      voice.speak(got.line);
    } catch (e) { fault(e); }
  };
  const addWorker = async () => {
    try {
      const got = await api<{ name: string }>("worker", adding);
      setAdding({ ...adding, name: "", phone: "", done: `${got.name} is on your list. The next ${adding.trade.toLowerCase()} request will ring him first.` });
    } catch (e) { fault(e); }
  };

  const link = deal?.token && typeof window !== "undefined" ? `${window.location.origin}/w?t=${deal.token}` : "";
  const allIn = asked ? elapsed > Math.max(...asked.cards.map((c) => c.call.after), 0) && !pending : false;

  return (
    <div className="app">
      <header className="app__bar">
        <Link className="logo" href="/" aria-label="hire, the front page"><span className="logo__hi">hi</span><span className="logo__re">re</span></Link>
        <label className="app__lang"><span>Spoken in</span>
          <select value={lang} onChange={(e) => setLang(e.target.value as Lang)}>{LANGS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
        </label>
      </header>
      <p className="app__demo">{!me?.live ? <>A demo build. The calls are simulated and nobody&apos;s phone rings. The workers are made up.</>
        : !me.places ? `Live calls are on: up to ${me.livePhones} real phones will ring. The other calls are simulated.`
        : me.livePhones ? `Live calls are on, in test mode: nearby workers are found on Google Maps, and a test phone rings in place of theirs${me.ownPhone ? " (verify your own phone below to make it yours)" : ""}.`
        : me.dialShops ? "Live calls are on: nearby workers are found on Google Maps and their real phones will ring."
        : "Live calls are on: verify your own phone below and the AI will ring it, in place of the nearby workers found on Google Maps. Until you do, calls are simulated."}</p>
      <p className="app__demo">This is the web app, the first version of hire. A phone app comes next, as it gets traction.</p>

      {stage === "ask" && (
        <section className="app__step">
          {me?.ownPhone && (
            <div className="box">
              <h2>Try a real call on your own phone</h2>
              {me.person.verifiedPhone ? <p className="hint"><b>Verified. Your phone will ring when you press call.</b> ({me.person.verifiedPhone})</p>
              : mine.code ? <>
                  <p>Twilio is calling your phone now. When it asks, key in this code: <b>{mine.code.replace(/^(\d{3})(\d{3})$/, "$1 $2")}</b>.</p>
                  <button type="button" className="pk-btn" onClick={() => verifyPhone("verify-phone/check")}>I have entered it</button>
                  {mine.note && <p className="hint">{mine.note}</p>}
                </>
              : <div className="row">
                  <label className="field">+91<input inputMode="numeric" autoComplete="tel-national" value={mine.digits} onChange={(e) => setMine({ ...mine, digits: e.target.value.replace(/\D/g, "").slice(0, 10) })} placeholder="10-digit mobile" aria-label="Your mobile number" /></label>
                  <button type="button" className="pk-btn" onClick={() => verifyPhone("verify-phone")} disabled={!/^[6-9]\d{9}$/.test(mine.digits)}>Verify my phone</button>
                </div>}
            </div>
          )}
          <h1>What needs doing?</h1>
          <p className="app__sub">Say it the way you would say it on the phone: the work, when, and where if it is not home.</p>
          <div className="app__ask">
            {voice.canListen && <button type="button" className="mic" data-on={voice.listening || undefined} onClick={hear} aria-label="Speak your request">{voice.listening ? "Listening" : "Tap and speak"}</button>}
            <form onSubmit={(e) => { e.preventDefault(); understand(text); }}>
              <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Or type it here. This box also takes Wispr Flow dictation." aria-label="What needs doing" />
              <button className="pk-btn pk-btn--lg" type="submit" disabled={!text.trim() || !me}>Go</button>
            </form>
          </div>
          <label className="app__lang">How many to ring
            <select value={count} onChange={(e) => setCount(Number(e.target.value))}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}</select>
          </label>
          <div className="tries"><span>Try</span><div>{EXAMPLES[lang].map((example) => <button type="button" key={example} onClick={() => { setText(example); understand(example); }}>{example}</button>)}</div></div>

          <div className="app__grid">
            <section className="box">
              <h2>Ask your record</h2>
              <p className="hint">Every finished job is remembered. Ask who did something last and what it cost.</p>
              <form className="row" onSubmit={(e) => { e.preventDefault(); ask(question); }}>
                <input className="text" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="AC pichhle saal kisne theek kiya tha?" aria-label="A question about your past jobs" />
                <button className="pk-btn" type="submit">Ask</button>
                {voice.canListen && <button type="button" className="pk-btn pk-btn--quiet" onClick={async () => { const heard = await voice.listen(); if (heard) { setQuestion(heard); ask(heard); } }}>Speak</button>}
              </form>
              {memory && <><Said line={memory.line} onHear={() => voice.speak(memory.line)} />{memory.workerId && <a className="more" href={`/p?id=${memory.workerId}`}>See his record</a>}</>}
            </section>
            <section className="box">
              <h2>Your jobs</h2>
              {me && me.deals.length > 0 ? (
                <ul className="jobs">{me.deals.slice(0, 6).map((d) => (
                  <li key={d.id}><button type="button" onClick={() => openDeal(d.id)}><b>{d.work}</b><span>{d.worker}, {rupees(d.price)}</span><i data-step={d.step}>{d.step}</i></button></li>
                ))}</ul>
              ) : <p className="hint">Nothing yet.</p>}
              {me && <p className="hint">Workers see your record too: paid as agreed in {me.record.paidAsAgreed} of {me.record.jobs} finished jobs. The first three are sample history.</p>}
            </section>
            <section className="box">
              <h2>Add a worker you know</h2>
              <p className="hint">This is how the list grows without cold calls: you add the plumber you already trust. In the full product he gets an invite and joins by saying yes.</p>
              <div className="add">
                <input className="text" value={adding.name} onChange={(e) => setAdding({ ...adding, name: e.target.value, done: "" })} placeholder="Name" aria-label="His name" />
                <input className="text" inputMode="numeric" value={adding.phone} onChange={(e) => setAdding({ ...adding, phone: e.target.value.replace(/\D/g, "").slice(0, 10), done: "" })} placeholder="10-digit number" aria-label="His phone number" />
                <select value={adding.trade} onChange={(e) => setAdding({ ...adding, trade: e.target.value })} aria-label="Kind of work">{TRADES.map((t) => <option key={t}>{t}</option>)}</select>
                <select value={adding.area} onChange={(e) => setAdding({ ...adding, area: e.target.value })} aria-label="Area">{AREAS.map((a) => <option key={a}>{a}</option>)}</select>
                <button type="button" className="pk-btn" onClick={addWorker} disabled={!adding.name.trim() || adding.phone.length !== 10}>Add</button>
              </div>
              {adding.done && <p className="hint"><b>{adding.done}</b></p>}
            </section>
          </div>
        </section>
      )}

      {stage === "check" && check && (
        <section className="app__step">
          <p className="app__you">You said: &ldquo;{check.need.need}&rdquo;</p>
          <h1>Did I get it right?</h1>
          <Said line={check.line} onHear={() => voice.speak(check.line)} />
          <dl className="chips"><div><dt>Work</dt><dd>{check.need.trade}</dd></div><div><dt>When</dt><dd>{check.need.when}</dd></div><div><dt>Where</dt><dd>{check.need.area}{near && check.need.area !== "Near you" ? " (near you)" : ""}</dd></div></dl>
          {!near && !AREAS.some((a) => new RegExp(a, "i").test(check.need.need)) && <button type="button" className="pk-btn pk-btn--quiet" onClick={locate}>Use my location</button>}
          <div className="row">
            <button type="button" className="pk-btn pk-btn--lg pk-btn--yes" onClick={callThem}>Haan, call them</button>
            <button type="button" className="pk-btn pk-btn--lg pk-btn--quiet" onClick={() => setStage("ask")}>Nahin, change it</button>
            {voice.canListen && <button type="button" className="pk-btn pk-btn--lg pk-btn--ink" onClick={hearYes} disabled={voice.listening}>{voice.listening ? "Listening" : "Say haan"}</button>}
          </div>
        </section>
      )}

      {stage === "calls" && asked && (
        <section className="app__step">
          <h1>{allIn ? "Here is what they said" : `Calling ${asked.cards.length} ${asked.ask.trade.toLowerCase()}s`}</h1>
          {allIn ? <Said line={late ?? asked.answers} onHear={() => voice.speak(late ?? asked.answers)} /> : <Said line={asked.calling} />}
          {asked.note && <p className="hint">{asked.note}</p>}
          <ul className="calls">
            {asked.cards.map((c) => {
              const real = c.call.real;
              const answered = real ? real.done : elapsed > c.call.after;
              return (
                <li key={c.id} data-state={answered ? c.call.outcome : "calling"}>
                  <div className="calls__who">
                    <b>{c.name}</b>{real && <span className="pk-chip">Real call</span>}<span>{c.area} · {c.number}</span>
                    {c.google ? <span className="calls__record"><span className="pk-chip">From Google Maps</span> {c.google.rating != null ? `${c.google.rating} on Google, ${c.google.reviews ?? 0} reviews` : "No Google rating yet"}{c.call.km != null ? `, ${c.call.km} km away` : ""}.</span>
                    : <span className="calls__record">{c.hiredBefore ? `You hired him ${c.hiredBefore === 1 ? "once" : c.hiredBefore + " times"}. ` : ""}{c.isNew ? "New here: no track record yet." : `${c.jobs} jobs, ${c.repeat} customers hired him again, on time in ${c.onTime}.`} <a href={`/p?id=${c.id}`} target="_blank" rel="noreferrer">His record</a></span>}
                    {real?.test && <small>Test mode: your own phone rings in place of this shop.</small>}
                  </div>
                  <div className="calls__said">
                    <span className="pk-chip" data-outcome={answered ? c.call.outcome : "calling"}>{answered ? OUTCOME[c.call.outcome] : real ? "Ringing (real call)" : "Ringing"}</span>
                    {answered && c.call.said && <q>{c.call.said}</q>}
                    {answered && !real && c.call.outcome === "none" && <small>Rang out. One more try in ten minutes, then he is left alone.</small>}
                    {answered && !real && c.call.outcome === "unclear" && <small>That means &ldquo;I&apos;ll have to see&rdquo;. No price is guessed from it.</small>}
                    {answered && real && c.call.outcome === "unclear" && <small>No clear yes and price on the call, so no price is guessed.</small>}
                    {answered && c.call.outcome === "free" && <button type="button" className="pk-btn" onClick={() => hire(c.id)}>Hire {c.name}: {rupees(c.call.price ?? 0)}, {c.call.when}</button>}
                  </div>
                  {real?.done && (real.lines?.length || real.id) && (
                    <div className="calls__real">
                      {real.lines?.map((l, i) => <p key={i}><b>{l.role === "agent" ? "AI" : c.name}:</b> {l.text}</p>)}
                      {real.id && <audio controls preload="none" src={`/api/call-audio?id=${encodeURIComponent(real.id)}`} />}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <details className="script"><summary>What the AI says when it rings a worker</summary><Said line={asked.intro} onHear={() => voice.speak(asked.intro)} /><p className="hint">It says it is an AI in the first line, says the call is recorded, asks three things and hangs up inside 45 seconds. Workers who say &ldquo;don&apos;t call again&rdquo; are never called again.</p></details>
          <button type="button" className="pk-btn pk-btn--quiet" onClick={startOver}>Start over</button>
        </section>
      )}

      {stage === "deal" && deal && (
        <section className="app__step">
          {deal.state.step === "offered" && link && (
            <div className="handover">
              <h2>Now {deal.worker.name} has to say yes</h2>
              <p>Open this link on a second phone, or in another tab. It is what {deal.worker.name} would get: he hears the deal and says haan. Until he does, neither of you sees the other&apos;s number.</p>
              <div className="row">
                <input className="text" readOnly value={link} aria-label="The worker's link" onFocus={(e) => e.target.select()} />
                <button type="button" className="pk-btn" onClick={() => navigator.clipboard?.writeText(link).then(() => setCopied(true))}>{copied ? "Copied" : "Copy"}</button>
                <a className="pk-btn pk-btn--quiet" href={`https://wa.me/?text=${encodeURIComponent(`hire: ek kaam hai, haan bolne ke liye kholiye ${link}`)}`} target="_blank" rel="noreferrer">Send on WhatsApp</a>
                <a className="pk-btn pk-btn--ink" href={link} target="_blank" rel="noreferrer">Open his screen</a>
              </div>
            </div>
          )}
          <DealPanel deal={deal} send={send} />
          <div className="row">
            <button type="button" className="pk-btn pk-btn--quiet" onClick={startOver}>Back to the start</button>
            <a className="pk-btn pk-btn--quiet" href={`/p?id=${deal.worker.id}`} target="_blank" rel="noreferrer">{deal.worker.name}&apos;s record</a>
          </div>
        </section>
      )}

      {error && <p className="app__error" role="alert">{error}</p>}
    </div>
  );
}
