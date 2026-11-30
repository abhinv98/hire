/**
 * The whole server side of the product, behind /api. There are no accounts in this build: a customer is whoever
 * holds the id their browser made, and a worker is whoever holds the secret link to a deal. That is enough to try
 * every step on two phones, and is the first thing to replace before real use.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { act, AREAS, customerRecord, intact, isIndianMobile, kmBetween, NEAR_YOU, nearestArea, offer, profileOf, realAnswer, remember, shortlist, simulateCalls, stateOf, TRADE_NAMES, understand, verifyLimit, type Action, type Ask, type Call, type Deal, type Lang, type Person, type Side, type Spot } from "@/lib/engine";
import { clipFile, newId, open, reset, save, welcome, type Data } from "@/lib/store";
import { callVars, say } from "@/lib/words";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const fail = (message: string, status = 400) => json({ error: message }, status);
const mask = (phone: string) => `${phone.slice(0, 2)}•• ••• ${phone.slice(-3)}`;
const LANGS: Lang[] = ["hi", "mr", "en"];
const langOf = (value: unknown): Lang => (LANGS.includes(value as Lang) ? (value as Lang) : "hi");

function card(data: Data, worker: Person, customerId: string) {
  // A business from Google Maps has no hire record, so none is shown for it.
  if (worker.google) return { id: worker.id, name: worker.name, area: worker.area, trades: worker.trades, number: mask(worker.phone), jobs: 0, repeat: 0, onTime: 0, isNew: true, hiredBefore: 0, google: worker.google };
  const profile = profileOf(worker, data.people, data.deals);
  const before = data.deals.filter((d) => d.workerId === worker.id && d.customerId === customerId && ["done", "closed"].includes(stateOf(d).step)).length;
  return { id: worker.id, name: worker.name, area: worker.area, trades: worker.trades, number: mask(worker.phone), jobs: profile.jobs, repeat: profile.repeat, onTime: profile.onTime, isNew: profile.isNew, hiredBefore: before };
}

/** A deal as one side may see it. Numbers and the address stay hidden until the worker has said yes. */
function view(data: Data, deal: Deal, as: Side) {
  const state = stateOf(deal);
  const worker = data.people.find((p) => p.id === deal.workerId)!;
  const customer = data.people.find((p) => p.id === deal.customerId)!;
  const shared = !["offered", "declined"].includes(state.step);
  return {
    id: deal.id, as, work: deal.work, trade: deal.trade, when: deal.when, area: deal.area, lang: deal.lang,
    token: as === "customer" ? deal.token : undefined,
    entries: deal.entries, state, intact: intact(deal),
    worker: { id: worker.id, name: worker.name, area: worker.area, phone: shared ? worker.phone : mask(worker.phone) },
    customer: { name: customer.name, phone: shared ? customer.phone : mask(customer.phone), record: customerRecord(customer.id, data.deals) },
    address: shared ? deal.address : null,
    read: say.deal(deal.lang, { work: deal.work, when: deal.when, price: state.price, area: deal.area }),
  };
}

/** The calls of a request as cards, and the answers said back: how many are free, and the first one's offer. */
function summary(data: Data, ask: Ask) {
  const cards = ask.calls.map((call) => ({ ...card(data, data.people.find((p) => p.id === call.workerId)!, ask.customerId), call }));
  const free = cards.filter((c) => c.call.outcome === "free");
  const first = free[0];
  return { cards, answers: say.answers(ask.lang, { free: free.length, name: first?.name, when: first?.call.when, price: first?.call.price, jobs: first?.jobs, repeat: first?.repeat }) };
}

/* ---------- Real calls (optional) ----------
   On only when all four variables are set. HIRE_LIVE_NUMBERS holds the phones of people who agreed to be rung; the
   first workers on the list are rung on those, one each, and every other call stays simulated. The key and the
   numbers never leave the server. */
