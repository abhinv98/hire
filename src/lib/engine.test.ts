// The rules of a deal, tested on their own:  node --test src/lib/engine.test.ts
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { act, customerRecord, intact, isIndianMobile, verifyLimit, kmBetween, nearestArea, offer, profileOf, realAnswer, remember, sha256, shortlist, simulateCalls, stateOf, understand, weightOf, type Conversation, type Deal, type Person } from "./engine.ts";

const at = (minute: number, day = "2026-11-30") => `${day}T10:${String(minute).padStart(2, "0")}:00.000Z`;
const fresh = (customerId = "c1", workerId = "w1", price = 300, day = "2026-11-30", area = "Kamothe", id = `${customerId}-${workerId}-${day}`): Deal =>
  offer({ id, token: "t-" + id, askId: "a", customerId, workerId, work: "AC not cooling", trade: "AC mechanic", when: "Today, 6 pm", area, address: "Sector 21", lang: "hi" }, price, at(0, day));
/** A job taken all the way to paid and closed. */
function closed(customerId: string, workerId: string, day: string, area = "Kamothe", price = 300): Deal {
  const deal = fresh(customerId, workerId, price, day, area);
  act(deal, "worker", { do: "confirm" }, at(1, day));
  act(deal, "worker", { do: "done" }, at(30, day));
  act(deal, "customer", { do: "done" }, at(31, day));
  act(deal, "worker", { do: "pay", amount: price, method: "cash" }, at(32, day));
  return deal;
}
const person = (id: string, role: "customer" | "worker", extra: Partial<Person> = {}): Person => ({ id, name: id, phone: "9800000000", area: "Kamothe", role, joined: at(0, "2026-03-01"), ...extra });

test("the hash written out by hand matches Node's SHA-256", () => {
  for (const text of ["", "abc", "हाँ, मिला ₹300", "x".repeat(200)]) assert.equal(sha256(text), createHash("sha256").update(text).digest("hex"));
});

test("a deal counts only once the worker says yes", () => {
  const deal = fresh();
  assert.equal(stateOf(deal).step, "offered");
  assert.throws(() => act(deal, "customer", { do: "confirm" }, at(1)), /Only the worker/);
  assert.throws(() => act(deal, "customer", { do: "pay", amount: 300, method: "cash" }, at(1)), /confirmed job/);
  act(deal, "worker", { do: "confirm" }, at(2));
  assert.equal(stateOf(deal).step, "confirmed");
  assert.throws(() => act(deal, "worker", { do: "confirm" }, at(3)), /already been answered/);
});

test("money counts only when the person receiving it confirms", () => {
  const deal = fresh();
  act(deal, "worker", { do: "confirm" }, at(1));
  act(deal, "customer", { do: "pay", amount: 200, method: "cash" }, at(2));
  assert.deepEqual([stateOf(deal).paid, stateOf(deal).balance], [0, 300], "a claim alone moves nothing");
  act(deal, "worker", { do: "confirm-pay", ref: 3 }, at(3));
  assert.deepEqual([stateOf(deal).paid, stateOf(deal).balance], [200, 100]);
  act(deal, "customer", { do: "pay", amount: 100, method: "upi" }, at(4));
  act(deal, "worker", { do: "deny-pay", ref: 5 }, at(5));
  assert.equal(stateOf(deal).payments[1].status, "not agreed");
  assert.equal(stateOf(deal).balance, 100, "a denied claim is shown, and does not count");
  assert.throws(() => act(deal, "customer", { do: "confirm-pay", ref: 5 }, at(6)), /receiving the money/);
  act(deal, "worker", { do: "pay", amount: 100, method: "cash" }, at(7));
  assert.equal(stateOf(deal).balance, 0, "the receiver's own word is enough");
});

test("a new price counts only when the customer says yes", () => {
  const deal = fresh();
  act(deal, "worker", { do: "confirm" }, at(1));
  act(deal, "worker", { do: "revise", amount: 950, said: "Gas bhi bharni padegi." }, at(2));
  assert.equal(stateOf(deal).price, 300);
  assert.throws(() => act(deal, "worker", { do: "done" }, at(3)), /price change first/);
  assert.throws(() => act(deal, "worker", { do: "accept-revise" }, at(3)), /waiting for the customer/);
  act(deal, "customer", { do: "accept-revise" }, at(4));
  assert.equal(stateOf(deal).price, 950);
  act(deal, "worker", { do: "revise", amount: 1500, said: "Aur kaam hai." }, at(5));
  act(deal, "customer", { do: "refuse-revise" }, at(6));
  assert.equal(stateOf(deal).price, 950, "a refused change leaves the price where it was");
});

