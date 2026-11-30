// Sample data for the landing page demo. Nothing here is a real person or a real call.

export type Outcome = "idle" | "calling" | "free" | "busy" | "none" | "unclear";

export type Worker = {
  id: string;
  name: string;
  area: string;
  /** Shown masked, the way the product hides a number until a deal is agreed. */
  maskedNumber: string;
  /** What the customer already knows about this worker before any call. */
  tag: string;
  /** Milliseconds after the calls start at which this worker's answer arrives. */
  answersAfter: number;
  result: Exclude<Outcome, "idle" | "calling">;
  price?: string;
  when?: string;
  whenLong?: string;
  record?: string;
  stateLabel?: string;
  note?: string;
};

export const WORKERS: Worker[] = [
  { id: "ramesh", name: "Ramesh", area: "Kamothe", maskedNumber: "98•• ••• 412", tag: "You hired him in March", answersAfter: 1500, result: "free", price: "₹300", when: "6 pm", whenLong: "Today, 6:00 pm", record: "23 jobs. 5 customers hired him again." },
  { id: "suresh", name: "Suresh", area: "Kharghar", maskedNumber: "97•• ••• 088", tag: "11 jobs on record", answersAfter: 2400, result: "free", price: "₹350", when: "7:30 pm", whenLong: "Today, 7:30 pm", record: "11 jobs. On time in 10 of them." },
  { id: "imran", name: "Imran", area: "Kamothe", maskedNumber: "99•• ••• 731", tag: "31 jobs on record", answersAfter: 4300, result: "none", stateLabel: "No answer", note: "One more try in ten minutes. After that it leaves him alone." },
  { id: "deepak", name: "Deepak", area: "Panvel", maskedNumber: "98•• ••• 560", tag: "8 jobs on record", answersAfter: 3100, result: "busy", stateLabel: "Busy today", note: "He can come tomorrow after 11." },
  { id: "anil", name: "Anil", area: "Kalamboli", maskedNumber: "90•• ••• 207", tag: "New this month", answersAfter: 3700, result: "unclear", stateLabel: "Unclear", note: 'He said "dekhna padega". No price guessed.' },
];

export type Trade = { en: string; hi: string };

const TRADES: Array<[RegExp, Trade]> = [
  [/\bac\b|thanda|cool|fridge/i, { en: "AC mechanic", hi: "एसी मैकेनिक" }],
  [/nal|tap|leak|pipe|paani|geyser|flush/i, { en: "Plumber", hi: "नल फिटिंग" }],
  [/pankha|fan|switch|spark|light|bijli|wiring|bulb/i, { en: "Electrician", hi: "इलेक्ट्रीशियन" }],
  [/paint|rang|deewar|wall/i, { en: "Painter", hi: "रंगकाम" }],
  [/darwaza|door|almari|furniture|wood|table|khidki/i, { en: "Carpenter", hi: "सुतार" }],
  [/kapde|silai|tailor|blouse|pant/i, { en: "Tailor", hi: "दर्ज़ी" }],
];

/** Guesses the kind of worker a spoken request needs. Falls back to a general handyman. */
export function tradeFor(need: string): Trade {
  for (const [pattern, trade] of TRADES) if (pattern.test(need)) return trade;
  return { en: "Mistri", hi: "मिस्त्री" };
}

/** The trade as a plural noun for a sentence: "plumbers", "AC mechanics", or "workers" for the general case. */
export function tradePlural(trade: Trade): string {
  if (trade.en === "Mistri") return "workers";
  const word = trade.en.startsWith("AC ") ? trade.en : trade.en.toLowerCase();
  return word + "s";
}

export const DEFAULT_NEED = "AC thanda nahi kar raha";

export const EXAMPLES = ["Nal tapak raha hai", "Deewar paint karni hai", "Almari ka darwaza theek karna hai"];

/** What the microphone button "hears" in this demo, one per press. */
export const SPOKEN = ["Geyser garam nahi ho raha", "Pankha lagana hai", "Blouse ki silai karni hai"];

/** English for the Hindi requests the page offers, shown under the bubble so nobody has to guess. */
export const GLOSS: Record<string, string> = {
  "AC thanda nahi kar raha": "The AC isn't cooling",
  "Nal tapak raha hai": "The tap is dripping",
  "Deewar paint karni hai": "A wall needs painting",
  "Almari ka darwaza theek karna hai": "The cupboard door needs fixing",
  "Geyser garam nahi ho raha": "The geyser isn't heating",
  "Pankha lagana hai": "A fan needs fitting",
  "Blouse ki silai karni hai": "A blouse needs stitching",
};
