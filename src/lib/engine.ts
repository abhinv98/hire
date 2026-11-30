/**
 * The product's rules, with no framework and no storage in them, so they can be tested on their own
 * (node --test src/lib/engine.test.ts).
 *
 * A deal is a list of entries that is only ever added to. Each entry says what happened, who said it and when,
 * and is sealed against the entry before it, so a later change to any of them shows. Everything a screen shows
 * about a deal (its step, the agreed price, what has been paid) is worked out from the entries; nothing is typed in.
 * A worker's profile is worked out the same way from his finished deals.
 *
 * This file imports nothing, so the same code runs on the server, in the browser and under the test runner.
 */

export type Lang = "hi" | "mr" | "en";
export type Side = "customer" | "worker";
export type Person = {
  id: string;
  name: string;
  phone: string;
  area: string;
  role: Side;
  joined: string;
  trades?: string[];
  /** What he usually asks just to come and look, in rupees. Used only to script the simulated call. */
  visit?: number;
  /** Added by a tester in this demo, not part of the sample data. */
  added?: boolean;
  /** A real business found on Google Maps (live mode with GOOGLE_PLACES_API_KEY). It has no hire record. */
  google?: { rating?: number; reviews?: number };
  /** A customer's own phone, checked by Twilio, rung in place of the first worker in live mode. Shown only to that customer. */
  verifiedPhone?: string;
};

/* ---------- A visitor's own phone (live mode with Twilio) ---------- */

export const isIndianMobile = (phone: string) => /^\+91[6-9]\d{9}$/.test(phone);

/** Each check makes Twilio call a phone, so: at most ten starts an hour in all, and one per number per ten minutes. */
export function verifyLimit(starts: Array<{ phone: string; at: number }>, phone: string, now: number): string | null {
  const recent = starts.filter((s) => now - s.at < 3_600_000);
  if (recent.length >= 10) return "Ten phone checks have been started in the last hour. Try again later.";
  if (recent.some((s) => s.phone === phone && now - s.at < 600_000)) return "A check call went to this number in the last ten minutes. Wait a little and try again.";
  return null;
}

export type Outcome = "free" | "busy" | "none" | "unclear";
export type Call = {
  workerId: string; outcome: Outcome; price?: number; when?: string; said: string; seconds: number; after: number;
  /** Set only on a real phone call (live mode): the ElevenLabs conversation, when it was placed, and its transcript once done. */
  real?: { id: string; at: string; done: boolean; lines?: Heard[]; test?: boolean };
  /** How far a Google Maps place is from the customer, when the browser gave a location. */
  km?: number;
};
export type Heard = { role: "agent" | "user"; text: string };
export type Ask = { id: string; customerId: string; need: string; trade: string; when: string; area: string; lang: Lang; calls: Call[]; at: string; dealId?: string };

export type Kind =
  | "offered" | "confirmed" | "declined" | "late" | "revise-asked" | "revised" | "revise-refused"
  | "pay-claimed" | "pay-confirmed" | "pay-denied" | "done" | "reference" | "flag" | "flag-reply"
  | "cancelled" | "no-show" | "reopened";
export type Entry = {
  n: number;
  kind: Kind;
  by: Side | "system";
  at: string;
  /** The words, as said or as read back. */
  said: string;
  amount?: number;
  method?: "cash" | "upi";
  minutes?: number;
  /** For pay-confirmed and pay-denied: which claim it answers. For revised: which ask. */
  ref?: number;
  clip?: string;
  phrase?: string;
  prev: string;
  seal: string;
};
export type Deal = {
  id: string;
  /** The secret in the link sent to the worker. Whoever holds it acts as the worker. */
  token: string;
  askId: string;
  customerId: string;
  workerId: string;
  work: string;
  trade: string;
  when: string;
  area: string;
  address: string;
  lang: Lang;
  entries: Entry[];
};