test("a job closes when both say done and nothing is owed", () => {
  const deal = fresh();
  act(deal, "worker", { do: "confirm" }, at(1));
  act(deal, "worker", { do: "done" }, at(2));
  assert.equal(stateOf(deal).step, "confirmed", "one side saying done is not done");
  assert.throws(() => act(deal, "worker", { do: "done" }, at(3)), /already said/);
  act(deal, "customer", { do: "done" }, at(4));
  assert.equal(stateOf(deal).step, "done");
  assert.throws(() => act(deal, "worker", { do: "reference", said: "x", phrase: "y" }, at(5)), /customer/);
  act(deal, "worker", { do: "pay", amount: 300, method: "cash" }, at(6));
  assert.equal(stateOf(deal).step, "closed");
  act(deal, "customer", { do: "reference", said: "Time pe aaya.", phrase: "neela pankha" }, at(7));
  act(deal, "customer", { do: "flag", said: "Phir kharab ho gaya." }, at(8));
  act(deal, "worker", { do: "reply", said: "Kal aakar dekh lunga." }, at(9));
  act(deal, "customer", { do: "reopen", said: "Phir se thanda nahi kar raha." }, at(10));
  assert.equal(stateOf(deal).step, "confirmed", "a reopened job is live again");
});

test("changing, removing or reordering an entry breaks the seal", () => {
  const deal = closed("c1", "w1", "2026-11-30");
  assert.ok(intact(deal));
  const copy = (): Deal => JSON.parse(JSON.stringify(deal));
  const edited = copy(); edited.entries[0].amount = 100;
  const shorter = copy(); shorter.entries.splice(2, 1);
  const swapped = copy(); [swapped.entries[2], swapped.entries[3]] = [swapped.entries[3], swapped.entries[2]];
  for (const broken of [edited, shorter, swapped]) assert.equal(intact(broken), false);
});

test("a sentence becomes work, time and place by fixed rules", () => {
  assert.deepEqual(understand("AC thanda nahi kar raha, aaj shaam tak koi chahiye", "Kamothe"), { need: "AC thanda nahi kar raha, aaj shaam tak koi chahiye", trade: "AC mechanic", when: "Today, by evening", area: "Kamothe" });
  assert.equal(understand("Kal subah 10 baje pankha lagana hai Kharghar mein", "Kamothe").when, "Tomorrow, 10 am");
  assert.equal(understand("Kal subah 10 baje pankha lagana hai Kharghar mein", "Kamothe").area, "Kharghar");
  assert.equal(understand("Fit a ceiling fan tomorrow at 6 pm", "Panvel").trade, "Electrician");
  assert.equal(understand("kuch saaman uthana hai", "Panvel").trade, "Handyman");
});

test("friends' accounts and bunched-up jobs do not make a record", () => {
  const people = [person("honest", "worker", { trades: ["AC mechanic"] }), person("faker", "worker", { trades: ["AC mechanic"] }), person("other1", "worker"), person("other2", "worker")];
  const deals: Deal[] = [];
  // Four households that hire around, each using the honest worker once, weeks apart, in different areas.
  ["h1", "h2", "h3", "h4"].forEach((h, i) => {
    deals.push(closed(h, "honest", `2026-0${6 + i}-10`, ["Kamothe", "Kharghar", "Panvel", "Nerul"][i]));
    deals.push(closed(h, "other1", `2026-0${6 + i}-12`), closed(h, "other2", `2026-0${6 + i}-14`));
  });
  // Four accounts that have only ever dealt with the faker: eight jobs, one area, two days.
  for (let j = 0; j < 8; j++) deals.push(closed(`f${j % 4}`, "faker", `2026-11-${19 + (j % 2)}`, "Kamothe", 450));
  assert.equal(weightOf("h1", deals), 1);
  assert.equal(weightOf("f1", deals), 0.15);
  const honest = profileOf(people[0], people, deals), faker = profileOf(people[1], people, deals);
  assert.deepEqual([honest.jobs, honest.counted, honest.isNew], [4, 4, false]);
  assert.deepEqual([faker.jobs, faker.counted, faker.isNew], [8, 0, true], "eight jobs said, none counted");
  const order = shortlist({ customerId: "h1", trade: "AC mechanic", area: "Kamothe" }, people, deals).map((p) => p.id);
  assert.deepEqual(order, ["honest", "faker"], "the honest record is called first");
});

test("the calls always include one that rings out and one that is unclear", () => {
  const five = ["a", "b", "c", "d", "e"].map((id) => person(id, "worker", { visit: 300 }));
  const calls = simulateCalls(five, "Today, by evening");
  assert.deepEqual(calls.map((c) => c.outcome), ["free", "free", "none", "busy", "unclear"]);
  assert.equal(calls[4].price, undefined, "no price is guessed from an unclear answer");
  assert.equal(simulateCalls(five.slice(0, 1), "Tomorrow")[0].when, "Tomorrow, 11 am");
});