const ELEVENLABS = "https://api.elevenlabs.io/v1/convai";
const LIVE_TIMEOUT = 180_000; // ringing + a trial announcement + the talk + analysis can pass 90 s

const isPhone = (n: string) => /^\+[1-9]\d{7,14}$/.test(n);
const dialShops = () => process.env.HIRE_DIAL_SHOPS === "1";
// A cap on real calls across all visitors, so a loop on /ask cannot ring phones or spend credit without end.
const LIVE_PER_HOUR = Number(process.env.HIRE_LIVE_PER_HOUR) || 30;
const placed: number[] = [];

/**
 * Live mode needs the ElevenLabs key, agent and phone, and someone to ring: agreed test phones (HIRE_LIVE_NUMBERS),
 * or real businesses found on Google Maps (GOOGLE_PLACES_API_KEY). With test phones set, a Google business is never
 * dialled on its own number: a test phone rings in its place.
 */
function liveSetup() {
  const { ELEVENLABS_API_KEY: key, HIRE_AGENT_ID: agent, HIRE_AGENT_PHONE_ID: phoneId, HIRE_LIVE_NUMBERS: list, GOOGLE_PLACES_API_KEY: places } = process.env;
  const numbers = (list ?? "").split(",").map((n) => n.trim()).filter(isPhone);
  return key && agent && phoneId && (numbers.length || places) ? { key, agent, phoneId, numbers, places } : null;
}

/* A visitor's own phone. The Twilio account may be a trial, which calls only numbers it has verified, so a visitor
   first has Twilio verify their phone (Twilio calls it and asks for a code). On only in live mode with both Twilio
   variables set. The number is kept on that customer's record and shown to no one else. */
const TWILIO = "https://api.twilio.com/2010-04-01/Accounts";
const checkStarts: Array<{ phone: string; at: number; by: string; ok: boolean }> = [];

function twilioSetup() {
  const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token } = process.env;
  return liveSetup() && sid && token ? { base: `${TWILIO}/${encodeURIComponent(sid)}/OutgoingCallerIds.json`, auth: "Basic " + btoa(`${sid}:${token}`) } : null;
}

/** Whether Twilio lists the number as verified on this account. Null when Twilio did not answer. */
async function twilioKnows(tw: NonNullable<ReturnType<typeof twilioSetup>>, phone: string): Promise<boolean | null> {
  try {
    const response = await fetch(`${tw.base}?PhoneNumber=${encodeURIComponent(phone)}`, { headers: { Authorization: tw.auth }, signal: AbortSignal.timeout(10_000) });
    if (!response.ok) return null;
    const { outgoing_caller_ids: ids = [] } = (await response.json()) as { outgoing_caller_ids?: Array<{ phone_number?: string }> };
    return ids.some((c) => c.phone_number === phone);
  } catch {
    return null;
  }
}

/** Up to twenty businesses of the trade near the area from Google Maps (Places API, Text Search), only those with a phone. */
async function nearby(key: string, trade: string, area: string, near: Spot | null) {
  try {
    const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST", signal: AbortSignal.timeout(10_000),
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": "places.id,places.displayName,places.internationalPhoneNumber,places.rating,places.userRatingCount,places.location,places.formattedAddress" },
      body: JSON.stringify({ textQuery: area === NEAR_YOU ? trade : `${trade} in ${area}`, pageSize: 20, ...(near && { locationBias: { circle: { center: { latitude: near.lat, longitude: near.lng }, radius: 5000 } }, rankPreference: "DISTANCE" }) }),
    });
    if (!response.ok) return [];
    type Place = { id?: string; displayName?: { text?: string }; internationalPhoneNumber?: string; rating?: number; userRatingCount?: number; location?: { latitude?: number; longitude?: number }; formattedAddress?: string };
    const { places = [] } = (await response.json()) as { places?: Place[] };
    const found = places.flatMap((p) => {
      const phone = "+" + (p.internationalPhoneNumber ?? "").replace(/\D/g, "");
      if (!p.id || !p.displayName?.text || !isPhone(phone) || !phone.startsWith("+91")) return []; // Indian numbers only
      const at = p.location?.latitude != null && p.location.longitude != null ? { lat: p.location.latitude, lng: p.location.longitude } : null;
      return [{ id: p.id, name: p.displayName.text, phone, address: p.formattedAddress ?? area, rating: p.rating, reviews: p.userRatingCount, km: near && at ? Math.round(kmBetween(near, at) * 10) / 10 : undefined }];
    });
    return near ? found.sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity)) : found;
  } catch {
    return [];
  }
}

