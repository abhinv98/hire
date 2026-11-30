"use client";

import { useState } from "react";
import { rupees, type Action, type Entry, type Lang, type Side, type State } from "@/lib/engine";
import { isNo, isYes, phrase as newPhrase, type Line } from "@/lib/words";
import { useClip, useVoice } from "./voice";

/** A deal as the server shows it to one side. */
export type DealView = {
  id: string; as: Side; work: string; trade: string; when: string; area: string; lang: Lang; token?: string;
  entries: Entry[]; state: State; intact: boolean;
  worker: { id: string; name: string; area: string; phone: string };
  customer: { name: string; phone: string; record: { jobs: number; paidAsAgreed: number } };
  address: string | null; read: Line;
};

const KIND: Record<Entry["kind"], string> = {
  offered: "Offered", confirmed: "Worker said yes", declined: "Worker said no", late: "Running late",
  "revise-asked": "New price asked", revised: "New price agreed", "revise-refused": "New price refused",
  "pay-claimed": "Payment", "pay-confirmed": "Payment confirmed", "pay-denied": "Payment not agreed",
  done: "Work done", reference: "Reference", flag: "Complaint", "flag-reply": "Worker's reply",
  cancelled: "Cancelled", "no-show": "Did not come", reopened: "Reopened",
};

const clock = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** A line in the chosen language with its English meaning under it, and a button to hear it. */
export function Said({ line, onHear }: { line: Line; onHear?: () => void }) {
  return (
    <p className="said">
      <span lang={line.text === line.en ? undefined : "hi"}>{line.text}</span>
      {line.text !== line.en && <small>{line.en}</small>}
      {onHear && <button type="button" className="said__hear" onClick={onHear} aria-label="Hear this">Hear it</button>}
    </p>
  );
}

function headline(deal: DealView): string {
  const s = deal.state, me = deal.as;
  if (s.step === "offered") return me === "customer" ? `Waiting for ${deal.worker.name} to say yes` : "A customer wants you for this job";
  if (s.step === "declined") return me === "customer" ? `${deal.worker.name} said no` : "You said no to this job";
  if (s.step === "cancelled") return "This job was cancelled";
  if (s.step === "no-show") return me === "customer" ? `${deal.worker.name} did not come` : "The customer says you did not come";
  if (s.step === "closed") return "Closed. Paid in full.";
  if (s.step === "done") return `Work done. ${rupees(s.balance)} still to be paid.`;
  if (s.doneBy.worker !== s.doneBy.customer) return s.doneBy[me] ? "Waiting for the other side to say the work is done" : "The other side says the work is done. Is it?";
  return "Agreed. Both said yes.";
}

/**
 * One deal, for whichever side is looking at it: what was agreed, what can be said next, and the full list of what
 * has been said so far. Every button here adds an entry; nothing is edited.
 */
