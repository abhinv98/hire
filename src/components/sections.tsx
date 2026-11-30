/* eslint-disable @next/next/no-img-element -- the halftone prints must be served as they are; resampling blurs the dots */
import { CREDITS } from "@/lib/credits";
import { Console } from "./console";
import { Ask, TryButton } from "./hero";
import { Logo } from "./logo";
import { Shake } from "./shake";

const delay = (i: number) => ({ "--i": i }) as React.CSSProperties;

/** Where this part of the page falls in the example call. The page reads top to bottom as one call. */
function At({ time, children = "into the call" }: { time: string; children?: React.ReactNode }) {
  return <p className="at"><b>{time}</b><span>{children}</span></p>;
}

/** The top bar. It scrolls away; the call pill takes over from there. */
export function Nav() {
  return (
    <header className="nav wrap">
      <Logo />
      <nav className="nav__links" aria-label="Sections">
        <a href="#product">Five phones</a>
        <a href="#deal">The deal</a>
        <a href="#record">The record</a>
        <a href="#workers">For workers</a>
        <a href="#rules">Rules</a>
      </nav>
      <a className="pk-btn pk-btn--quiet nav__app" href="/app">Open the app</a>
      <TryButton />
    </header>
  );
}

/** Why this exists: how finding local help goes today. */
export function Problem() {
  return (
    <section className="problem wrap">
      <div className="problem__text">
        <h2 className="reveal">Today, local work runs on painted walls and luck.</h2>
        <p className="reveal" style={delay(1)}>You find a number on a wall or in a relative&apos;s phone. The first one says not today. The second doesn&apos;t pick up. By evening you have made ten calls and still don&apos;t know what it will cost.</p>
        <figure className="print print--small reveal" style={delay(2)}>
          <img src="/img/chowk.png" width={1200} height={641} loading="lazy" alt="Men sitting on a low wall at a road junction in Goa, waiting to be picked for a day's work." />
          <figcaption>It is worse on the other side. This is a labour chowk in Goa: a street corner where men wait from early morning for someone to offer a day&apos;s work.</figcaption>
        </figure>
      </div>
      <figure className="print print--bleed reveal" style={delay(1)}>
        <img src="/img/wall.png" width={1600} height={822} loading="lazy" alt="A wall in India with a name and two phone numbers painted on it by hand." />
        <div className="print__thread" aria-label="How those calls usually go">
          <p className="say__b say__b--them">Not today.</p>
          <p className="say__b say__b--them"><span className="dots" aria-label="No answer"><i /><i /><i /></span></p>
          <p className="say__b say__b--you">Ten calls. Nobody free.</p>
        </div>
        <figcaption>A name and two numbers painted on a wall. For most local work, this is the whole listing.</figcaption>
      </figure>
    </section>
  );
}

type Line = { name: string; area: string; took: string; state: string; tone: "free" | "no" | "busy"; quote?: string; note?: string };
const BOARD: Line[] = [
  { name: "Ramesh", area: "Kamothe", took: "0:31", state: "Free", tone: "free", quote: "₹300 to come and look. I can be there by 6." },
  { name: "Suresh", area: "Kharghar", took: "0:38", state: "Free", tone: "free", quote: "₹350 visit charge. After 7:30." },
  { name: "Imran", area: "Kamothe", took: "0:45", state: "No answer", tone: "no", note: "Rang out. hire tries once more in ten minutes, then leaves him alone." },
  { name: "Deepak", area: "Panvel", took: "0:22", state: "Busy", tone: "busy", quote: "Not today. Tomorrow after 11." },
  { name: "Anil", area: "Kalamboli", took: "0:41", state: "Unclear", tone: "no", quote: "Dekhna padega.", note: "That means \"I'll have to see\". hire does not guess a price from it." },
];

