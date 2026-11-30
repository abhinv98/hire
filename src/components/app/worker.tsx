"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Action } from "@/lib/engine";
import { DealPanel, type DealView } from "./deal";
import { api } from "./voice";

/**
 * The worker's side of one deal, opened from the link he is sent. It asks nothing of him but to listen and say
 * yes or no: no sign-up, no app, no typing. Whoever holds the link acts as the worker.
 */
export function Worker() {
  const [token, setToken] = useState("");
  const [deal, setDeal] = useState<DealView | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("t") ?? "";
    let stopped = false;
    const load = () => api<DealView>(`deal?token=${encodeURIComponent(t)}`).then((d) => { if (!stopped) { setToken(t); setDeal(d); } }).catch((e: Error) => { if (!stopped) setError(e.message); });
    load();
    const timer = window.setInterval(load, 1500);
    return () => { stopped = true; window.clearInterval(timer); };
  }, []);

  const send = async (action: Action) => {
    try {
      setDeal(await api<DealView>("act", { token, action }));
      return null;
    } catch (e) { return e instanceof Error ? e.message : "That did not work."; }
  };

  return (
    <div className="app app--worker">
      <header className="app__bar">
        <Link className="logo" href="/" aria-label="hire, the front page"><span className="logo__hi">hi</span><span className="logo__re">re</span></Link>
        <span className="app__lang"><span>The worker&apos;s phone</span></span>
      </header>
      <p className="app__demo">A demo build. This screen is what the worker gets by link. In the full product the same thing happens on an ordinary phone call.</p>
      {deal ? (
        <section className="app__step">
          <h1>{deal.worker.name}, a job for you</h1>
          <DealPanel deal={deal} send={send} />
          <a className="pk-btn pk-btn--quiet" href={`/p?id=${deal.worker.id}`}>Your record, as customers see it</a>
        </section>
      ) : (
        <section className="app__step"><h1>{error ? "This link does not open a job" : "Opening the job"}</h1>{error && <p className="app__error" role="alert">{error}</p>}</section>
      )}
    </div>
  );
}