export type Action =
  | { do: "confirm" } | { do: "decline"; said?: string }
  | { do: "late"; minutes: number }
  | { do: "revise"; amount: number; said: string } | { do: "accept-revise" } | { do: "refuse-revise" }
  | { do: "pay"; amount: number; method: "cash" | "upi" } | { do: "confirm-pay"; ref: number } | { do: "deny-pay"; ref: number }
  | { do: "done" }
  | { do: "reference"; said: string; clip?: string; phrase: string }
  | { do: "flag"; said: string; clip?: string } | { do: "reply"; said: string; clip?: string }
  | { do: "cancel"; said: string } | { do: "no-show" } | { do: "reopen"; said: string };

export const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const GENESIS = "0".repeat(16);

const K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

/** SHA-256, written out so the seal needs no library and gives the same answer everywhere. Checked against Node's own in the tests. */
export function sha256(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const padded = new Uint8Array(((bytes.length + 9 + 63) >> 6) << 6);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor((bytes.length * 8) / 2 ** 32));
  view.setUint32(padded.length - 4, (bytes.length * 8) >>> 0);
  const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let i = 0; i < padded.length; i += 64) {
    for (let t = 0; t < 16; t++) w[t] = view.getUint32(i + t * 4);
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
      const s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, last] = h;
    for (let t = 0; t < 64; t++) {
      const t1 = (last + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + w[t]) >>> 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      last = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    [a, b, c, d, e, f, g, last].forEach((value, k) => { h[k] = (h[k] + value) >>> 0; });
  }
  return h.map((value) => value.toString(16).padStart(8, "0")).join("");
}

function sealOf(prev: string, entry: Omit<Entry, "seal">): string {
  const { n, kind, by, at, said, amount, method, minutes, ref, clip, phrase } = entry;
  return sha256(JSON.stringify([prev, n, kind, by, at, said, amount ?? null, method ?? null, minutes ?? null, ref ?? null, clip ?? null, phrase ?? null])).slice(0, 16);
}

function add(deal: Deal, fields: Omit<Entry, "n" | "prev" | "seal">): Entry {
  const prev = deal.entries.at(-1)?.seal ?? GENESIS;
  const open = { ...fields, n: deal.entries.length + 1, prev };
  const entry: Entry = { ...open, seal: sealOf(prev, open) };
  deal.entries.push(entry);
  return entry;
}

/** True when no entry has been changed, removed or reordered since it was written. */
export function intact(deal: Deal): boolean {
  let prev = GENESIS;
  return deal.entries.every((entry, i) => {
    const { seal, ...open } = entry;
    const ok = entry.n === i + 1 && entry.prev === prev && sealOf(prev, open) === seal;
    prev = seal;
    return ok;
  });
}

export type Payment = { n: number; amount: number; method: "cash" | "upi"; by: Side; status: "claimed" | "confirmed" | "not agreed" };
export type Step = "offered" | "confirmed" | "done" | "closed" | "declined" | "cancelled" | "no-show";
export type State = {
  step: Step;
  price: number;
  /** A price change the worker has asked for and the customer has not yet answered. */
  asked?: { n: number; amount: number; said: string };
  payments: Payment[];
  paid: number;
  balance: number;
  doneBy: Record<Side, boolean>;
  late?: number;
  reopened: boolean;
  hasReference: boolean;
  openFlag: boolean;
};