/** The five calls, laid out as a board: who was rung, how long it took, and what came back. */
export function Board() {
  return (
    <section className="wrap" id="product">
      <div className="head reveal">
        <div>
          <At time="0:04" />
          <h2>Five phones ring at once.</h2>
        </div>
        <p>You never dial. Each call runs 45 seconds at most and asks three things: are you free, what will it cost, when can you come.</p>
      </div>
      <ol className="board">
        {BOARD.map((line, i) => (
          <li key={line.name} className="reveal" style={delay(i)} data-tone={line.tone}>
            <span className="board__took">{line.took}</span>
            <h3>{line.name}</h3>
            <span className="board__area">{line.area}</span>
            <b className="board__state">{line.state}</b>
            <p className="board__said">
              {line.quote && <q>{line.quote}</q>}
              {line.note && <span>{line.note}</span>}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** The demo itself: the request box, and the call it starts. The page's clock starts here. */
export function Try() {
  return (
    <section className="try wrap" id="try">
      <div className="head reveal">
        <div>
          <At time="0:00">the call starts</At>
          <h2>Your turn. Say what needs doing.</h2>
        </div>
        <p>Type one sentence, or tap the mic. hire rings five workers and tells you what each one said.</p>
      </div>
      <div className="try__ask"><Ask id="say" /></div>
      <div className="stage">
        <Console />
        <p className="stage__note">A demo. Nobody&apos;s phone is ringing: the workers, voices and calls on this page are made up.</p>
      </div>
    </section>
  );
}

/** The deal: a handshake drawn from life that plays as you scroll, and the four things the two of you have agreed. */
export function Deal() {
  return (
    <section className="band band--yellow deal" id="deal">
      <Shake>
        <div className="head">
          <div>
            <At time="0:49" />
            <h2>The price is fixed before the work.</h2>
          </div>
          <p>hire reads the deal out to both of you. It counts only when you both say yes, and each of you keeps a copy.</p>
        </div>
      </Shake>
    </section>
  );
}

const LEDGER = [
  ["12 Nov", "AC service", "₹450", "On time"],
  ["3 Nov", "Gas refill", "₹2,100", "On time"],
  ["28 Oct", "Fan fitting", "₹200", "20 min late"],
  ["19 Oct", "AC not cooling", "₹300 + ₹650", "On time"],
];
const LATE = new Set([6, 13, 19]);

/** What is left when the call is over: a page for the worker that fills itself in. */
export function Record() {
  return (
    <section className="record wrap" id="record">
      <div className="record__text reveal">
        <At time="1:12">and the call is over</At>
        <h2>Every deal adds a line to a record.</h2>
        <p>Every finished job adds a line to the worker&apos;s page. There are no stars to give and nothing to pay for a better place. The page decides who gets called first.</p>
        <p className="record__you"><b>He has a page on you too.</b> Paid as agreed in 9 of 9 jobs. He hears it before he says yes.</p>
      </div>
      <div className="ledger reveal" style={delay(1)} data-ui>
        <div className="ledger__head">
          <div><h3>Ramesh</h3><span>AC mechanic, Kamothe</span></div>
          <span className="pk-chip pk-chip--yes">Free today</span>
        </div>
        <table>
          <thead><tr><th>Date</th><th>Work</th><th>Paid</th><th>Came</th></tr></thead>
          <tbody>{LEDGER.map((row) => <tr key={row[0]}>{row.map((cell, i) => <td key={i}>{cell}</td>)}</tr>)}</tbody>
        </table>
        <div className="ledger__strip">
          <div className="ledger__grid" aria-hidden="true">{Array.from({ length: 23 }, (_, i) => <i key={i} data-late={LATE.has(i) || undefined} />)}</div>
          <p>One square per job since March. The filled ones were on time.</p>
        </div>
        <dl className="ledger__sums">
          <div><dt>23</dt><dd>jobs</dd></div>
          <div><dt>20</dt><dd>on time</dd></div>
          <div><dt>5</dt><dd>customers hired him again</dd></div>
        </dl>
        <p className="ledger__small">A sample page. Prices are what was paid that day, never a rate card.</p>
      </div>
    </section>
  );
}

const FOR_WORKERS = [
  "Say what you charge and when you can come. That is the whole pitch.",
  "Hear how a customer has paid before you say yes.",
  "Finished jobs become your record, and the record brings the next call.",
  "Say \"don't call again\" once and the calls stop.",
];

export function Workers() {
  return (
    <section className="band band--ink" id="workers">
      <div className="workers wrap">
        <div className="workers__text reveal">
          <h2>For workers, it is just a phone call.</h2>
          <p>No app to install and no profile to keep up. A basic handset is enough. Jobs near you ring your phone between nine in the morning and eight at night.</p>
          <ul>
            {FOR_WORKERS.map((line) => <li key={line}>{line}</li>)}
          </ul>
        </div>
        <figure className="print reveal" style={delay(1)}>
          <img src="/img/carpenter.png" width={1100} height={938} loading="lazy" alt="A carpenter sitting on a workshop floor, working a piece of wood by hand." />
          <figcaption>The person who picks up is in the middle of a job, so every call is short.</figcaption>
        </figure>
      </div>
    </section>
  );
}

const RULES: Array<[string, string]> = [
  ["It says it is an AI.", "In the first line of every call, along with the fact that the call is recorded."],
  ["It rings only people who agreed.", "Workers opt in to get these calls. It never phones a stranger."],
  ["Nine to eight, and one retry.", "Calls go out between 9 am and 8 pm. A missed call gets one more try, then it stops."],
  ["It never guesses a price.", "A vague answer goes down as unclear, and you are told so."],
  ["Nothing is shared early.", "No phone number and no address until both of you have said yes."],
  ["It takes no side.", "If a job goes wrong, both of you hear the clip of what was agreed."],
];

export function Rules() {
  return (
    <section className="wrap" id="rules">
      <div className="head reveal">
        <h2>Six rules the AI doesn&apos;t get to break.</h2>
        <p>An AI that phones people needs limits it cannot talk its way around. These are built in.</p>
      </div>
      <ol className="rules">
        {RULES.map(([title, text], i) => (
          <li key={title} className="reveal" style={delay(i % 2)}><b>{i + 1}</b><h3>{title}</h3><p>{text}</p></li>
        ))}
      </ol>
    </section>
  );
}

const QUESTIONS: Array<[string, string]> = [
  ["Do I have to type?", "No. Every step can be spoken, by you and by the worker. The text box is there if you would rather type."],
  ["Which languages does it speak?", "Hindi, Marathi and English in this build. You hear the deal in yours, and the worker hears it in theirs."],
  ["What if the work is bad?", "You reopen the job. Both of you hear the clip of what was said and sort it out. hire does not take sides."],
  ["Is the deal a contract?", "We make no legal claim. hire keeps what was said, by whom and when, so nobody has to argue from memory."],
  ["What does it cost?", "Nothing in this build. Who pays for the calls later is still open, and we would rather say so than pretend."],
  ["Can a worker pay to be called first?", "No. The order comes from their record and from who you have hired before."],
];

export function Questions() {
  return (
    <section className="asked wrap" id="faq">
      <h2 className="reveal">People ask.</h2>
      <dl>
        {QUESTIONS.map(([q, a], i) => (
          <div key={q} className="reveal" style={delay(i % 2)}><dt>{q}</dt><dd>{a}</dd></div>
        ))}
      </dl>
    </section>
  );
}

const CALL_LINKS: Array<[string, string, string]> = [["#try", "Hear one", "0:00"], ["#product", "Five phones", "0:04"], ["#deal", "The deal", "0:49"], ["#record", "The record", "1:12"]];
const PEOPLE_LINKS: Array<[string, string, string]> = [["#workers", "For workers", "no app"], ["#rules", "Rules", "6"], ["#faq", "Questions", "6"]];

function Rows({ title, links }: { title: string; links: Array<[string, string, string]> }) {
  return (
    <nav className="foot__col" aria-label={title}>
      <h3>{title}</h3>
      {links.map(([href, label, value]) => <a key={href} href={href}><span>{label}</span><i aria-hidden="true" /><b>{value}</b></a>)}
    </nav>
  );
}

/** The foot is the tear-off end of the slip: the call is over, the lines are itemised, and the total is nothing. */
export function Footer() {
  const used = [CREDITS[3]];
  return (
    <footer className="foot">
      <div className="wrap">
        <div className="foot__head">
          <p className="foot__ended">Call ended<b>1:12</b></p>
          <Logo />
        </div>
        <hr className="foot__perf" />
        <div className="foot__cols">
          <div className="foot__about">
            <p>You say hi. It hires.</p>
            <p>A weekend build for hiring local workers by voice. The workers, voices and calls on this page are made up.</p>
          </div>
          <Rows title="The call" links={CALL_LINKS} />
          <Rows title="People" links={PEOPLE_LINKS} />
        </div>
        <div className="foot__total">
          <span>What it costs to try</span>
          <b>₹0</b>
          <TryButton />
        </div>
        <p className="foot__small">
          Photograph, printed as a halftone:{" "}
          {used.map((c) => <span key={c.page}><a href={c.page}>&quot;{c.title}&quot;</a> by {c.creator}, <a href={c.licenseUrl}>{c.license}</a>. </span>)}
          Type: Anek by Ek Type, Hanken Grotesk and Montserrat, SIL Open Font License.
          The face in the headline and the story is a hand-drawn sketch of the person who built this. The rest of the story is drawn in code to match it. The handshake is traced from a Mixkit stock clip.
        </p>
      </div>
    </footer>
  );
}