test("each side has a record the other can read", () => {
  const people = [person("w1", "worker")];
  const paid = closed("c1", "w1", "2026-10-01"), owing = fresh("c1", "w1", 500, "2026-10-09");
  act(owing, "worker", { do: "confirm" }, at(1, "2026-10-09"));
  act(owing, "worker", { do: "done" }, at(2, "2026-10-09"));
  act(owing, "customer", { do: "done" }, at(3, "2026-10-09"));
  assert.deepEqual(customerRecord("c1", [paid, owing]), { jobs: 2, paidAsAgreed: 1 });
  const answer = remember("c1", "AC pichhle saal kisne theek kiya tha?", people, [paid, owing]);
  assert.ok(answer.found && answer.worker === "w1" && answer.price === 500, "the most recent matching job is the answer");
  assert.equal(remember("c1", "nal kisne theek kiya?", people, [paid, owing]).found, false);
});

test("a real call's answer is read from what the agent collected, and no price is ever guessed", () => {
  const talk = (worker: string) => [{ role: "agent", message: "Namaste, AC ka kaam hai. Free hain?" }, { role: "user", message: `  ${worker}  ` }];
  const call = (fields: Record<string, unknown>, extra: Partial<Conversation> = {}): Conversation => ({
    status: "done", transcript: talk("Haan, 400 lagega, 6 baje aata hoon."), metadata: { call_duration_secs: 33, phone_call: { call_result: "answered" } },
    analysis: { data_collection_results: Object.fromEntries(Object.entries(fields).map(([k, value]) => [k, { value }])) }, ...extra,
  });
  assert.equal(realAnswer({ status: "in-progress" }), null, "still ringing or talking");
  assert.equal(realAnswer({ status: "processing" }), null, "still being analysed");
  const free = realAnswer(call({ free: true, price: 400, time: " shaam 6 baje " }))!;
  assert.deepEqual([free.outcome, free.price, free.when, free.said, free.seconds], ["free", 400, "shaam 6 baje", "Haan, 400 lagega, 6 baje aata hoon.", 33]);
  assert.deepEqual(free.lines.map((l) => l.role), ["agent", "user"], "the transcript is kept for the card");
  assert.equal(realAnswer(call({ free: false, price: 400 }))!.outcome, "busy");
  assert.equal(realAnswer(call({ free: false }))!.price, undefined);
  for (const fields of [{ free: true }, { free: true, price: null }, { free: true, price: "400" }, { free: null, price: 400 }, {}]) {
    const got = realAnswer(call(fields))!;
    assert.deepEqual([got.outcome, got.price], ["unclear", undefined], JSON.stringify(fields));
  }
  assert.equal(realAnswer(call({ free: true, price: 400 }, { analysis: null }))!.outcome, "unclear", "no analysis at all");
  assert.equal(realAnswer(call({ free: true, price: 400 }, { status: "failed" }))!.outcome, "none");
  assert.equal(realAnswer(call({ free: true, price: 400 }, { transcript: [{ role: "agent", message: "Namaste?" }] }))!.outcome, "none", "nobody spoke back");
  assert.equal(realAnswer(call({ free: true, price: 400 }, { metadata: { phone_call: { call_result: "voicemail" } } }))!.outcome, "none");
  assert.equal(realAnswer(call({ free: true, price: 400 }, { metadata: { phone_call: { call_result: "no_answer" } } }))!.outcome, "none");
});

test("the customer chooses how many are rung", () => {
  const people = ["a", "b", "c", "d", "e", "f"].map((id) => person(id, "worker", { trades: ["Plumber"] }));
  assert.equal(shortlist({ customerId: "c1", trade: "Plumber", area: "Kamothe" }, people, []).length, 5, "five by default");
  assert.equal(shortlist({ customerId: "c1", trade: "Plumber", area: "Kamothe" }, people, [], 2).length, 2);
});

test("a location picks the nearest area the workers live in", () => {
  assert.equal(nearestArea({ lat: 19.045, lng: 73.072 }), "Kharghar");
  assert.equal(nearestArea({ lat: 18.99, lng: 73.12 }), "Panvel");
  assert.ok(Math.abs(kmBetween({ lat: 19.0196, lng: 73.0975 }, { lat: 19.0473, lng: 73.0699 }) - 4.2) < 0.3, "Kamothe to Kharghar is about 4 km");
});

test("only an Indian mobile can be checked, and check calls are rationed", () => {
  assert.ok(isIndianMobile("+919820012345"));
  for (const bad of ["9820012345", "+91982001234", "+9198200123456", "+915820012345", "+14155550100", "+91 9820012345"]) assert.equal(isIndianMobile(bad), false, bad);
  const now = Date.parse("2026-12-01T10:00:00Z"), min = 60_000;
  assert.equal(verifyLimit([], "+919820012345", now), null);
  assert.match(verifyLimit([{ phone: "+919820012345", at: now - 9 * min }], "+919820012345", now)!, /ten minutes/);
  assert.equal(verifyLimit([{ phone: "+919820012345", at: now - 11 * min }], "+919820012345", now), null);
  const ten = Array.from({ length: 10 }, (_, i) => ({ phone: `+9198200000${10 + i}`, at: now - 50 * min }));
  assert.match(verifyLimit(ten, "+919820012345", now)!, /last hour/);
  assert.equal(verifyLimit(ten.map((s) => ({ ...s, at: now - 61 * min })), "+919820012345", now), null, "older starts no longer count");
});
