/**
 * The deal on paper, drawn as a page from a duplicate bill book: a black header with the logo, a red serial number,
 * ruled lines to write on, a boxed charge and two round rubber stamps. It always exists in two copies:
 * the customer's white one and the worker's yellow carbon copy.
 */

type SlipProps = {
  work: string;
  when: string;
  who: string;
  totalLabel: string;
  total: string;
  customer: string;
  worker: string;
  /** How many of the two "haan" stamps are down: 0, 1 (customer) or 2 (both). */
  stamps: number;
  /** Animate the stamps as they land and print the front slip downward. */
  live?: boolean;
  /** Show the numbered markers that the notes beside the slip refer to. */
  marks?: boolean;
  /** Nothing has been agreed yet: the lines are empty. */
  blank?: boolean;
  serial?: string;
};

function Seal({ who, down, live }: { who: string; down: boolean; live?: boolean }) {
  return (
    <span className="seal" data-state={down ? undefined : "waiting"} data-land={down && live ? "true" : undefined}>
      <b lang="hi">हाँ</b>
      <small>{who}</small>
    </span>
  );
}

function OneSlip({ copy, work, when, who, totalLabel, total, customer, worker, stamps, live, marks, blank, serial = "0412" }: SlipProps & { copy: boolean }) {
  const mark = (n: number) => (marks && !copy ? <b className="mark">{n}</b> : null);
  return (
    <div className={`slip${copy ? " slip--copy" : ""}${live && !copy ? " slip--print" : ""}`} data-blank={blank || undefined} aria-hidden={copy || undefined}>
      <div className="slip__band">
        <span className="slip__logo"><i>hi</i>re</span>
        <span className="slip__title">Deal slip</span>
      </div>
      <div className="slip__meta">
        <span>{copy ? "Worker's copy" : "Your copy"}</span>
        <span className="slip__no">No. {serial}</span>
      </div>
      <dl className="slip__fields">
        <div className="slip__field slip__field--wide">{mark(1)}<dt>Work</dt><dd>{work}</dd></div>
        <div className="slip__field">{mark(2)}<dt>When</dt><dd>{when}</dd></div>
        <div className="slip__field"><dt>Who</dt><dd>{who}</dd></div>
      </dl>
      <div className="slip__total">
        {mark(3)}
        <span>{totalLabel}</span>
        <b>{total}</b>
      </div>
      <div className="slip__seals">
        {mark(4)}
        <Seal who={customer} down={stamps >= 1} live={live} />
        <Seal who={worker} down={stamps >= 2} live={live} />
        <p>{stamps >= 2 ? "Both said yes on a recorded call." : stamps === 1 ? "One yes. Waiting for the other." : "Waiting for two yeses."}</p>
      </div>
    </div>
  );
}

export function SlipPair(props: SlipProps) {
  return (
    <div className="slips paper" data-ui>
      <OneSlip {...props} copy />
      <OneSlip {...props} copy={false} />
    </div>
  );
}