const spotOf = (value: unknown): Spot | null => {
  const v = value as Spot | null;
  return v && Number.isFinite(v.lat) && Number.isFinite(v.lng) && Math.abs(v.lat) <= 90 && Math.abs(v.lng) <= 180 ? { lat: v.lat, lng: v.lng } : null;
};

/** Places one real call through ElevenLabs and Twilio. Returns the conversation id, or "" when the call was not placed. */
async function ring(live: NonNullable<ReturnType<typeof liveSetup>>, to: string, vars: Record<string, string>): Promise<string> {
  try {
    const response = await fetch(`${ELEVENLABS}/twilio/outbound-call`, {
      method: "POST", headers: { "xi-api-key": live.key, "Content-Type": "application/json" }, signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({ agent_id: live.agent, agent_phone_number_id: live.phoneId, to_number: to, conversation_initiation_client_data: { dynamic_variables: vars } }),
    });
    const got = (await response.json().catch(() => ({}))) as { success?: boolean; conversation_id?: string | null };
    return response.ok && got.success !== false && typeof got.conversation_id === "string" ? got.conversation_id : "";
  } catch {
    return "";
  }
}

/** Checks one real call that is still out, and writes its answer once it is done (or "no answer" after 3 minutes). */
async function follow(live: ReturnType<typeof liveSetup>, call: Call, asked: string): Promise<boolean> {
  if (!call.real || call.real.done) return false;
  const got = live && call.real.id
    ? await fetch(`${ELEVENLABS}/conversations/${encodeURIComponent(call.real.id)}`, { headers: { "xi-api-key": live.key }, signal: AbortSignal.timeout(10_000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    : null;
  const answer = got ? realAnswer(got) : null;
  if (!answer && Date.now() - Date.parse(call.real.at) < LIVE_TIMEOUT) return false;
  const { lines, ...rest } = answer ?? { outcome: "none" as const, said: "", seconds: 0, lines: undefined };
  Object.assign(call, { price: undefined, when: undefined, ...rest });
  if (call.outcome === "free") call.when ??= asked;
  call.real = { ...call.real, done: true, lines };
  return true;
}

function find(data: Data, id: string | null, token: string | null): { deal: Deal; as: Side } | null {
  if (token) {
    const deal = data.deals.find((d) => d.token === token);
    return deal ? { deal, as: "worker" } : null;
  }
  const deal = data.deals.find((d) => d.id === id);
  return deal ? { deal, as: "customer" } : null;
}

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const url = new URL(request.url);
  const q = url.searchParams;
  const route = (await params).path.join("/");
  const data = open();

  if (route === "me") {
    const id = (q.get("id") ?? "").replace(/[^a-f0-9]/g, "").slice(0, 16);
    if (id.length < 8) return fail("A customer id is needed.");
    let person = data.people.find((p) => p.id === id);
    if (!person) {
      person = welcome(data, id);
      save();
    }
    const deals = data.deals.filter((d) => d.customerId === id).sort((a, b) => b.entries[0].at.localeCompare(a.entries[0].at)).map((d) => {
      const worker = data.people.find((p) => p.id === d.workerId);
      return { id: d.id, work: d.work, worker: worker?.name, workerId: d.workerId, step: stateOf(d).step, price: stateOf(d).price, at: d.entries[0].at };
    });
    const live = liveSetup();
    return json({ person, deals, record: customerRecord(id, data.deals), live: !!live, livePhones: live?.numbers.length ?? 0, places: !!live?.places, ownPhone: !!twilioSetup(), dialShops: dialShops() });
  }

  if (route === "deal") {
    const found = find(data, q.get("id"), q.get("token"));
    return found ? json(view(data, found.deal, found.as)) : fail("That deal was not found.", 404);
  }

  if (route === "worker") {
    const worker = data.people.find((p) => p.id === q.get("id") && p.role === "worker");
    if (!worker) return fail("That worker was not found.", 404);
    const profile = profileOf(worker, data.people, data.deals);
    return json({ ...profile, worker: { id: worker.id, name: worker.name, area: worker.area, trades: worker.trades, joined: worker.joined, added: worker.added, number: mask(worker.phone) } });
  }

  if (route === "memory") {
    const lang = langOf(q.get("lang"));
    const found = remember(q.get("customerId") ?? "", q.get("q") ?? "", data.people, data.deals);
    const date = found.found ? new Date(found.at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : undefined;
    return json({ ...found, line: say.memory(lang, found.found ? { found: true, worker: found.worker, work: found.work, price: found.price, date } : { found: false }) });
  }

  if (route === "live") {
    const ask = data.asks.find((a) => a.id === q.get("ask"));
    if (!ask) return fail("That request was not found.", 404);
    const live = liveSetup();
    const changed = await Promise.all(ask.calls.map((call) => follow(live, call, ask.when)));
    if (changed.some(Boolean)) save();
    return json(summary(data, ask));
  }

  if (route === "call-audio") {
    const id = q.get("id") ?? "";
    const live = liveSetup();
    if (!live || !id || !data.asks.some((a) => a.calls.some((c) => c.real?.id === id))) return fail("That recording was not found.", 404);
    const upstream = await fetch(`${ELEVENLABS}/conversations/${encodeURIComponent(id)}/audio`, { headers: { "xi-api-key": live.key } }).catch(() => null);
    if (!upstream?.ok || !upstream.body) return fail("The recording is not ready yet.", 404);
    return new Response(upstream.body, { headers: { "Content-Type": upstream.headers.get("content-type") ?? "audio/mpeg", "Cache-Control": "private, max-age=3600" } });
  }

  if (route === "clip") {
    const file = clipFile(q.get("id") ?? "");
    if (!existsSync(file)) return fail("That clip was not found.", 404);
    return new Response(new Uint8Array(readFileSync(file)), { headers: { "Content-Type": "audio/webm", "Cache-Control": "private, max-age=3600" } });
  }

  return fail("Not found.", 404);
}

export async function POST(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const route = (await params).path.join("/");
  const data = open();
  const now = new Date().toISOString();

  if (route === "clip") {
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (!bytes.length || bytes.length > 3_000_000) return fail("A clip of up to about a minute is needed.");
    const id = newId(8);
    writeFileSync(clipFile(id), bytes);
    return json({ id });
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  if (route === "verify-phone" || route === "verify-phone/check") {
    const tw = twilioSetup();
    const person = data.people.find((p) => p.id === body.customerId && p.role === "customer");
    const phone = String(body.phone ?? "");
    if (!tw) return fail("Not found.", 404);
    if (!person) return fail("A customer is needed.");
    if (!isIndianMobile(phone)) return fail("Give an Indian mobile number: +91 and ten digits.");
    // A number can be taken only by the visitor whose check call was the latest one started here for it, within the
    // hour. Being listed by Twilio alone proves nothing: the owner's phone and other visitors' phones are listed too.
    const last = () => checkStarts.filter((c) => c.phone === phone).pop();
    const mine = () => { const c = last(); return !!c && c.ok && c.by === person.id && Date.now() - c.at < 3_600_000; };
    if (person.verifiedPhone === phone) return json({ verified: true });
    if (route === "verify-phone/check") {
      if (!mine()) return json({ verified: false });
      const known = await twilioKnows(tw, phone);
      if (known === null) return fail("Twilio is not answering. Try again in a minute.", 502);
      if (!known) return json({ verified: false });
      person.verifiedPhone = phone;
      save();
      return json({ verified: true });
    }
    const now = Date.now();
    while (checkStarts.length && now - checkStarts[0].at >= 3_600_000) checkStarts.shift();
    const limited = verifyLimit(checkStarts, phone, now);
    if (limited) return fail(limited, 429);
    const start = { phone, at: now, by: person.id, ok: false };
    checkStarts.push(start);
    const known = await twilioKnows(tw, phone);
    if (known === null) return fail("Twilio is not answering. Try again in a minute.", 502);
    if (known) return fail("This number is already verified on this account. Use another phone.", 409);
    try {
      const response = await fetch(tw.base, { method: "POST", headers: { Authorization: tw.auth }, body: new URLSearchParams({ PhoneNumber: phone, FriendlyName: "hire tester" }), signal: AbortSignal.timeout(15_000) });
      const got = (await response.json().catch(() => ({}))) as { validation_code?: string; message?: string };
      if (!response.ok || !got.validation_code) return fail(`Twilio could not start the check call${got.message ? `: ${got.message}` : "."}`, 502);
      start.ok = true;
      return json({ verified: false, code: got.validation_code });
    } catch {
      return fail("Twilio is not answering. Try again in a minute.", 502);
    }
  }

  if (route === "understand") {
    const person = data.people.find((p) => p.id === body.customerId);
    const text = String(body.text ?? "").slice(0, 300);
    if (!text.trim()) return fail("Say or type what needs doing.");
    const near = spotOf(body.near);
    const need = understand(text, near ? nearestArea(near) : person?.area ?? "Kamothe");
    return json({ need, line: say.readback(langOf(body.lang), need) });
  }

  if (route === "ask") {
    const person = data.people.find((p) => p.id === body.customerId && p.role === "customer");
    const need = body.need as { need: string; trade: string; when: string; area: string } | undefined;
    if (!person || !need?.trade) return fail("A customer and a request are needed.");
    const lang = langOf(body.lang);
    const count = Math.min(5, Math.max(1, Math.round(Number(body.count ?? 5)) || 5));
    const live = liveSetup();
    if (live) {
      // Real people are about to be rung: take only work, areas and times the app itself produces, and keep to the hourly cap.
      if (!TRADE_NAMES.includes(need.trade) || ![...AREAS, NEAR_YOU].includes(need.area) || typeof need.when !== "string" || need.when.length > 40) return fail("A customer and a request are needed.");
    }
    const near = spotOf(body.near);
    // The phones rung in place of the workers: the customer's own checked phone (one call), else the agreed test phones.
    const phones = live && person.verifiedPhone && twilioSetup() ? [person.verifiedPhone] : live?.numbers ?? [];
    // A business's own number is dialled only when HIRE_DIAL_SHOPS=1. With no phone to ring, this request is simulated.
    const canRing = !!live && (phones.length > 0 || (!!live.places && dialShops()));
    if (canRing) {
      const hourAgo = Date.now() - 3_600_000;
      while (placed.length && placed[0] < hourAgo) placed.shift();
      const toRing = phones.length ? Math.min(count, phones.length) : count; // what will really be dialled
      if (placed.length + toRing > LIVE_PER_HOUR) return fail("The live-call limit for this hour is reached. Try later.", 429);
      placed.push(...Array<number>(toRing).fill(Date.now()));
    }
    // Live mode with a Places key: real businesses near the customer, as many as there are test phones in test mode.
    const found = live?.places && canRing ? (await nearby(live.places, need.trade, need.area, near)).slice(0, phones.length ? Math.min(count, phones.length) : count) : [];
    const workers = found.length
      ? found.map((place) => {
          const worker: Person = { id: `g-${place.id}`.replace(/[^\w-]/g, ""), name: place.name.slice(0, 60), phone: place.phone, area: place.address.slice(0, 120), role: "worker", joined: now, trades: [need.trade], google: { rating: place.rating, reviews: place.reviews } };
          data.people = [...data.people.filter((p) => p.id !== worker.id), worker];
          return worker;
        })
      : shortlist({ customerId: person.id, trade: need.trade, area: need.area }, data.people, data.deals, count);
    const note = live && !canRing ? "Verify your own phone above to hear a real call. Until then these calls are simulated, with sample workers." : live?.places && !found.length ? `Google Maps found nobody with a phone number for this, so these are the sample workers${phones.length ? "" : ", and their calls are simulated"}.` : undefined;
    const calls = simulateCalls(workers, need.when);
    // Live mode: the Google businesses, or else the first sample workers, are rung for real, all at once. Worker i is
    // rung on test phone i when test phones are set; a Google business without them on its own number. A sample
    // worker's number is made up and is never dialled. Every real call's scripted answer is replaced.
    if (live && canRing) {
      const vars = callVars(need);
      const dial = (i: number) => phones[i] ?? (found.length ? found[i].phone : undefined);
      await Promise.all(calls.map(async (call, i) => {
        if (found.length) call.km = found[i].km;
        const to = dial(i);
        if (!to) return;
        const id = await ring(live, to, vars);
        Object.assign(call, { outcome: "none", price: undefined, when: undefined, said: "", seconds: 0, real: { id, at: now, done: !id, test: found.length > 0 && !!phones[i] } });
      }));
    }
    const ask: Ask = { id: newId(), customerId: person.id, need: String(need.need).slice(0, 300), trade: need.trade, when: need.when, area: need.area, lang, calls, at: now };
    data.asks.push(ask);
    save();
    const { cards, answers } = summary(data, ask);
    return json({ ask, cards, intro: say.intro(lang, need), calling: say.calling(lang, cards.length), answers, note });
  }

  if (route === "deal") {
    const ask = data.asks.find((a) => a.id === body.askId);
    const call = ask?.calls.find((c) => c.workerId === body.workerId && c.outcome === "free");
    if (!ask || !call) return fail("Pick a worker who said he is free.");
    if (ask.dealId) return fail("A worker has already been picked for this request.");
    const deal = offer({ id: newId(), token: newId(10), askId: ask.id, customerId: ask.customerId, workerId: call.workerId, work: ask.need, trade: ask.trade, when: call.when ?? ask.when, area: ask.area, address: `${ask.area}, Sector 21, Flat 4B (sample address)`, lang: ask.lang }, call.price ?? 0, now);
    ask.dealId = deal.id;
    data.deals.push(deal);
    save();
    return json(view(data, deal, "customer"));
  }

  if (route === "act") {
    const found = find(data, body.id as string | null, (body.token as string | null) ?? null);
    if (!found) return fail("That deal was not found.", 404);
    try {
      act(found.deal, found.as, body.action as Action, now);
    } catch (error) {
      return fail(error instanceof Error ? error.message : "That cannot be done now.");
    }
    save();
    return json(view(data, found.deal, found.as));
  }

  if (route === "worker") {
    const name = String(body.name ?? "").trim().slice(0, 40), phone = String(body.phone ?? "").replace(/\D/g, "").slice(-10);
    const trade = String(body.trade ?? ""), area = String(body.area ?? "Kamothe");
    if (!name || phone.length !== 10 || !trade) return fail("A name, a ten-digit number and a kind of work are needed.");
    const worker: Person = { id: newId(), name, phone, area, role: "worker", joined: now, trades: [trade], visit: 300, added: true };
    data.people.push(worker);
    save();
    return json({ id: worker.id, name: worker.name });
  }

  if (route === "reset") {
    reset();
    return json({ ok: true });
  }

  return fail("Not found.", 404);
}
