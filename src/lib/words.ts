/**
 * What the product says out loud, in Hindi, Marathi and English. Each line comes back with its English meaning,
 * which the screen shows underneath, so that someone who reads only English can follow a Hindi or Marathi session.
 * The Marathi was written without a native speaker checking it.
 */
import type { Lang } from "./engine";

export const LANGS: Array<{ id: Lang; name: string; speech: string }> = [
  { id: "hi", name: "हिंदी", speech: "hi-IN" },
  { id: "mr", name: "मराठी", speech: "mr-IN" },
  { id: "en", name: "English", speech: "en-IN" },
];

const TRADE: Record<string, [hi: string, mr: string]> = {
  "AC mechanic": ["एसी मैकेनिक", "एसी मेकॅनिक"],
  Plumber: ["प्लंबर", "प्लंबर"],
  Electrician: ["इलेक्ट्रीशियन", "इलेक्ट्रिशियन"],
  Painter: ["पेंटर", "रंगारी"],
  Carpenter: ["बढ़ई", "सुतार"],
  Tailor: ["दर्ज़ी", "शिंपी"],
  Handyman: ["मिस्त्री", "मिस्त्री"],
};
const AREA: Record<string, [string, string]> = {
  Kamothe: ["कामोठे", "कामोठे"], Kharghar: ["खारघर", "खारघर"], Panvel: ["पनवेल", "पनवेल"], Kalamboli: ["कलंबोली", "कळंबोली"],
  "Near you": ["आपके आस-पास", "तुमच्या जवळपास"], Belapur: ["बेलापुर", "बेलापूर"], Nerul: ["नेरुल", "नेरूळ"], Vashi: ["वाशी", "वाशी"], Seawoods: ["सीवुड्स", "सीवूड्स"],
};
const pick = (lang: Lang, pair: [string, string] | undefined, en: string) => (lang === "en" || !pair ? en : pair[lang === "hi" ? 0 : 1]);

/** "Today, by evening" or "Tomorrow, 6 pm", said in the listener's language. */
export function whenIn(lang: Lang, when: string): string {
  if (lang === "en") return when;
  const hi = lang === "hi";
  return when
    .replace("Day after tomorrow", hi ? "परसों" : "परवा").replace("Tomorrow", hi ? "कल" : "उद्या").replace("Today", "आज")
    .replace("by evening", hi ? "शाम तक" : "संध्याकाळपर्यंत").replace("morning", hi ? "सुबह" : "सकाळी").replace("afternoon", hi ? "दोपहर" : "दुपारी").replace("at night", hi ? "रात को" : "रात्री")
    .replace(/(\d{1,2}(?::\d{2})?) (am|pm)/, (_, clock: string, half: string) => (hi ? `${half === "am" ? "सुबह" : "शाम"} ${clock} बजे` : `${half === "am" ? "सकाळी" : "संध्याकाळी"} ${clock} वाजता`))
    .replace(",", "");
}

export type Line = { text: string; en: string };

/** The three short Hindi phrases a real call's agent puts in its script as {{job}}, {{area}} and {{when}}. */
export function callVars(n: { trade: string; when: string; area: string }) {
  return { job: `${pick("hi", TRADE[n.trade], n.trade)} का काम`, area: pick("hi", AREA[n.area], n.area), when: whenIn("hi", n.when) };
}