export function DealPanel({ deal, send }: { deal: DealView; send: (action: Action) => Promise<string | null> }) {
  const voice = useVoice(deal.lang);
  const clip = useClip();
  const s = deal.state, me = deal.as, worker = me === "worker";
  const [amount, setAmount] = useState("");
  const [words, setWords] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<"" | "price" | "reference" | "flag" | "reopen" | "reply">("");
  const [phrase, setPhrase] = useState("");
  const live = s.step === "confirmed" || s.step === "done";

  const go = async (action: Action) => {
    setBusy(true);
    const problem = await send(action);
    setBusy(false);
    setError(problem ?? "");
    if (!problem) { setOpen(""); setWords(""); setAmount(""); }
  };
  /** Hear a yes or a no instead of pressing the button. */
  const answer = async (yes: Action, no: Action) => {
    const heard = await voice.listen();
    if (isYes(heard)) await go(yes);
    else if (isNo(heard)) await go(no);
    else setError(heard ? `I heard "${heard}". Say haan or nahin, or use the buttons.` : "I did not hear anything. Use the buttons.");
  };
  const withClip = async (make: (clipId?: string) => Action) => {
    const id = clip.recording ? await clip.stop() : null;
    await go(make(id ?? undefined));
  };
  const number = Number(amount || s.balance || s.price);
  const pending = s.payments.filter((p) => p.status === "claimed");

  return (
    <div className="deal-panel">
      <header className="deal-panel__head">
        <p className="deal-panel__step" data-step={s.step}>{headline(deal)}</p>
        <div className="yeses" aria-label="Who has said yes">
          <span className="yes" data-on><b lang="hi">हाँ</b><small>{deal.customer.name}</small></span>
          <span className="yes" data-on={s.step !== "offered" && s.step !== "declined" ? true : undefined}><b lang="hi">हाँ</b><small>{deal.worker.name}</small></span>
        </div>
      </header>

      <dl className="deal-panel__facts">
        <div className="wide"><dt>The work</dt><dd>{deal.work}</dd></div>
        <div><dt>When</dt><dd>{deal.when}{s.late ? ` (running ${s.late} min late)` : ""}</dd></div>
        <div><dt>{worker ? "Customer" : "Worker"}</dt><dd>{worker ? deal.customer.name : `${deal.worker.name}, ${deal.trade}`}</dd></div>
        <div><dt>Agreed price</dt><dd className="big">{rupees(s.price)}</dd></div>
        <div><dt>Paid and confirmed</dt><dd className="big">{rupees(s.paid)}</dd></div>
        <div className="wide"><dt>{worker ? "Customer's number and address" : "Worker's number"}</dt><dd>{worker ? `${deal.customer.phone}${deal.address ? `, ${deal.address}` : ""}` : deal.worker.phone}{!deal.address && <small> Hidden until both have said yes.</small>}</dd></div>
        {worker && <div className="wide"><dt>This customer&apos;s record</dt><dd>Paid as agreed in {deal.customer.record.paidAsAgreed} of {deal.customer.record.jobs} finished jobs.</dd></div>}
      </dl>

      {s.step === "offered" && worker && (
        <div className="deal-panel__ask">
          <Said line={deal.read} onHear={() => voice.speak(deal.read)} />
          <div className="row">
            <button type="button" className="pk-btn pk-btn--lg pk-btn--yes" disabled={busy} onClick={() => go({ do: "confirm" })}>Haan (yes)</button>
            <button type="button" className="pk-btn pk-btn--lg pk-btn--quiet" disabled={busy} onClick={() => go({ do: "decline" })}>Nahin (no)</button>
            {voice.canListen && <button type="button" className="pk-btn pk-btn--lg pk-btn--ink" disabled={busy || voice.listening} onClick={() => answer({ do: "confirm" }, { do: "decline" })}>{voice.listening ? "Listening" : "Say it"}</button>}
          </div>
        </div>
      )}

      {s.asked && (
        <div className="deal-panel__ask">
          <p className="deal-panel__note"><b>{deal.worker.name} asks for {rupees(s.asked.amount)}</b> in place of {rupees(s.price)}. He said: &ldquo;{s.asked.said}&rdquo;</p>
          {worker ? <p className="hint">Waiting for the customer. The new price counts only if they say yes.</p> : (
            <div className="row">
              <button type="button" className="pk-btn pk-btn--yes" disabled={busy} onClick={() => go({ do: "accept-revise" })}>Haan, {rupees(s.asked.amount)}</button>
              <button type="button" className="pk-btn pk-btn--quiet" disabled={busy} onClick={() => go({ do: "refuse-revise" })}>Nahin, keep {rupees(s.price)}</button>
              {voice.canListen && <button type="button" className="pk-btn pk-btn--ink" disabled={busy || voice.listening} onClick={() => answer({ do: "accept-revise" }, { do: "refuse-revise" })}>{voice.listening ? "Listening" : "Say it"}</button>}
            </div>
          )}
        </div>
      )}

      {worker && pending.map((p) => (
        <div className="deal-panel__ask" key={p.n}>
          <p className="deal-panel__note"><b>The customer says they paid {rupees(p.amount)}</b> by {p.method === "upi" ? "UPI" : "cash"}. Did you get it?</p>
          <div className="row">
            <button type="button" className="pk-btn pk-btn--yes" disabled={busy} onClick={() => go({ do: "confirm-pay", ref: p.n })}>Haan, mila (yes, received)</button>
            <button type="button" className="pk-btn pk-btn--quiet" disabled={busy} onClick={() => go({ do: "deny-pay", ref: p.n })}>Nahin mila (not received)</button>
          </div>
        </div>
      ))}

      {live && (
        <div className="deal-panel__do">
          {s.balance > 0 && (
            <div className="row">
              <label className="field"><span>₹</span><input inputMode="numeric" value={amount} placeholder={String(s.balance)} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} aria-label="Amount in rupees" /></label>
              <button type="button" className="pk-btn" disabled={busy} onClick={() => go({ do: "pay", amount: number, method: "cash" })}>{worker ? "I got this in cash" : "I paid this in cash"}</button>
              <button type="button" className="pk-btn pk-btn--quiet" disabled={busy} onClick={() => go({ do: "pay", amount: number, method: "upi" })}>{worker ? "Got it by UPI" : "Paid by UPI"}</button>
            </div>
          )}
          {!worker && s.balance > 0 && <p className="hint">A payment counts once {deal.worker.name} confirms it. <a href={`upi://pay?pn=${encodeURIComponent(deal.worker.name)}&am=${number}&cu=INR&tn=${encodeURIComponent("hire " + deal.id)}`}>Open a UPI app</a> (sample link: no real account behind it).</p>}
          <div className="row">
            {!s.doneBy[me] && <button type="button" className="pk-btn pk-btn--ink" disabled={busy || !!s.asked} onClick={() => go({ do: "done" })}>The work is done</button>}
            {worker && s.step === "confirmed" && !s.doneBy.worker && <>
              <button type="button" className="pk-btn pk-btn--quiet" disabled={busy} onClick={() => go({ do: "late", minutes: 30 })}>Running 30 min late</button>
              <button type="button" className="pk-btn pk-btn--quiet" disabled={busy || !!s.asked} onClick={() => setOpen(open === "price" ? "" : "price")}>The job is bigger: new price</button>
            </>}
            {!worker && s.step === "confirmed" && !s.doneBy.worker && <button type="button" className="pk-btn pk-btn--quiet" disabled={busy} onClick={() => go({ do: "no-show" })}>He did not come</button>}
            {s.step === "confirmed" && !s.doneBy.customer && !s.doneBy.worker && <button type="button" className="pk-btn pk-btn--quiet" disabled={busy} onClick={() => go({ do: "cancel", said: worker ? "Worker cancelled." : "Customer cancelled." })}>Cancel the job</button>}
          </div>
          {open === "price" && (
            <div className="deal-panel__form">
              <label className="field"><span>₹</span><input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} placeholder="New price" aria-label="New price in rupees" /></label>
              <input className="text" value={words} onChange={(e) => setWords(e.target.value)} placeholder="Why, in your words (for example: gas bhi bharni padegi)" aria-label="The reason" />
              <button type="button" className="pk-btn" disabled={busy || !amount || !words.trim()} onClick={() => go({ do: "revise", amount: Number(amount), said: words.trim() })}>Ask the customer</button>
            </div>
          )}
        </div>
      )}

      {!worker && (s.step === "done" || s.step === "closed") && (
        <div className="deal-panel__do">
          <div className="row">
            {!s.hasReference && <button type="button" className="pk-btn pk-btn--quiet" onClick={() => { setOpen(open === "reference" ? "" : "reference"); setPhrase(newPhrase()); }}>Give a spoken reference</button>}
            <button type="button" className="pk-btn pk-btn--quiet" onClick={() => setOpen(open === "flag" ? "" : "flag")}>Flag a problem with this job</button>
            <button type="button" className="pk-btn pk-btn--quiet" onClick={() => setOpen(open === "reopen" ? "" : "reopen")}>Reopen it</button>
          </div>
          {open !== "" && open !== "price" && open !== "reply" && (
            <div className="deal-panel__form">
              {open === "reference" && <p className="hint">Say these two words first, so a prepared clip cannot be played in: <b>&ldquo;{phrase}&rdquo;</b>. Then say what you want others to know.</p>}
              <div className="row">
                {open !== "reopen" && <button type="button" className="pk-btn pk-btn--ink" onClick={() => (clip.recording ? clip.stop() : clip.start().then((ok) => !ok && setError("The microphone is not available. Type it instead.")))}>{clip.recording ? "Recording. Tap to pause" : "Record your voice"}</button>}
                <input className="text" value={words} onChange={(e) => setWords(e.target.value)} placeholder={open === "reference" ? "What you said, in a line" : open === "flag" ? "What went wrong" : "What is wrong now"} aria-label="In your words" />
                <button type="button" className="pk-btn" disabled={busy || !words.trim()} onClick={() => (open === "reopen" ? go({ do: "reopen", said: words.trim() }) : withClip((id) => (open === "reference" ? { do: "reference", said: words.trim(), clip: id, phrase } : { do: "flag", said: words.trim(), clip: id })))}>Add it to the record</button>
              </div>
            </div>
          )}
        </div>
      )}

      {worker && s.openFlag && !deal.entries.some((e) => e.kind === "flag-reply") && (
        <div className="deal-panel__form">
          <p className="deal-panel__note"><b>The customer flagged this job.</b> Your reply sits next to it on your page.</p>
          <div className="row">
            <input className="text" value={words} onChange={(e) => setWords(e.target.value)} placeholder="Your side, in a line" aria-label="Your reply" />
            <button type="button" className="pk-btn" disabled={busy || !words.trim()} onClick={() => go({ do: "reply", said: words.trim() })}>Add my reply</button>
          </div>
        </div>
      )}

      {error && <p className="deal-panel__error" role="alert">{error}</p>}

      <section className="record-list" aria-label="Everything said in this deal">
        <h3>The record <small>{deal.intact ? "Sealed: nothing has been changed" : "Warning: an entry has been changed"}</small></h3>
        <ol>
          {deal.entries.map((e) => (
            <li key={e.n} data-by={e.by}>
              <span className="record-list__who">{e.by === "customer" ? deal.customer.name : e.by === "worker" ? deal.worker.name : "hire"}</span>
              <span className="record-list__what"><b>{e.kind === "pay-claimed" ? (e.by === "worker" ? "Payment received" : "Payment said") : KIND[e.kind]}</b>{e.amount ? ` ${rupees(e.amount)}` : ""} &ldquo;{e.said}&rdquo;{e.clip && <audio controls preload="none" src={`/api/clip?id=${e.clip}`} />}</span>
              <span className="record-list__when">{clock(e.at)}<code title="Each entry is sealed against the one before it">{e.seal.slice(0, 8)}</code></span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