/** Everything about a deal that is worked out from its entries. */
export function stateOf(deal: Deal): State {
  const s: State = { step: "offered", price: 0, payments: [], paid: 0, balance: 0, doneBy: { customer: false, worker: false }, reopened: false, hasReference: false, openFlag: false };
  for (const e of deal.entries) {
    if (e.kind === "offered") s.price = e.amount ?? 0;
    if (e.kind === "confirmed") s.step = "confirmed";
    if (e.kind === "declined") s.step = "declined";
    if (e.kind === "late") s.late = e.minutes;
    if (e.kind === "revise-asked") s.asked = { n: e.n, amount: e.amount ?? 0, said: e.said };
    if (e.kind === "revised") { s.price = s.asked?.amount ?? s.price; s.asked = undefined; }
    if (e.kind === "revise-refused") s.asked = undefined;
    if (e.kind === "pay-claimed") s.payments.push({ n: e.n, amount: e.amount ?? 0, method: e.method ?? "cash", by: e.by as Side, status: e.by === "worker" ? "confirmed" : "claimed" });
    if (e.kind === "pay-confirmed" || e.kind === "pay-denied") {
      const payment = s.payments.find((p) => p.n === e.ref);
      if (payment) payment.status = e.kind === "pay-confirmed" ? "confirmed" : "not agreed";
    }
    if (e.kind === "done") s.doneBy[e.by as Side] = true;
    if (e.kind === "cancelled") s.step = "cancelled";
    if (e.kind === "no-show") s.step = "no-show";
    if (e.kind === "reference") s.hasReference = true;
    if (e.kind === "flag") s.openFlag = true;
    if (e.kind === "reopened") { s.reopened = true; s.doneBy = { customer: false, worker: false }; s.step = "confirmed"; }
  }
  s.paid = s.payments.filter((p) => p.status === "confirmed").reduce((sum, p) => sum + p.amount, 0);
  s.balance = Math.max(0, s.price - s.paid);
  if (s.step === "confirmed" && s.doneBy.customer && s.doneBy.worker) s.step = s.balance === 0 ? "closed" : "done";
  return s;
}

/** The customer picks a worker: the deal is written down as offered, in the words of the call. */
export function offer(fields: Omit<Deal, "entries">, price: number, now: string): Deal {
  const deal: Deal = { ...fields, entries: [] };
  add(deal, { kind: "offered", by: "customer", at: now, said: `${deal.work}. ${deal.when}. ${rupees(price)} to come and look.`, amount: price });
  return deal;
}

const need = (ok: boolean, why: string) => { if (!ok) throw new Error(why); };

/** One thing said by one side. Throws, in plain words, when that cannot be said at this point of the deal. */
export function act(deal: Deal, by: Side, action: Action, now: string): Entry {
  const s = stateOf(deal);
  const live = s.step === "confirmed" || s.step === "done";
  switch (action.do) {
    case "confirm":
      need(by === "worker", "Only the worker can say yes to an offer.");
      need(s.step === "offered", "This offer has already been answered.");
      return add(deal, { kind: "confirmed", by, at: now, said: "Haan." });
    case "decline":
      need(by === "worker" && s.step === "offered", "There is no open offer to turn down.");
      return add(deal, { kind: "declined", by, at: now, said: action.said || "Nahin." });
    case "late":
      need(by === "worker" && s.step === "confirmed", "Only the worker on a confirmed job can say he is running late.");
      need(action.minutes > 0 && action.minutes <= 240, "Say how many minutes, up to four hours.");
      return add(deal, { kind: "late", by, at: now, said: `${action.minutes} minute late hounga.`, minutes: action.minutes });
    case "revise":
      need(by === "worker" && s.step === "confirmed" && !s.doneBy.worker, "A price change is asked by the worker, before the work is marked done.");
      need(action.amount > 0, "Say the new price.");
      need(!s.asked, "The last price change is still waiting for an answer.");
      return add(deal, { kind: "revise-asked", by, at: now, said: action.said, amount: action.amount });
    case "accept-revise":
    case "refuse-revise":
      need(by === "customer" && !!s.asked, "There is no price change waiting for the customer.");
      return add(deal, { kind: action.do === "accept-revise" ? "revised" : "revise-refused", by, at: now, said: action.do === "accept-revise" ? "Haan." : "Nahin.", ref: s.asked!.n });
    case "pay":
      need(live, "Money is recorded on a confirmed job.");
      need(action.amount > 0, "Say how much.");
      return add(deal, { kind: "pay-claimed", by, at: now, said: by === "worker" ? `${rupees(action.amount)} mila.` : `${rupees(action.amount)} diya.`, amount: action.amount, method: action.method });
    case "confirm-pay":
    case "deny-pay": {
      const payment = s.payments.find((p) => p.n === action.ref);
      need(by === "worker", "The person receiving the money confirms it.");
      need(!!payment && payment.status === "claimed", "That payment is not waiting for an answer.");
      return add(deal, { kind: action.do === "confirm-pay" ? "pay-confirmed" : "pay-denied", by, at: now, said: action.do === "confirm-pay" ? "Haan, mila." : "Nahin mila.", ref: action.ref });
    }
    case "done":
      need(live, "Only a confirmed job can be marked done.");
      need(!s.asked, "Answer the price change first.");
      need(!s.doneBy[by], "You have already said the work is done.");
      return add(deal, { kind: "done", by, at: now, said: "Kaam ho gaya." });
    case "reference":
      need(by === "customer" && (s.step === "done" || s.step === "closed"), "A reference is given by the customer once the work is done.");
      need(!s.hasReference, "This job already has a reference.");
      return add(deal, { kind: "reference", by, at: now, said: action.said, clip: action.clip, phrase: action.phrase });
    case "flag":
      need(by === "customer" && (s.step === "done" || s.step === "closed"), "Only a customer of a finished job can flag it.");
      return add(deal, { kind: "flag", by, at: now, said: action.said, clip: action.clip });
    case "reply":
      need(by === "worker" && s.openFlag, "There is no complaint to answer.");
      return add(deal, { kind: "flag-reply", by, at: now, said: action.said, clip: action.clip });
    case "cancel":
      need(s.step === "offered" || s.step === "confirmed", "This job can no longer be cancelled.");
      return add(deal, { kind: "cancelled", by, at: now, said: action.said || "Cancel." });
    case "no-show":
      need(by === "customer" && s.step === "confirmed" && !s.doneBy.worker, "A no-show is marked by the customer on a confirmed job.");
      return add(deal, { kind: "no-show", by, at: now, said: "Nahin aaya." });
    case "reopen":
      need(by === "customer" && (s.step === "done" || s.step === "closed"), "Only a finished job can be reopened.");
      return add(deal, { kind: "reopened", by, at: now, said: action.said });
  }
}

