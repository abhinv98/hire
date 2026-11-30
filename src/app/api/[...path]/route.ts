/**
 * The whole server side of the product, behind /api. There are no accounts in this build: a customer is whoever
 * holds the id their browser made, and a worker is whoever holds the secret link to a deal. That is enough to try
 * every step on two phones, and is the first thing to replace before real use.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { act, customerRecord, intact, offer, profileOf, remember, shortlist, simulateCalls, stateOf, understand, type Action, type Ask, type Deal, type Lang, type Person, type Side } from "@/lib/engine";
import { clipFile, newId, open, reset, save, welcome, type Data } from "@/lib/store";
import { say } from "@/lib/words";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const fail = (message: string, status = 400) => json({ error: message }, status);
const mask = (phone: string) => `${phone.slice(0, 2)}•• ••• ${phone.slice(-3)}`;
const LANGS: Lang[] = ["hi", "mr", "en"];
const langOf = (value: unknown): Lang => (LANGS.includes(value as Lang) ? (value as Lang) : "hi");

function card(data: Data, worker: Person, customerId: string) {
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
    return json({ person, deals, record: customerRecord(id, data.deals) });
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

  if (route === "understand") {
    const person = data.people.find((p) => p.id === body.customerId);
    const text = String(body.text ?? "").slice(0, 300);
    if (!text.trim()) return fail("Say or type what needs doing.");
    const need = understand(text, person?.area ?? "Kamothe");
    return json({ need, line: say.readback(langOf(body.lang), need) });
  }

  if (route === "ask") {
    const person = data.people.find((p) => p.id === body.customerId && p.role === "customer");
    const need = body.need as { need: string; trade: string; when: string; area: string } | undefined;
    if (!person || !need?.trade) return fail("A customer and a request are needed.");
    const lang = langOf(body.lang);
    const workers = shortlist({ customerId: person.id, trade: need.trade, area: need.area }, data.people, data.deals);
    const ask: Ask = { id: newId(), customerId: person.id, need: String(need.need).slice(0, 300), trade: need.trade, when: need.when, area: need.area, lang, calls: simulateCalls(workers, need.when), at: now };
    data.asks.push(ask);
    save();
    const cards = ask.calls.map((call) => ({ ...card(data, workers.find((w) => w.id === call.workerId)!, person.id), call }));
    const free = cards.filter((c) => c.call.outcome === "free");
    const first = free[0];
    return json({
      ask, cards,
      intro: say.intro(lang, need),
      calling: say.calling(lang, cards.length),
      answers: say.answers(lang, { free: free.length, name: first?.name, when: first?.call.when, price: first?.call.price, jobs: first?.jobs, repeat: first?.repeat }),
    });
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
