/**
 * Where the records live: one JSON file (data/hire.json, or wherever HIRE_DATA points), read once and written after
 * every change. The first run fills it with sample workers and a history of finished jobs, so that records, the
 * calling order and the trust rules have something to work on. Nothing in the sample data is a real person.
 * Voice clips are kept as files beside it.
 */
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { act, offer, type Ask, type Deal, type Person } from "./engine";

export type Data = { people: Person[]; asks: Ask[]; deals: Deal[] };

export const newId = (bytes = 5) => randomBytes(bytes).toString("hex");

/* ---------- Sample data ---------- */

const WORKERS: Array<[id: string, name: string, area: string, visit: number, trades: string[], jobs: number]> = [
  ["ramesh", "Ramesh", "Kamothe", 300, ["AC mechanic", "Electrician"], 23],
  ["suresh", "Suresh", "Kharghar", 350, ["AC mechanic"], 11],
  ["imran", "Imran", "Kamothe", 300, ["AC mechanic", "Plumber"], 31],
  ["deepak", "Deepak", "Panvel", 400, ["AC mechanic", "Electrician"], 8],
  ["anil", "Anil", "Kalamboli", 250, ["AC mechanic", "Plumber"], 0],
  ["salim", "Salim", "Kharghar", 250, ["Plumber"], 14],
  ["ganesh", "Ganesh", "Kamothe", 200, ["Plumber", "Painter"], 9],
  ["prakash", "Prakash", "Panvel", 250, ["Plumber", "Carpenter"], 5],
  ["mahesh", "Mahesh", "Kharghar", 200, ["Electrician"], 12],
  ["javed", "Javed", "Kamothe", 250, ["Electrician", "Carpenter"], 6],
  ["bharat", "Bharat", "Kamothe", 300, ["Carpenter"], 10],
  ["karim", "Karim", "Kharghar", 300, ["Carpenter", "Painter"], 7],
  ["santosh", "Santosh", "Kalamboli", 500, ["Painter"], 6],
  ["dinesh", "Dinesh", "Belapur", 450, ["Painter", "Carpenter", "Electrician"], 4],
  ["sunil", "Sunil", "Panvel", 400, ["Painter"], 0],
  ["rekha", "Rekha", "Kamothe", 100, ["Tailor"], 15],
  ["farida", "Farida", "Kharghar", 120, ["Tailor"], 5],
  ["meena", "Meena", "Panvel", 100, ["Tailor"], 0],
  // Eight jobs in two days, all from accounts that have hired nobody else: what a faked record looks like.
  ["vicky", "Vicky", "Kamothe", 250, ["AC mechanic"], 0],
];

const WORK: Record<string, Array<[string, number]>> = {
  "AC mechanic": [["AC service", 450], ["AC not cooling", 300], ["Gas refill", 2100]],
  Plumber: [["Tap repair", 350], ["Geyser fitting", 600], ["Pipe leak", 500]],
  Electrician: [["Fan fitting", 200], ["Switchboard repair", 350], ["Wiring check", 500]],
  Carpenter: [["Cupboard door repair", 400], ["Door lock fitting", 350], ["Bed repair", 700]],
  Painter: [["One wall painted", 1800], ["Touch-up", 900]],
  Tailor: [["Blouse stitching", 450], ["Trouser alteration", 120]],
};
const AREAS = ["Kamothe", "Kharghar", "Panvel", "Kalamboli", "Belapur", "Nerul"];
const HOUSEHOLDS = ["Asha", "Vikram", "Nikhil", "Pooja", "Farhan", "Sneha", "Rohit", "Kavita", "Amit", "Divya", "Sameer", "Lata", "Harsh", "Neha", "Yusuf", "Priya", "Arjun", "Shreya", "Manoj", "Tanvi", "Irfan", "Geeta", "Kunal", "Rupa"];

function phone(seed: number) {
  return `9${String(800000000 + ((seed * 7919) % 199999999)).padStart(9, "0")}`;
}

/** One finished job with everything said in order, dated in the past. */
function pastJob(data: Data, customerId: string, worker: Person, trade: string, work: string, price: number, area: string, at: Date, opts: { late?: boolean; reference?: string; flag?: [string, string] } = {}) {
  let clock = at.getTime();
  const tick = (minutes: number) => new Date((clock += minutes * 60_000)).toISOString();
  const deal = offer({ id: newId(), token: newId(8), askId: "", customerId, workerId: worker.id, work, trade, when: "", area, address: `${area}, Sector ${1 + (clock % 30)}`, lang: "hi" }, price, tick(0));
  act(deal, "worker", { do: "confirm" }, tick(1));
  if (opts.late) act(deal, "worker", { do: "late", minutes: 20 }, tick(200));
  act(deal, "worker", { do: "done" }, tick(300));
  act(deal, "customer", { do: "done" }, tick(4));
  act(deal, "customer", { do: "pay", amount: price, method: clock % 2 ? "upi" : "cash" }, tick(2));
  act(deal, "worker", { do: "confirm-pay", ref: deal.entries.length }, tick(1));
  if (opts.reference) act(deal, "customer", { do: "reference", said: opts.reference, phrase: "neela darwaza" }, tick(5));
  if (opts.flag) {
    act(deal, "customer", { do: "flag", said: opts.flag[0] }, tick(3 * 24 * 60));
    act(deal, "worker", { do: "reply", said: opts.flag[1] }, tick(90));
  }
  data.deals.push(deal);
}