/* ---------- Understanding a spoken need ---------- */

const TRADES: Array<[RegExp, string]> = [
  [/\bac\b|a\.c|air ?con|thanda|cool|fridge|एसी|ठंडा/i, "AC mechanic"],
  [/nal|tap|leak|pipe|paani|pani|geyser|flush|plumb|नल|पानी|गीज़र/i, "Plumber"],
  [/pankha|fan|switch|spark|light|bijli|wiring|bulb|electric|पंखा|बिजली|लाइट/i, "Electrician"],
  [/paint|rang|deewar|wall|पेंट|रंग|दीवार/i, "Painter"],
  [/darwaza|door|almari|furniture|wood|table|khidki|carpent|दरवाज़ा|दरवाजा|अलमारी/i, "Carpenter"],
  [/kapde|silai|tailor|blouse|pant|कपड़े|सिलाई/i, "Tailor"],
];
export const AREAS = ["Kamothe", "Kharghar", "Panvel", "Kalamboli", "Belapur", "Nerul", "Vashi", "Seawoods"];
/** Every kind of work a request can be, so the server can refuse anything else before a real call is placed. */
export const TRADE_NAMES = [...TRADES.map(([, trade]) => trade), "Handyman"];

export type Need = { need: string; trade: string; when: string; area: string };
export type Spot = { lat: number; lng: number };

/** Roughly the middle of each area the sample workers live in. */
const AREA_AT: Record<string, Spot> = {
  Kamothe: { lat: 19.0196, lng: 73.0975 }, Kharghar: { lat: 19.0473, lng: 73.0699 }, Panvel: { lat: 18.9894, lng: 73.1175 },
  Kalamboli: { lat: 19.0236, lng: 73.1006 }, Belapur: { lat: 19.0235, lng: 73.0405 },
};

/** Straight-line distance in kilometres. */
export function kmBetween(a: Spot, b: Spot): number {
  const rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 12_742 * Math.asin(Math.sqrt(h));
}

