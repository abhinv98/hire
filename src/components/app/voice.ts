"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Lang } from "@/lib/engine";
import { LANGS, type Line } from "@/lib/words";

/**
 * Voice in and out, using what the browser already has: speech recognition to hear a sentence, speech synthesis
 * to say a line, and the microphone recorder for a clip. No key and no account. Where a browser has no speech
 * recognition (Firefox, some phones) the text box does the same job, which is also where Wispr Flow dictates.
 */

type Recognition = { lang: string; interimResults: boolean; maxAlternatives: number; start(): void; stop(): void; onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: ((event: { error: string }) => void) | null; onend: (() => void) | null };

export async function api<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/${path}`, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({ error: "The server did not answer." }));
  if (!response.ok) throw new Error(data.error ?? "Something went wrong.");
  return data as T;
}

export function useVoice(lang: Lang) {
  const speech = LANGS.find((l) => l.id === lang)?.speech ?? "hi-IN";
  const [listening, setListening] = useState(false);
  const [canListen, setCanListen] = useState(false);
  const active = useRef<Recognition | null>(null);

  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    const has = Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
    const later = window.setTimeout(() => setCanListen(has), 0);
    return () => {
      window.clearTimeout(later);
      window.speechSynthesis?.cancel();
      active.current?.stop();
    };
  }, []);

  /** Say a line aloud in the chosen language. Silent where the browser has no voice for it. */
  const speak = useCallback((line: Line | string) => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(typeof line === "string" ? line : line.text);
    utterance.lang = speech;
    utterance.rate = 0.95;
    const voice = synth.getVoices().find((v) => v.lang.replace("_", "-").toLowerCase().startsWith(speech.slice(0, 2)));
    if (voice) utterance.voice = voice;
    synth.speak(utterance);
  }, [speech]);

  /** Hear one sentence. Resolves with what was heard, or with "" if nothing was. */
  const listen = useCallback(() => new Promise<string>((resolve) => {
    const w = window as unknown as Record<string, new () => Recognition>;
    const Maker = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Maker) return resolve("");
    window.speechSynthesis?.cancel();
    const recognition = new Maker();
    let heard = "";
    recognition.lang = speech;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => { heard = event.results[0]?.[0]?.transcript ?? ""; };
    recognition.onerror = () => { heard = ""; };
    recognition.onend = () => { active.current = null; setListening(false); resolve(heard.trim()); };
    active.current = recognition;
    setListening(true);
    try { recognition.start(); } catch { setListening(false); resolve(""); }
  }), [speech]);

  return { speak, listen, listening, canListen };
}

/** Records the microphone until stop() is called, uploads the clip and gives back its id. */
export function useClip() {
  const [recording, setRecording] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const done = useRef<((id: string | null) => void) | null>(null);

  const start = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: Blob[] = [];
      const rec = new MediaRecorder(stream);
      rec.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      rec.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        setRecording(false);
        try {
          const response = await fetch("/api/clip", { method: "POST", body: new Blob(chunks, { type: "audio/webm" }) });
          const data = await response.json();
          done.current?.(response.ok ? data.id : null);
        } catch { done.current?.(null); }
      };
      recorder.current = rec;
      rec.start();
      setRecording(true);
      return true;
    } catch {
      return false;
    }
  }, []);

  const stop = useCallback(() => new Promise<string | null>((resolve) => {
    done.current = resolve;
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
    else resolve(null);
  }), []);

  return { start, stop, recording };
}