export function seed(): Data {
  const data: Data = { people: [], asks: [], deals: [] };
  WORKERS.forEach(([id, name, area, visit, trades], i) => data.people.push({ id, name, phone: phone(i + 1), area, role: "worker", joined: "2026-03-02T05:30:00.000Z", trades, visit }));
  HOUSEHOLDS.forEach((name, i) => data.people.push({ id: `h${i}`, name, phone: phone(100 + i), area: AREAS[i % AREAS.length], role: "customer", joined: "2026-03-01T05:30:00.000Z" }));
  const start = Date.parse("2026-03-10T04:30:00.000Z"), end = Date.parse("2026-11-24T04:30:00.000Z");
  let turn = 0;
  for (const [id, , , , trades, jobs] of WORKERS) {
    const worker = data.people.find((p) => p.id === id)!;
    // Ramesh's customers are set so that his page reads: 23 jobs, 17 customers, 5 hired him again.
    const order = id === "ramesh" ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 0, 1, 2, 3, 4, 0] : null;
    for (let j = 0; j < jobs; j++) {
      const household = order ? order[j] : (turn += 5) % HOUSEHOLDS.length;
      const trade = trades[j % trades.length];
      const [work, price] = WORK[trade][(j + household) % WORK[trade].length];
      const at = new Date(start + ((end - start) * (j + 0.5)) / jobs + (household % 5) * 3_600_000);
      pastJob(data, `h${household}`, worker, trade, work, price, AREAS[(household + j) % AREAS.length], at, {
        late: id === "ramesh" ? [6, 13, 19].includes(j) : j % 9 === 4,
        reference: j === 2 ? "Time pe aaya, kaam saaf kiya. Paise utne hi liye jitne bole the." : j === 7 ? "Do baar bulaya hai, dono baar theek kaam kiya." : undefined,
        flag: id === "imran" && j === 20 ? ["Ek hafte mein nal phir tapakne laga.", "Washer kharab nikla, agle din aakar badal diya."] : undefined,
      });
    }
  }
  // The faked record: four accounts that have only ever dealt with Vicky, eight jobs, one area, two days.
  const vicky = data.people.find((p) => p.id === "vicky")!;
  for (let f = 0; f < 4; f++) data.people.push({ id: `f${f}`, name: ["Bunty", "Sonu", "Monu", "Pintu"][f], phone: phone(300 + f), area: "Kamothe", role: "customer", joined: "2026-11-18T05:30:00.000Z" });
  for (let j = 0; j < 8; j++) pastJob(data, `f${j % 4}`, vicky, "AC mechanic", "AC service", 450, "Kamothe", new Date(Date.parse("2026-11-19T05:00:00.000Z") + j * 5 * 3_600_000), { reference: j === 0 ? "Bahut badhiya kaam. Best mechanic." : undefined });
  return data;
}

/** A new visitor gets a short sample history, so "who did this last" and "you hired him before" have an answer. */
export function welcome(data: Data, id: string): Person {
  const person: Person = { id, name: "You", phone: phone(Number.parseInt(id.slice(0, 6), 16) % 9000), area: "Kamothe", role: "customer", joined: new Date().toISOString() };
  data.people.push(person);
  const find = (who: string) => data.people.find((p) => p.id === who)!;
  pastJob(data, id, find("ramesh"), "AC mechanic", "AC service", 450, "Kamothe", new Date("2026-03-14T05:00:00.000Z"));
  pastJob(data, id, find("salim"), "Plumber", "Tap repair", 350, "Kamothe", new Date("2026-08-09T06:00:00.000Z"));
  pastJob(data, id, find("mahesh"), "Electrician", "Fan fitting", 200, "Kamothe", new Date("2026-10-21T11:00:00.000Z"));
  return person;
}

/* ---------- The file ---------- */

function place(): string {
  if (process.env.HIRE_DATA) return process.env.HIRE_DATA;
  const local = join(process.cwd(), "data", "hire.json");
  try {
    mkdirSync(dirname(local), { recursive: true });
    return local;
  } catch {
    return join(tmpdir(), "hire", "hire.json");
  }
}

const held = globalThis as unknown as { __hire?: { data: Data; file: string } };

export function open(): Data {
  if (held.__hire) return held.__hire.data;
  const file = place();
  let data: Data | null = null;
  try {
    if (existsSync(file)) data = JSON.parse(readFileSync(file, "utf8")) as Data;
  } catch {
    data = null;
  }
  held.__hire = { data: data ?? seed(), file };
  if (!data) save();
  return held.__hire.data;
}

/** Writes the whole file to a temporary name and swaps it in, so a crash cannot leave half a file. */
export function save() {
  if (!held.__hire) return;
  const { data, file } = held.__hire;
  try {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file + ".tmp", JSON.stringify(data));
    renameSync(file + ".tmp", file);
  } catch {
    // A read-only disk: the records stay in memory for as long as the server runs.
  }
}

export function reset(): Data {
  open();
  held.__hire!.data = seed();
  save();
  return held.__hire!.data;
}

export function clipFile(id: string): string {
  open();
  const dir = join(dirname(held.__hire!.file), "clips");
  mkdirSync(dir, { recursive: true });
  return join(dir, id.replace(/[^a-z0-9]/g, "") + ".webm");
}