/** The area, of those the workers live in, nearest to where the customer is. */
/** Said in place of an area name when the customer is far from every area the sample workers live in. */
export const NEAR_YOU = "Near you";
export const nearestArea = (at: Spot) => {
  const [name, spot] = Object.entries(AREA_AT).sort(([, a], [, b]) => kmBetween(at, a) - kmBetween(at, b))[0];
  return kmBetween(at, spot) > 25 ? NEAR_YOU : name; // another town or city: search around the customer, not a Navi Mumbai area
};

/** Picks the kind of work, the time and the area out of one sentence, by fixed rules. No model, no network. */
export function understand(text: string, homeArea: string): Need {
  const said = text.trim().replace(/\s+/g, " ");
  const trade = TRADES.find(([pattern]) => pattern.test(said))?.[1] ?? "Handyman";
  const area = AREAS.find((a) => new RegExp(a, "i").test(said)) ?? homeArea;
  const day = /kal\b|tomorrow|udya|उद्या|कल/i.test(said) ? "Tomorrow" : /parso|day after/i.test(said) ? "Day after tomorrow" : "Today";
  const clock = said.match(/(\d{1,2})(?::(\d{2}))?\s*(baje|बजे|vajta|वाजता|am|pm|o'?clock)/i);
  let part = /subah|morning|sakal|सुबह|सकाळ/i.test(said) ? "morning" : /dopahar|afternoon|dupar|दोपहर|दुपार/i.test(said) ? "afternoon" : /shaam|sham|evening|sandhyakal|शाम|संध्याकाळ/i.test(said) ? "by evening" : /raat|night|रात/i.test(said) ? "at night" : "";
  if (clock) {
    const hour = Number(clock[1]);
    const half = /am/i.test(clock[3]) || /subah|morning|sakal/i.test(said) ? "am" : /pm/i.test(clock[3]) || hour < 8 || hour === 12 ? "pm" : "am";
    part = `${hour}${clock[2] ? ":" + clock[2] : ""} ${half}`;
  }
  return { need: said, trade, when: part ? `${day}, ${part}` : day, area };
}

/* ---------- Who gets called, and in what order ---------- */

const finished = (deal: Deal) => { const step = stateOf(deal).step; return step === "done" || step === "closed"; };

/**
 * Up to five (or `count`) workers of the trade asked for: first the ones this customer has hired before, then the ones with the
 * most counted jobs (nearer first when equal), then the ones with no record yet.
 */
export function shortlist(ask: Pick<Ask, "customerId" | "trade" | "area">, people: Person[], deals: Deal[], count = 5): Person[] {
  const workers = people.filter((p) => p.role === "worker" && !p.google && (p.trades?.includes(ask.trade) || ask.trade === "Handyman"));
  const rank = (worker: Person) => {
    const mine = deals.some((d) => d.workerId === worker.id && d.customerId === ask.customerId && finished(d));
    const counted = profileOf(worker, people, deals).counted;
    // A worker the tester has just added stands in for "someone this customer already knows".
    return (mine ? 1e6 : 0) + (worker.added ? 5e5 : 0) + counted * 100 + (worker.area === ask.area ? 50 : 0);
  };
  return workers.map((w) => [rank(w), w] as const).sort((a, b) => b[0] - a[0]).slice(0, count).map(([, w]) => w);
}

/**
 * A stand-in for the phone call, so the whole flow runs with no calling account. The script is fixed by the
 * worker's place in the list: the first is free, and the list always has one who does not answer and one whose
 * answer is unclear, because the product has to show what it does with those.
 */
export function simulateCalls(workers: Person[], when: string): Call[] {
  const script: Outcome[] = ["free", "free", "none", "busy", "unclear"];
  const slots = ["6 pm", "7:30 pm", "", "", ""];
  return workers.map((worker, i) => {
    const outcome = workers.length === 1 ? "free" : script[i] ?? "busy";
    const price = worker.visit ?? 300;
    const today = /^Today/.test(when);
    const slot = today ? slots[i] || "6 pm" : "11 am";
    const said =
      outcome === "free" ? `Haan, free hoon. Visit charge ${price} rupaye. ${slot} tak aa jaunga.`
      : outcome === "busy" ? "Aaj nahin ho payega. Kal 11 baje ke baad."
      : outcome === "unclear" ? "Dekhna padega."
      : "";
    return { workerId: worker.id, outcome, price: outcome === "free" ? price : undefined, when: outcome === "free" ? `${when.split(",")[0]}, ${slot}` : undefined, said, seconds: [31, 38, 45, 22, 41][i] ?? 30, after: [1500, 2400, 4300, 3100, 3700][i] ?? 3000 };
  });
}

/** The parts of an ElevenLabs conversation (GET /v1/convai/conversations/{id}) that a real call's answer is read from. */
export type Conversation = {
  status?: string;
  transcript?: Array<{ role?: string; message?: string | null }>;
  metadata?: { call_duration_secs?: number; phone_call?: { call_result?: string | null } | null };
  analysis?: { data_collection_results?: Record<string, { value?: unknown } | undefined> } | null;
};

/**
 * A finished real call, turned into the same answer a simulated call gives. The agent collects three fields: `free`
 * (yes/no), `price` (rupees) and `time`. A price is taken only when the worker said he is free and named a number;
 * nothing is guessed. Returns null while the call is still going on or still being analysed.
 */
export function realAnswer(c: Conversation): { outcome: Outcome; price?: number; when?: string; said: string; seconds: number; lines: Heard[] } | null {
  if (c.status !== "done" && c.status !== "failed") return null;
  const lines: Heard[] = (c.transcript ?? []).flatMap((t) => (t.role === "agent" || t.role === "user") && t.message?.trim() ? [{ role: t.role, text: t.message.trim() }] : []);
  const said = lines.filter((l) => l.role === "user").map((l) => l.text).join(" ");
  const seconds = c.metadata?.call_duration_secs ?? 0;
  const result = c.metadata?.phone_call?.call_result;
  if (c.status === "failed" || !said || (result && result !== "answered")) return { outcome: "none", said, seconds, lines };
  const field = (name: string) => c.analysis?.data_collection_results?.[name]?.value;
  const free = field("free"), price = field("price"), time = field("time");
  if (free === true && typeof price === "number" && Number.isFinite(price) && price > 0) {
    return { outcome: "free", price, when: typeof time === "string" && time.trim() ? time.trim() : undefined, said, seconds, lines };
  }
  return { outcome: free === false ? "busy" : "unclear", said, seconds, lines };
}

/* ---------- The worker's record, and how much each customer's word counts ---------- */

export type Profile = {
  worker: Person;
  /** Finished jobs, as they were said. */
  jobs: number;
  /** Finished jobs that count once each customer is weighed and bunched-up jobs are set aside. */
  counted: number;
  customers: number;
  areas: number;
  repeat: number;
  onTime: number;
  since?: string;
  /** No track record is shown until enough independent customers exist over enough time. */
  isNew: boolean;
  why: string[];
  menu: Array<{ work: string; low: number; high: number; jobs: number; last: string }>;
  references: Array<{ dealId: string; said: string; clip?: string; at: string }>;
  flags: Array<{ dealId: string; said: string; clip?: string; reply?: string; replyClip?: string; at: string }>;
  noShows: number;
};

/**
 * How much one customer's finished job counts. A household that has hired several different workers counts fully;
 * an account that has only ever dealt with one worker counts almost nothing, because that is what a friend's fake
 * account looks like.
 */
export function weightOf(customerId: string, deals: Deal[]): number {
  const hired = new Set(deals.filter((d) => d.customerId === customerId && finished(d)).map((d) => d.workerId)).size;
  return hired >= 3 ? 1 : hired === 2 ? 0.6 : 0.15;
}

const DAY = 86_400_000;

export function profileOf(worker: Person, people: Person[], deals: Deal[]): Profile {
  const mine = deals.filter((d) => d.workerId === worker.id);
  const done = mine.filter(finished);
  const firstAt = (deal: Deal) => deal.entries[0].at;
  // Real jobs happen at different addresses over weeks. Three or more from one area inside two days are set aside.
  const bunched = new Set<string>();
  for (const deal of done) {
    const near = done.filter((other) => other.area === deal.area && Math.abs(Date.parse(firstAt(other)) - Date.parse(firstAt(deal))) <= 2 * DAY);
    if (near.length >= 3) near.forEach((d) => bunched.add(d.id));
  }
  const counted = done.reduce((sum, d) => sum + (bunched.has(d.id) ? 0 : weightOf(d.customerId, deals)), 0);
  const byCustomer = new Map<string, number>();
  for (const d of done) byCustomer.set(d.customerId, (byCustomer.get(d.customerId) ?? 0) + 1);
  const independent = [...byCustomer.keys()].filter((id) => weightOf(id, deals) >= 0.6).length;
  const span = done.length ? (Math.max(...done.map((d) => Date.parse(firstAt(d)))) - Math.min(...done.map((d) => Date.parse(firstAt(d))))) / DAY : 0;
  const isNew = independent < 3 || span < 14;
  const why: string[] = [];
  if (bunched.size) why.push(`${bunched.size} of his jobs came from one area inside two days, so they are set aside.`);
  const light = [...byCustomer.keys()].filter((id) => weightOf(id, deals) < 0.6).length;
  if (light) why.push(`${light} of his customers have never hired anyone else here, so their word counts for little.`);
  if (isNew) why.push("A track record is shown once three independent customers have hired him over at least two weeks.");

  const menu = new Map<string, { work: string; low: number; high: number; jobs: number; last: string }>();
  for (const d of done) {
    const price = stateOf(d).price;
    const row = menu.get(d.work) ?? { work: d.work, low: price, high: price, jobs: 0, last: firstAt(d) };
    menu.set(d.work, { work: d.work, low: Math.min(row.low, price), high: Math.max(row.high, price), jobs: row.jobs + 1, last: firstAt(d) > row.last ? firstAt(d) : row.last });
  }
  const references = done.flatMap((d) => d.entries.filter((e) => e.kind === "reference").map((e) => ({ dealId: d.id, said: e.said, clip: e.clip, at: e.at })));
  const flags = done.flatMap((d) => d.entries.filter((e) => e.kind === "flag").map((e) => {
    const reply = d.entries.find((r) => r.kind === "flag-reply" && r.n > e.n);
    return { dealId: d.id, said: e.said, clip: e.clip, reply: reply?.said, replyClip: reply?.clip, at: e.at };
  }));
  return {
    worker, jobs: done.length, counted: Math.round(counted * 10) / 10,
    customers: byCustomer.size, areas: new Set(done.map((d) => d.area)).size,
    repeat: [...byCustomer.values()].filter((n) => n > 1).length,
    onTime: done.filter((d) => !d.entries.some((e) => e.kind === "late")).length,
    since: done.length ? done.map(firstAt).sort()[0] : undefined,
    isNew, why, menu: [...menu.values()].sort((a, b) => b.jobs - a.jobs), references, flags,
    noShows: mine.filter((d) => stateOf(d).step === "no-show").length,
  };
}

/** What a worker can see about a customer before saying yes: whether they paid what was agreed. */
export function customerRecord(customerId: string, deals: Deal[]) {
  const done = deals.filter((d) => d.customerId === customerId && finished(d));
  return { jobs: done.length, paidAsAgreed: done.filter((d) => stateOf(d).balance === 0).length };
}

/** "Who fixed the AC last, and what did it cost?" Answered from the customer's own finished jobs. */
export function remember(customerId: string, question: string, people: Person[], deals: Deal[]) {
  const trade = TRADES.find(([pattern]) => pattern.test(question))?.[1];
  const past = deals.filter((d) => d.customerId === customerId && finished(d) && (!trade || d.trade === trade)).sort((a, b) => b.entries[0].at.localeCompare(a.entries[0].at));
  const last = past[0];
  if (!last) return { found: false as const, trade };
  const worker = people.find((p) => p.id === last.workerId);
  return { found: true as const, trade: last.trade, worker: worker?.name ?? "someone", workerId: last.workerId, work: last.work, price: stateOf(last).price, at: last.entries[0].at, dealId: last.id };
}
