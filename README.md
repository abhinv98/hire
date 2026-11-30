# hire

You say what needs doing. hire rings the workers near you at once, tells you who is free and what they will charge, and records the deal in both voices. Every finished job becomes part of the worker's record, and that record decides who gets rung first next time.

Built for India Runs on Voice (Scaler x Wispr Flow), Round 2.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. **No keys, accounts or environment variables are needed.**

With Docker (one command, then open http://localhost:3000):

```bash
docker compose up
```

Try it without installing anything: https://hire-production-e9808c66.up.railway.app

Other commands:

```bash
npm test          # the deal engine's rules, 13 tests
npm run build     # production build
npm start         # serve the production build
npm run lint      # eslint
```

## What to try

There are two parts: the front page at `/`, and the working app at `/app`.

**The whole flow, on two screens (about three minutes):**

1. Open `/app`. Tap **Tap and speak** and say what you need (Chrome or Edge), or press one of the examples, or type. Choose Hindi, Marathi or English at the top right.
2. It reads back what it understood. Say or press **Haan**.
3. Five workers are rung at once. Two are free, one does not answer, one is busy, one is unclear. The answers are said back to you with each worker's record.
4. Press **Hire**. You get a link: open it on a second phone on the same network, or in another tab. That is the worker's side.
5. On the worker's screen, hear the deal and press **Haan**. Only now does each side see the other's number.
6. Try the rest from either side: running late, a new price that counts only if the customer says yes, a payment that counts only when the receiver confirms it, work done, a spoken reference, a complaint and the worker's reply.
7. Open the worker's record (`/p?id=ramesh`). The job you just closed is on it. Compare it with `/p?id=vicky`, a record faked with four friends' accounts, which the trust rules refuse to count.
8. Back on `/app`, ask your record: "AC pichhle saal kisne theek kiya tha?"

`node scripts/check/flow.mjs` plays this whole flow against the running server as both people and checks 25 things on the way.

## What is real and what is simulated

| Part | In this build |
|---|---|
| Hearing and speaking | Real. The browser's own speech recognition and speech synthesis, in Hindi, Marathi and English. Speech recognition needs Chrome or Edge; the text box works everywhere and takes Wispr Flow dictation. |
| Understanding the request | Real, by fixed rules (no model): the kind of work, the time and the area are picked out of the sentence. |
| Who gets rung, and in what order | Real: people you hired before, then the strongest counted records, then new workers. |
| The phone calls | **Simulated** (unless live calls are set up, see below). Nobody's phone rings. Each worker's answer is scripted. AI calls in India must be declared to the operator in advance (TRAI, September 2026), which needs a calling provider account. |
| The deal record | Real: every step is an entry, sealed with SHA-256 against the one before it. Nothing is edited or deleted. |
| Money | Real rules: a payment counts only when the receiver confirms it. The UPI link is a sample with no account behind it. |
| The worker's record and the trust rules | Real, worked out from finished jobs: customers are weighed by how many different workers they have hired, bunched-up jobs are set aside, and nothing is shown as a track record until it is one. |
| The people | **Made up.** Nineteen sample workers and a history of finished jobs are created on first run. |
| Sign-in | None. A customer is whoever holds the id their browser made; a worker is whoever holds the link. |

## Live calls (optional)

Without any of this, every call is simulated, as above. To ring real phones, set all four of these (see `.env.example`), or the first three plus `GOOGLE_PLACES_API_KEY` (below):

| Variable | What it is |
|---|---|
| `ELEVENLABS_API_KEY` | ElevenLabs API key. It stays on the server and never reaches the browser. |
| `HIRE_AGENT_ID` | The ElevenLabs agent that makes the call. It gets `{{job}}`, `{{area}}` and `{{when}}` in Hindi, and should collect three data fields: `free` (boolean), `price` (number, rupees) and `time` (string). |
| `HIRE_AGENT_PHONE_ID` | The ElevenLabs id of the Twilio number it calls from. |
| `HIRE_LIVE_NUMBERS` | Comma-separated phone numbers in E.164 form (`+91...`) of people who have agreed to be called. Ring only those. |

When all four are set, the first workers on the list are rung for real, one on each listed number, and the rest stay simulated. The screen says so at the top. A real call shows a "Real call" badge, the transcript and the recording; its answer is read from the collected fields, a price is taken only when the worker said he is free and named one, and a call with no answer after 3 minutes counts as no answer. If any of the four is missing, nothing changes: all calls are simulated.

**Real nearby workers from Google Maps.** Also set `GOOGLE_PLACES_API_KEY` (Places API, New) and the list comes from a Google Maps search for the work in the area (nearest first when the customer taps "Use my location"), keeping only places with a phone number. Each card shows the Google rating and review count instead of a hire record. All of them are rung at once:

- with `HIRE_LIVE_NUMBERS` set (test mode), your test phones ring in place of the shops, one each, so only as many places as test phones are used;
- without it, each place's own number is rung. Only do this with businesses that expect such calls.

With the Places key, the three ElevenLabs variables are enough for live mode (`HIRE_LIVE_NUMBERS` becomes optional). Without the ElevenLabs variables the Places key is not used, so a real shop is never shown with a made-up answer. If Google returns nobody with a phone, the sample workers are used and the screen says so. The key stays on the server.

**A visitor's own phone (Twilio).** Also set `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN` and /app shows "Try a real call on your own phone". A trial Twilio account calls only numbers it has verified, so:

1. The visitor types an Indian mobile number (+91 and ten digits) and presses "Verify my phone". If Twilio already lists it as verified, that is all; otherwise Twilio calls it and the page shows a six-digit code to key in.
2. After keying it in, "I have entered it" asks Twilio again, and the number is kept on that visitor's record.
3. From then on that phone is rung, once, in place of the first worker or place on the list (with Google Maps on, one place is shown). Check calls are limited to ten an hour in all and one per number per ten minutes, and the hourly cap on real calls still applies.

The number is shown only to the visitor who added it and is not logged. It is stored in the server's data file and wiped on redeploy (unless that file sits on a kept volume, as with `docker compose`).

A business found on Google Maps is rung on its own number only when `HIRE_DIAL_SHOPS=1` is set. Without it, the phones that ring are the test phones in `HIRE_LIVE_NUMBERS` or a visitor's own verified phone, and a visitor with neither gets simulated calls. A number already verified on the Twilio account can be taken only by the visitor who started its check.

## Where things are

| Path | What it is |
|---|---|
| `src/lib/engine.ts` | The rules: a deal and its steps, the seal, payments, understanding a request, the calling order, simulated calls, the worker's record, trust weights, the memory question. No imports; runs on the server, in the browser and under the test runner. |
| `src/lib/engine.test.ts` | Thirteen tests of those rules. |
| `src/lib/store.ts` | Storage (one JSON file, `data/hire.json`, or `HIRE_DATA`) and the sample data. |
| `src/lib/words.ts` | Everything the product says aloud, in three languages, each with its English meaning. |
| `src/app/api/[...path]/route.ts` | The server: every endpoint the screens use. |
| `src/components/app/` | The screens: `customer.tsx` (`/app`), `worker.tsx` (`/w?t=`), `profile.tsx` (`/p?id=`), the shared deal panel `deal.tsx`, and voice in and out `voice.ts`. |
| `src/components/` (the rest) | The front page. See "How the page is built" below. |

## Known limits

- Calls are simulated; see above for why.
- No sign-in, and no phone verification. Both are needed before real use.
- The Marathi lines were not checked by a native speaker.
- Speech recognition depends on the browser. Chrome and Edge send audio to their own speech service; Firefox has none, so it falls back to typing.
- Storage is one file, read into memory. It suits one container, not several.
- The Docker image was not built on the machine this was written on (no Docker there). The same production build was started with `npm start` and passed the end-to-end check.
- The handshake drawings on the front page are traced from a Mixkit stock clip under Mixkit's Restricted License (personal use). See Credits.

## The front page: what is real and what is not

The demo on the page is simulated. The five workers, their numbers, prices and voices are sample data in `src/lib/workers.ts`, and nobody's phone rings. The page says so.

## The front page: where things are

| Path | What it holds |
| --- | --- |
| `src/app/layout.tsx` | Fonts (Anek, Hanken Grotesk, Montserrat) and page metadata |
| `src/app/page.tsx` | The order of the sections |
| `src/components/hero.tsx` | First screen: headline, request box, the painted wall |
| `src/components/try-it.tsx` | The demo: the giant request box, the five signs, the deal slip |
| `src/components/demo.tsx` | The demo's state and timing, shared by the hero and the demo section |
| `src/components/sections.tsx` | The other sections and the footer |
| `src/components/slip.tsx` | The deal slip, in its two copies |
| `src/lib/workers.ts` | Sample workers, example requests, and the trade guess |
| `src/lib/credits.ts` | Photo credits (generated, see below) |
| `src/styles/tokens.css` | Colours, spacing and radii (generated from the design system) |
| `src/styles/components.css` | Buttons, the request field, slips, chips, the voice wave (copied from the design system) |
| `src/styles/site.css` | This page's layout |
| `public/img/` | The four photographs, as halftone prints |

## Design rules worth knowing

- The button and the request field are measured copies of a reference: 32px high with 8px by 16px padding and 14px medium text; the field is 44px high and 480px wide at most. Do not change those sizes.
- Wording stays general. The product is for any local worker, so headings do not name one trade.
- Hindi words on the page are explained where they appear or avoided.
- Nothing may look cut off. The headline's reveal mask is padded past the tallest letters for that reason.

## Regenerating the generated files

`tokens.css` and `components.css` come from the design system folder next to this project (`../design-system/project`). After changing the design system:

```bash
python scripts/sync-design-system.py
```

`src/lib/credits.ts` comes from the download record of the photographs (`../landing2/assets/credits.json`):

```bash
python scripts/sync-credits.py
```

## Credits

Photographs are free-licence pictures, shown as halftone prints and credited in the page footer. Two of them (the labour chowk and one carpenter) are share-alike, so their altered versions stay under the same licences. They show real people: replace them with your own photographs before a public launch.

The handshake drawings are traced from Mixkit clip 46761 (Two friends greeting each other with a handshake), which is under the Mixkit Restricted License: personal use only. Replace it before any commercial use. The tracing uses the informative-drawings line model by Chan, Durand and Isola (MIT), with weights from huggingface.co/lllyasviel/Annotators. The face is the builder's own sketch.

Type: Anek by Ek Type and Hanken Grotesk, SIL Open Font License. Halftone technique after glsl-halftone by Matt DesLauriers (MIT). Spring easing after Spring-It-On by Daniel Holden (MIT).

## How the page is built

The page reads top to bottom as one phone call. Each part is stamped with its time into the call, and a small "call in progress" pill (`src/components/call-pill.tsx`) keeps the clock as you scroll.

| Part | Where | What it shows |
|---|---|---|
| First screen | `hero.tsx` | "You say hi. It hires." with both "hi"s in one speech bubble, the request box, and the call console |
| Call console | `console.tsx` | The product itself: the conversation, five phones and the deal slip. Shows an example until a request is sent, then plays live |
| Today | `sections.tsx` `Problem` | How finding local help goes now, with two photographs |
| 0:04 Five phones | `Board` | The five calls as a board: who was rung, how long it took, what came back |
| 0:49 The deal | `Deal` | The deal slip on a yellow field with a numbered note for each part |
| 1:12 The record | `Record` | A worker's ledger page |
| For workers, rules, questions | `Workers`, `Rules`, `Questions` | |
| Your turn | `close.tsx` | "You say", a speech bubble to type a request into, "It hires." Sending it plays the call in the console |
| Foot | `sections.tsx` `Footer` | The torn end of the slip: call ended, itemised links, what it costs to try |

The deal slip (`src/components/slip.tsx`, styles under `.slip` in `site.css`) is drawn here as a bill-book page. It is newer than the slip in the design system, so `components.css` still carries the old `.pk-slip` styles, unused.

Demo logic is in `src/components/demo.tsx`, sample data in `src/lib/workers.ts`, page styles in `src/styles/site.css`.

The story: the first screen and the drawn story live in `src/components/story.tsx`. On a wide screen the section is pinned: scrolling grows the headline's yellow bubble to the full screen, then turns sixteen "beats" (drawn states) in four scenes, defined in `tale.tsx`. On phones, short windows and with reduced motion nothing is pinned and the four scenes are panels that play once when they come into view. The drawings are SVG line art in `art.tsx`; a filter (`#boil`) redraws every line slightly differently about seven times a second, and things move in steps, for a stop-motion look. Most things on the set react to a click, and the worker's eyes and the face follow the pointer. The deal section (`shake.tsx`) is a clasp handshake that plays only as you scroll and runs backwards when you scroll up; it is pinned on wide screens. Its 24 drawings are traced from real footage by `python scripts/make-hands.py <clip.mp4> <sk_model.pth>` (needs ffmpeg, OpenCV with contrib, and PyTorch; the model file is sk_model.pth from huggingface.co/lllyasviel/Annotators) and written to `public/img/hands/`. The clip used now is Mixkit 46761, which is under the Mixkit Restricted License (personal use only): replace it with your own footage, or a clip with a commercial licence, before this is used commercially. On phones the story panels also turn with scroll, not on a timer. Styles are in `src/styles/story.css`.

The face: `src/components/face.tsx` draws the hand-drawn head under the word "You" in the headline and again over the bubble in the closing section. Its 20 frames come from the animate-portfolio repo (`assets/face-animation-light`) and are packed into one sheet by `python scripts/make-face.py <path to that folder>`, which writes `public/img/face.webp` and `face-small.webp` (phones). The sheet holds only the line, and the page paints it in the text colour, so it works in both themes. The head turns towards the pointer when it is in a corner of the screen, to wherever you click or tap, down or up as the page scrolls, and to the box being typed in; it also blinks. With reduced motion it stays still.
