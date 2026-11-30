"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { DEFAULT_NEED, tradeFor, tradePlural, WORKERS, type Outcome, type Trade, type Worker } from "@/lib/workers";

export type Phase = "idle" | "calling" | "answered" | "deal";
export type LogEntry = { who: string; text: string };

type Demo = {
  need: string;
  trade: Trade;
  phase: Phase;
  status: Record<string, Outcome>;
  line: string;
  speaking: boolean;
  listening: boolean;
  picked: Worker | null;
  stamps: number;
  dealTitle: string;
  log: LogEntry[];
  reduced: boolean;
  setNeed: (text: string) => void;
  typeIn: (text: string, fromMic?: boolean) => void;
  call: () => void;
  pick: (id: string) => void;
  reset: () => void;
  goToDemo: (run: boolean) => void;
};

const IDLE_LINE = "This is an example call. Type your own request and press Call workers to hear it play out.";
const idleStatus = () => Object.fromEntries(WORKERS.map((w) => [w.id, "idle" as Outcome]));
const DemoContext = createContext<Demo | null>(null);

export function useDemo(): Demo {
  const demo = useContext(DemoContext);
  if (!demo) throw new Error("useDemo must be used inside DemoProvider");
  return demo;
}

function subscribeMotion(onChange: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribeMotion, () => window.matchMedia("(prefers-reduced-motion: reduce)").matches, () => false);
}

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const reduced = usePrefersReducedMotion();
  const [need, setNeedState] = useState(DEFAULT_NEED);
  const [phase, setPhase] = useState<Phase>("idle");
  const [status, setStatus] = useState<Record<string, Outcome>>(idleStatus);
  const [line, setLine] = useState(IDLE_LINE);
  const [speaking, setSpeaking] = useState(false);
  const [listening, setListening] = useState(false);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [stamps, setStamps] = useState(0);
  const [dealTitle, setDealTitle] = useState("");
  const [log, setLog] = useState<LogEntry[]>([]);

  const timers = useRef<number[]>([]);
  const typing = useRef<number | null>(null);
  const speakTimer = useRef<number | null>(null);
  const needRef = useRef(need);
  const phaseRef = useRef<Phase>(phase);

  const later = useCallback((ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, reduced ? Math.min(ms, 60) : ms));
  }, [reduced]);

  const clearTimers = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  }, []);

  const say = useCallback((text: string) => {
    setLine(text);
    setSpeaking(true);
    if (speakTimer.current) window.clearTimeout(speakTimer.current);
    speakTimer.current = window.setTimeout(() => setSpeaking(false), Math.min(4200, 900 + text.length * 45));
  }, []);

  const toIdle = useCallback(() => {
    clearTimers();
    phaseRef.current = "idle";
    setPhase("idle");
    setStatus(idleStatus());
    setPickedId(null);
    setStamps(0);
    setLog([]);
    setLine(IDLE_LINE);
    setSpeaking(false);
  }, [clearTimers]);

  const setNeed = useCallback((text: string) => {
    needRef.current = text;
    setNeedState(text);
    if (phaseRef.current !== "calling" && phaseRef.current !== "idle") toIdle();
  }, [toIdle]);

  const call = useCallback(() => {
    if (phaseRef.current === "calling") return;
    clearTimers();
    const work = needRef.current.trim() || DEFAULT_NEED;
    const trade = tradeFor(work);
    phaseRef.current = "calling";
    setPhase("calling");
    setPickedId(null);
    setStamps(0);
    setLog([]);
    setStatus(Object.fromEntries(WORKERS.map((w) => [w.id, "calling" as Outcome])));
    say(`"${work}." Ringing five ${tradePlural(trade)} near you.`);
    WORKERS.forEach((w) => later(w.answersAfter, () => setStatus((s) => ({ ...s, [w.id]: w.result }))));
    later(4900, () => {
      phaseRef.current = "answered";
      setPhase("answered");
      say("Do log free hain. Ramesh aaj 6 baje aa sakta hai, visit charge 300. Kisko bulayein?");
    });
  }, [clearTimers, later, say]);

  const pick = useCallback((id: string) => {
    const w = WORKERS.find((x) => x.id === id);
    if (!w) return;
    clearTimers();
    const work = needRef.current.trim() || DEFAULT_NEED;
    phaseRef.current = "deal";
    setPhase("deal");
    setPickedId(id);
    setStamps(0);
    setDealTitle("Waiting for two haans");
    setLog([{ who: "The AI reads the deal to both of you", text: `"${work}. ${w.whenLong}. Visit charge ${(w.price ?? "").replace("₹", "")} rupaye."` }]);
    say(`${w.name} ko bula rahi hoon. Pehle deal sun lijiye.`);
    later(1700, () => { setStamps(1); setLog((l) => [...l, { who: "You", text: '"Haan."' }]); });
    later(3000, () => { setStamps(2); setLog((l) => [...l, { who: w.name, text: '"Haan, aa jaunga."' }]); });
    later(3700, () => {
      setDealTitle("Done. Same slip, both pockets.");
      setLog((l) => [...l, { who: "Now", text: `You can see each other's number, and both of you get a reminder before ${w.when}.` }]);
      say(`Deal ho gayi. ${w.name} ${w.when} tak aa jayega.`);
    });
  }, [clearTimers, later, say]);

  const typeIn = useCallback((text: string, fromMic = false) => {
    if (typing.current) window.clearInterval(typing.current);
    toIdle();
    if (reduced) { setNeed(text); return; }
    setListening(fromMic);
    let i = 0;
    setNeed("");
    typing.current = window.setInterval(() => {
      i += 1;
      setNeed(text.slice(0, i));
      if (i >= text.length && typing.current) { window.clearInterval(typing.current); typing.current = null; setListening(false); }
    }, 38);
  }, [reduced, setNeed, toIdle]);

  const goToDemo = useCallback((run: boolean) => {
    document.getElementById(run ? "call" : "try")?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: run ? "center" : "start" });
    window.setTimeout(() => {
      if (run) call();
      else document.getElementById("say")?.focus({ preventScroll: true });
    }, reduced ? 0 : 700);
  }, [call, reduced]);

  useEffect(() => () => {
    clearTimers();
    if (typing.current) window.clearInterval(typing.current);
    if (speakTimer.current) window.clearTimeout(speakTimer.current);
  }, [clearTimers]);

  const value = useMemo<Demo>(() => ({
    need, trade: tradeFor(need.trim() || DEFAULT_NEED), phase, status, line, speaking, listening,
    picked: WORKERS.find((w) => w.id === pickedId) ?? null, stamps, dealTitle, log, reduced,
    setNeed, typeIn, call, pick, reset: toIdle, goToDemo,
  }), [need, phase, status, line, speaking, listening, pickedId, stamps, dealTitle, log, reduced, setNeed, typeIn, call, pick, toIdle, goToDemo]);

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}
