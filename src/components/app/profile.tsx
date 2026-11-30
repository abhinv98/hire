"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { rupees, type Profile } from "@/lib/engine";
import { api } from "./voice";

type Page = Omit<Profile, "worker"> & { worker: { id: string; name: string; area: string; trades?: string[]; joined: string; added?: boolean; number: string } };

const month = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("en-IN", { month: "long", year: "numeric" }) : "");
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/**
 * A worker's public page. It is built from his finished jobs and from nothing else: there are no stars to give and
 * nothing he can type in. It says what happened, and lets the reader judge.
 */
export function WorkerProfile() {
  const [page, setPage] = useState<Page | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id") ?? "";
    api<Page>(`worker?id=${encodeURIComponent(id)}`).then(setPage).catch((e: Error) => setError(e.message));
  }, []);

  if (!page) return <div className="app"><section className="app__step"><h1>{error ? "No such worker" : "Opening the record"}</h1>{error && <p className="app__error">{error}</p>}</section></div>;
  const w = page.worker;
  return (
    <div className="app app--profile">
      <header className="app__bar">
        <Link className="logo" href="/" aria-label="hire, the front page"><span className="logo__hi">hi</span><span className="logo__re">re</span></Link>
        <a className="pk-btn pk-btn--quiet" href="/app">Open the app</a>
      </header>
      <section className="app__step">
        <p className="app__you">{w.trades?.join(", ")} · {w.area} · {w.number}</p>
        <h1>{w.name}</h1>
        {page.isNew ? (
          <p className="profile__new"><b>New here.</b> {page.jobs ? `${page.jobs} finished ${page.jobs === 1 ? "job is" : "jobs are"} on record, but that is not yet a track record.` : "No finished jobs on record yet."}</p>
        ) : (
          <ul className="facts">
            <li><b>{page.jobs}</b> jobs since {month(page.since)}</li>
            <li><b>{page.customers}</b> different customers in <b>{page.areas}</b> areas</li>
            <li><b>{page.repeat}</b> customers hired him again</li>
            <li>Came on time in <b>{page.onTime}</b> of {page.jobs} jobs</li>
            <li><b>{page.references.length}</b> spoken {page.references.length === 1 ? "reference" : "references"}</li>
            <li><b>{page.flags.length}</b> {page.flags.length === 1 ? "complaint" : "complaints"}{page.flags.length ? ", with his reply" : ""}</li>
          </ul>
        )}
        {page.why.length > 0 && (
          <div className="box box--plain">
            <h2>How this record is weighed</h2>
            <ul className="why">{page.why.map((line) => <li key={line}>{line}</li>)}</ul>
            <p className="hint">Jobs as said: {page.jobs}. Jobs that count after weighing: {page.counted}. The order workers are called in uses the second number.</p>
          </div>
        )}

        {page.menu.length > 0 && (
          <div className="box box--plain">
            <h2>What he has done, and what he charged</h2>
            <table className="menu">
              <thead><tr><th>Work</th><th>Charged</th><th>Jobs</th><th>Last</th></tr></thead>
              <tbody>{page.menu.map((row) => <tr key={row.work}><td>{row.work}</td><td>{row.low === row.high ? rupees(row.low) : `${rupees(row.low)} to ${rupees(row.high)}`}</td><td>{row.jobs}</td><td>{day(row.last)}</td></tr>)}</tbody>
            </table>
            <p className="hint">These are past prices with their dates, not a rate card. A new job starts from what he says today.</p>
          </div>
        )}

        {page.references.length > 0 && (
          <div className="box box--plain">
            <h2>What customers said</h2>
            <ul className="quotes">{page.references.map((r) => <li key={r.dealId}><q>{r.said}</q>{r.clip && <audio controls preload="none" src={`/api/clip?id=${r.clip}`} />}<small>{day(r.at)}</small></li>)}</ul>
          </div>
        )}
        {page.flags.length > 0 && (
          <div className="box box--plain">
            <h2>Complaints, and his reply</h2>
            <ul className="quotes">{page.flags.map((f) => <li key={f.dealId}><q>{f.said}</q>{f.reply ? <p><b>{w.name}:</b> <q>{f.reply}</q></p> : <p className="hint">No reply yet.</p>}<small>{day(f.at)}</small></li>)}</ul>
            <p className="hint">Only a customer of a finished job can flag it. hire does not take sides.</p>
          </div>
        )}
        <p className="hint">This page belongs to {w.name}. He can share its link or print it, and it goes with him to a new area. The people and jobs in this build are sample data.</p>
      </section>
    </div>
  );
}
