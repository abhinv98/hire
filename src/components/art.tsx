/**
 * The line drawings for the story. They are drawn the way the face sketch is drawn:
 * one line weight, no shading, shapes left open. Closed shapes are filled with the colour of the field
 * behind them so that they hide what they overlap. The "boil" filter redraws every line slightly differently
 * a few times a second, which is what makes cut-out and hand-drawn stop motion look alive.
 */

type Svg = { className?: string };

const art = (extra = "") => `art ${extra}`.trim();

/** Two drawings of the same thing, shown in turn: a two-frame flipbook. */
export function Flip({ a, b, className = "" }: { a: React.ReactNode; b: React.ReactNode; className?: string }) {
  return (
    <g className={`flip ${className}`.trim()}>
      <g className="flip__a">{a}</g>
      <g className="flip__b">{b}</g>
    </g>
  );
}

/** The filter that makes lines wobble. boil.tsx steps its seed. Put it on the page once. */
export function BoilFilter() {
  return (
    <svg className="boil-defs" width="0" height="0" aria-hidden="true" focusable="false">
      <filter id="boil" x="-8%" y="-8%" width="116%" height="116%">
        <feTurbulence type="fractalNoise" baseFrequency="0.016" numOctaves="2" seed="1" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="7" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}

/** A wall-mounted AC. state: "on" blows air, "cough" puffs, "dead" droops and drips. */
export function AcUnit({ state, className }: Svg & { state: "on" | "cough" | "dead" }) {
  const dead = state === "dead";
  return (
    <svg className={art(className)} viewBox="0 0 520 340" aria-hidden="true">
      <path className="f" d="M34 28 C120 20 400 20 486 28 C506 30 510 46 510 70 L508 150 C506 172 492 178 470 178 L50 178 C28 178 14 172 12 150 L10 70 C10 46 14 30 34 28 Z" />
      <path d="M16 62 C150 56 370 56 504 62" />
      <path d="M44 132 L476 132 L470 160 L50 160 Z" />
      <path d="M70 142 L450 142 M74 151 L446 151" />
      <rect className="f" x="400" y="80" width="68" height="32" rx="7" />
      <text className="art__text" x="434" y="103" textAnchor="middle">{dead ? "- -" : "24°"}</text>
      <circle className={dead ? "f" : "ink"} cx="382" cy="96" r="5" />
      <path d="M40 88 L120 88" />
      {/* the flap under the vent: open while it runs, hanging when it stops */}
      <path className="f" d={dead ? "M52 162 L468 162 L470 176 L60 196 Z" : "M52 162 L468 162 L452 190 L68 190 Z"} />
      {state === "on" && (
        <Flip
          a={<path d="M130 214 C116 236 148 252 132 282 M260 214 C246 240 278 258 262 292 M390 214 C376 236 408 252 392 282" />}
          b={<path d="M136 210 C152 232 120 250 138 278 M266 210 C282 236 250 256 268 288 M396 210 C412 232 380 250 398 278" />}
        />
      )}
      {state === "cough" && (
        <Flip
          a={<path className="f" d="M214 224 C196 214 196 246 214 244 C212 262 240 268 250 254 C262 270 292 262 288 244 C306 244 306 216 286 222 C282 206 254 204 248 218 C238 204 214 208 214 224 Z" />}
          b={<path className="f" d="M204 236 C184 226 184 262 206 258 C204 280 238 286 250 270 C264 288 300 278 296 258 C318 258 316 226 294 232 C288 214 258 212 250 228 C238 212 206 216 204 236 Z" />}
        />
      )}
      {dead && (
        <Flip
          a={<path className="f" d="M150 222 C158 236 162 246 150 254 C138 246 142 236 150 222 Z M352 262 C360 276 364 286 352 294 C340 286 344 276 352 262 Z" />}
          b={<path className="f" d="M150 250 C158 264 162 274 150 282 C138 274 142 264 150 250 Z M352 292 C360 306 364 316 352 324 C340 316 344 306 352 292 Z M250 214 C256 224 258 232 250 238 C242 232 244 224 250 214 Z" />}
        />
      )}
    </svg>
  );
}

/** A phone in a hand. `screen` is a word shown on it; `ringing` adds the lines a ringing phone throws off. */
export function PhoneInHand({ screen, ringing, className }: Svg & { screen?: string; ringing?: boolean }) {
  return (
    <svg className={art(className)} viewBox="-40 -30 280 340" aria-hidden="true">
      <path d="M72 310 L80 238 M134 310 L128 240" />
      <path className="f" d="M62 122 C36 112 28 150 42 174 C50 188 64 182 64 170 Z" />
      <rect className="f" x="58" y="24" width="94" height="200" rx="17" />
      <path d="M92 42 L118 42" />
      {screen && <text className="art__text art__text--screen" x="105" y="124" textAnchor="middle">{screen}</text>}
      <path className="f" d="M146 66 C176 60 182 96 146 96 Z" />
      <path className="f" d="M146 100 C178 94 184 130 146 130 Z" />
      <path className="f" d="M146 134 C176 128 182 164 146 164 Z" />
      <path className="f" d="M146 168 C170 162 176 194 146 194 Z" />
      {ringing && (
        <Flip
          a={<path d="M34 34 C14 22 2 4 4 -14 M178 30 C198 18 210 0 208 -18 M10 70 C-8 66 -20 56 -26 42 M202 66 C220 62 232 52 238 38" />}
          b={<path d="M26 44 C8 30 -2 12 0 -6 M186 40 C204 26 214 8 212 -10 M4 82 C-14 76 -26 64 -30 50 M208 78 C226 72 238 60 242 46" />}
        />
      )}
    </svg>
  );
}

export type Mood = { look: [number, number]; lids: 0 | 1 | 2; brows: -1 | 0 | 1; mouth: "flat" | "sad" | "smile" };

/** Ramesh, drawn head-on in the same box as the face sketch (840 by 970) so the two busts sit at the same scale. */
export function Worker({ mood, className }: Svg & { mood: Mood }) {
  const [lx, ly] = mood.look;
  const eye = (cx: number, outline: string, lid: string, shut: string) => (
    <>
      {mood.lids === 2 ? <path d={shut} /> : (
        <>
          <path className="f" d={outline} />
          <circle cx={cx + lx * 11} cy={399 + ly * 5} r="12" />
          <circle className="ink" cx={cx + lx * 12} cy={399 + ly * 6} r="4.5" />
          {mood.lids === 1 && <path className="f" d={lid} />}
        </>
      )}
    </>
  );
  const browShift = mood.brows * -12;
  return (
    <svg className={art(className)} viewBox="0 0 840 970" aria-hidden="true">
      {/* shirt, shoulders and the towel over one shoulder */}
      <path d="M318 754 C250 776 150 806 84 882 M522 754 C590 776 690 806 756 882" />
      <path d="M318 754 L372 840 L420 788 L468 840 L522 754 M420 788 L420 900" />
      <path d="M566 772 C606 804 642 852 660 922 M614 790 C654 824 688 872 704 932 M592 812 L632 800 M620 850 L660 836 M642 892 L684 880" />
      {/* neck, head, ears */}
      <path d="M338 652 C336 700 330 730 318 754 M502 652 C504 700 510 730 522 754" />
      <path className="f" d="M236 392 C204 372 190 420 206 458 C214 478 232 486 244 478 Z" />
      <path className="f" d="M604 392 C636 372 650 420 634 458 C626 478 608 486 596 478 Z" />
      <path className="f" d="M238 296 C226 360 228 430 244 500 C258 566 300 632 356 664 C396 686 444 686 484 664 C540 632 582 566 596 500 C612 430 614 360 602 296 C560 200 280 200 238 296 Z" />
      {/* hair, with a side parting */}
      <path className="f" d="M238 300 C214 232 236 150 300 112 C372 72 486 76 548 118 C610 158 626 236 602 300 C566 240 500 222 452 196 C400 232 330 250 290 222 C262 236 252 262 238 300 Z" />
      <path d="M322 128 C352 168 400 198 452 196 M404 94 C434 138 474 178 522 212 M270 150 C278 184 284 204 290 222" />
      {/* brows */}
      <g transform={`translate(0 ${browShift})`}>
        <path d={mood.brows < 0 ? "M286 342 C310 336 352 338 384 354" : "M284 352 C306 334 352 330 384 346"} />
        <path d="M300 340 L306 330 M322 334 L326 324 M344 332 L346 322 M364 336 L366 326" />
        <path d={mood.brows < 0 ? "M456 354 C488 338 530 336 554 342" : "M456 346 C488 330 534 334 556 352"} />
        <path d="M474 336 L474 326 M494 332 L496 322 M516 334 L520 324 M536 340 L542 330" />
      </g>
      {/* eyes */}
      {eye(335, "M298 400 C312 380 356 378 372 400 C356 416 312 416 298 400 Z", "M298 400 C312 380 356 378 372 400 C352 394 318 394 298 400 Z", "M298 402 C316 414 354 414 372 402")}
      {eye(505, "M468 400 C484 378 528 380 542 400 C528 416 484 416 468 400 Z", "M468 400 C484 378 528 380 542 400 C522 394 488 394 468 400 Z", "M468 402 C486 414 524 414 542 402")}
      <path d="M308 428 C324 436 346 436 360 428 M480 428 C494 436 516 436 532 428" />
      {/* nose, moustache, mouth, chin */}
      <path d="M410 398 C404 440 396 470 386 492 C380 506 392 516 406 512 C414 522 426 522 434 512 C448 516 460 506 454 492" />
      <path className="f" d="M346 556 C366 530 404 528 420 540 C436 528 474 530 494 556 C478 566 448 562 420 556 C392 562 362 566 346 556 Z" />
      <path d="M372 548 L378 540 M394 546 L398 538 M444 538 L448 546 M464 540 L470 548" />
      {mood.mouth === "smile" && <path className="f" d="M370 584 C396 624 444 624 470 584 C444 594 396 594 370 584 Z" />}
      {mood.mouth === "flat" && <path d="M388 594 C408 600 432 600 452 594" />}
      {mood.mouth === "sad" && <path d="M386 602 C406 590 434 590 454 602" />}
      {mood.mouth === "smile" && <path d="M352 574 C358 566 362 562 368 560 M488 574 C482 566 478 562 472 560" />}
      <path d="M404 640 C414 646 426 646 436 640" />
    </svg>
  );
}

/** A wall clock. The hands are set by the hour given (7 or 14), and the dial has no numbers, like the ones at tea stalls. */
export function Clock({ hour, className }: Svg & { hour: number }) {
  const h = (hour % 12) * 30;
  return (
    <svg className={art(className)} viewBox="0 0 200 200" aria-hidden="true">
      <circle className="f" cx="100" cy="100" r="88" />
      <path d="M100 22 L100 36 M100 164 L100 178 M22 100 L36 100 M164 100 L178 100 M61 32 L66 42 M139 32 L134 42 M32 61 L42 66 M168 61 L158 66 M32 139 L42 134 M168 139 L158 134 M61 168 L66 158 M139 168 L134 158" />
      <path className="clock__hand" d="M100 100 L100 54" style={{ transform: `rotate(${h}deg)` }} />
      <path className="clock__hand" d="M100 100 L100 34" />
      <circle className="ink" cx="100" cy="100" r="6" />
    </svg>
  );
}

/** A metal toolbox with a spanner and a screwdriver sticking out. */
export function Toolbox({ className }: Svg) {
  return (
    <svg className={art(className)} viewBox="0 0 320 240" aria-hidden="true">
      <path className="f" d="M196 96 L236 22 C246 8 268 14 264 32 C250 30 244 44 256 52 C268 60 280 50 276 38 C292 48 288 72 270 74 L226 104 Z" />
      <path className="f" d="M92 100 L74 30 L88 26 L112 96 Z" />
      <path d="M70 32 L62 10 L74 6 L84 26" />
      <path className="f" d="M30 96 L290 96 L280 216 L40 216 Z" />
      <path d="M34 132 L286 132" />
      <path d="M118 96 C118 52 202 52 202 96" />
      <rect className="f" x="142" y="120" width="36" height="26" rx="5" />
      <path d="M60 160 L60 196 M260 160 L260 196" />
    </svg>
  );
}

/** A small spark where the visitor clicks. */
export function Spark() {
  return (
    <svg className="art spark" viewBox="0 0 100 100" aria-hidden="true">
      <path d="M50 6 L50 30 M50 70 L50 94 M6 50 L30 50 M70 50 L94 50 M20 20 L36 36 M80 20 L64 36 M20 80 L36 64 M80 80 L64 64" />
    </svg>
  );
}

/** A window with the afternoon sun in it. */
export function Window({ className }: Svg) {
  return (
    <svg className={art(className)} viewBox="0 0 300 300" aria-hidden="true">
      <path className="f" d="M24 22 L278 26 L274 278 L22 274 Z" />
      <path d="M150 24 L148 276 M24 150 L276 152 M10 284 L290 288" />
      <circle className="f" cx="212" cy="88" r="30" />
      <Flip
        a={<path d="M212 40 L212 28 M212 136 L212 144 M164 88 L154 88 M260 88 L270 88 M178 54 L170 46 M246 54 L254 46 M178 122 L172 128 M246 122 L254 130" />}
        b={<path d="M212 46 L212 32 M212 130 L212 142 M170 88 L158 88 M254 88 L268 88 M182 58 L174 50 M242 58 L250 50 M182 118 L176 124 M242 118 L250 126" />}
      />
      <path d="M52 196 C64 186 76 206 88 196 M52 222 C64 212 76 232 88 222 M178 196 C190 186 202 206 214 196 M178 222 C190 212 202 232 214 222" />
    </svg>
  );
}

/** Drops of sweat, placed over the face sketch. */
export function Sweat({ className }: Svg) {
  return (
    <svg className={art(className)} viewBox="0 0 840 970" aria-hidden="true">
      <Flip
        a={<path className="f" d="M186 250 C198 272 204 288 186 300 C168 288 174 272 186 250 Z M690 330 C700 350 706 364 690 374 C674 364 680 350 690 330 Z M140 470 C150 488 154 500 140 510 C126 500 130 488 140 470 Z" />}
        b={<path className="f" d="M186 290 C198 312 204 328 186 340 C168 328 174 312 186 290 Z M690 380 C700 400 706 414 690 424 C674 414 680 400 690 380 Z M140 520 C150 538 154 550 140 560 C126 550 130 538 140 520 Z M720 220 C728 236 732 246 720 254 C708 246 712 236 720 220 Z" />}
      />
    </svg>
  );
}