export const say = {
  /** Read back what was understood, before anyone is called. */
  readback(lang: Lang, n: { trade: string; when: string; area: string }): Line {
    const en = `You need: ${n.trade}. ${n.when}, ${n.area === "Near you" ? "near you" : `in ${n.area}`}. Is that right?`;
    const trade = pick(lang, TRADE[n.trade], n.trade), area = pick(lang, AREA[n.area], n.area), when = whenIn(lang, n.when);
    if (lang === "hi") return { text: `आपको ${trade} चाहिए। ${when}, ${area} में। सही है?`, en };
    if (lang === "mr") return { text: `तुम्हाला ${trade} हवा आहे. ${when}, ${area} मध्ये. बरोबर आहे का?`, en };
    return { text: en, en };
  },
  calling(lang: Lang, count: number): Line {
    const en = `Calling ${count} workers now.`;
    if (lang === "hi") return { text: `${count} लोगों को फ़ोन लगा रही हूँ।`, en };
    if (lang === "mr") return { text: `${count} जणांना फोन लावत आहे.`, en };
    return { text: en, en };
  },
  /** The answers, said back: how many are free, and the first one's time, charge and record. */
  answers(lang: Lang, a: { free: number; name?: string; when?: string; price?: number; jobs?: number; repeat?: number }): Line {
    if (!a.free || !a.name) {
      const en = "Nobody is free right now. I can try again in ten minutes.";
      if (lang === "hi") return { text: "अभी कोई फ्री नहीं है। मैं दस मिनट में फिर कोशिश कर सकती हूँ।", en };
      if (lang === "mr") return { text: "आत्ता कोणी मोकळे नाही. मी दहा मिनिटांनी पुन्हा प्रयत्न करू शकते.", en };
      return { text: en, en };
    }
    const record = a.jobs ? ` He has done ${a.jobs} jobs here${a.repeat ? `, and ${a.repeat} customers hired him again` : ""}.` : " He is new here.";
    const en = `${a.free} ${a.free === 1 ? "is" : "are"} free. ${a.name} can come ${a.when}, visit charge ${a.price} rupees.${record}`;
    const when = whenIn(lang, a.when ?? "");
    if (lang === "hi") return { text: `${a.free} लोग फ्री हैं। ${a.name} ${when} आ सकता है, विज़िट चार्ज ${a.price} रुपये। ${a.jobs ? `उसने ${a.jobs} काम किए हैं${a.repeat ? `, ${a.repeat} ग्राहकों ने दोबारा बुलाया` : ""}।` : "वह यहाँ नया है।"}`, en };
    if (lang === "mr") return { text: `${a.free} जण मोकळे आहेत. ${a.name} ${when} येऊ शकतो, व्हिजिट चार्ज ${a.price} रुपये. ${a.jobs ? `त्याने ${a.jobs} कामे केली आहेत${a.repeat ? `, ${a.repeat} ग्राहकांनी पुन्हा बोलावले` : ""}.` : "तो इथे नवीन आहे."}`, en };
    return { text: en, en };
  },
  /** The deal, read to each side before they say yes. */
  deal(lang: Lang, d: { work: string; when: string; price: number; area: string }): Line {
    const en = `The work: ${d.work}. When: ${d.when}. Visit charge: ${d.price} rupees. In ${d.area}. Do you say yes?`;
    const when = whenIn(lang, d.when), area = pick(lang, AREA[d.area], d.area);
    if (lang === "hi") return { text: `काम: ${d.work}। समय: ${when}। विज़िट चार्ज: ${d.price} रुपये। जगह: ${area}। क्या आप हाँ कहते हैं?`, en };
    if (lang === "mr") return { text: `काम: ${d.work}. वेळ: ${when}. व्हिजिट चार्ज: ${d.price} रुपये. ठिकाण: ${area}. तुम्ही हो म्हणता का?`, en };
    return { text: en, en };
  },
  /** What the AI says when it phones a worker. Shown in the app; spoken on a real call. */
  intro(lang: Lang, d: { trade: string; when: string; area: string }): Line {
    const en = `Namaste. I am an AI assistant calling for a customer. This call is recorded for the job record. There is ${d.trade} work in ${d.area}, ${d.when}. Are you free? What will it cost? When can you come?`;
    const area = pick(lang, AREA[d.area], d.area), when = whenIn(lang, d.when), trade = pick(lang, TRADE[d.trade], d.trade);
    if (lang === "hi") return { text: `नमस्ते, मैं एक AI सहायक हूँ, एक ग्राहक की तरफ़ से बोल रही हूँ। यह बात काम के रिकॉर्ड के लिए रिकॉर्ड हो रही है। ${area} में ${trade} का काम है, ${when}। क्या आप फ्री हैं? कितना लगेगा? कब तक आ सकते हैं?`, en };
    if (lang === "mr") return { text: `नमस्कार, मी एक AI सहाय्यक आहे, एका ग्राहकाच्या वतीने बोलत आहे. हे बोलणे कामाच्या नोंदीसाठी रेकॉर्ड होत आहे. ${area} मध्ये ${trade} चे काम आहे, ${when}. तुम्ही मोकळे आहात का? किती लागेल? कधी येऊ शकता?`, en };
    return { text: en, en };
  },
  agreed(lang: Lang): Line {
    const en = "Both of you said yes. The deal is recorded.";
    if (lang === "hi") return { text: "दोनों ने हाँ कहा। सौदा रिकॉर्ड हो गया।", en };
    if (lang === "mr") return { text: "दोघांनी हो म्हटले. सौदा नोंदवला गेला.", en };
    return { text: en, en };
  },
  memory(lang: Lang, m: { found: boolean; worker?: string; work?: string; price?: number; date?: string }): Line {
    if (!m.found) {
      const en = "I could not find a finished job like that in your record.";
      if (lang === "hi") return { text: "आपके रिकॉर्ड में ऐसा कोई काम नहीं मिला।", en };
      if (lang === "mr") return { text: "तुमच्या नोंदीत असे काम सापडले नाही.", en };
      return { text: en, en };
    }
    const en = `${m.worker} did it: ${m.work}, on ${m.date}, for ${m.price} rupees.`;
    if (lang === "hi") return { text: `${m.worker} ने किया था: ${m.work}, ${m.date} को, ${m.price} रुपये में।`, en };
    if (lang === "mr") return { text: `${m.worker} ने केले होते: ${m.work}, ${m.date} रोजी, ${m.price} रुपयांत.`, en };
    return { text: en, en };
  },
};

/** Whether what was heard is a yes, in any of the three languages. */
export const isYes = (heard: string) => /\b(haa?n|ha|yes|yeah|ho|hoy|theek|thik|sahi|ok|okay|bilkul)\b|हाँ|हां|हा|हो|होय|ठीक|सही|बिल्कुल/i.test(heard);
export const isNo = (heard: string) => /\b(nahi+n?|na|no|nako|galat)\b|नहीं|नही|नाही|नको|गलत/i.test(heard);

/** Two random words the customer must say while recording a reference, so a prepared clip cannot be played in. */
export function phrase(): string {
  const a = ["neela", "peela", "hara", "lal", "safed"], b = ["darwaza", "pankha", "kursi", "khidki", "chabi"];
  return `${a[Math.floor(Math.random() * a.length)]} ${b[Math.floor(Math.random() * b.length)]}`;
}
