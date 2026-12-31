import { useState, type ReactNode } from 'react';
import { moveCost, gradeMove } from '../game/moveCost';
import {
  ACTION_GROUPS,
  actionGroup,
  dealerName,
  sessionTally,
  situation,
  weakSpots,
  type ActionGroup,
  type Spot,
  type Tally,
  type WeakSpot,
} from '../game/practice';
import { gradeBets, rate, smallSample, type GradedBet, type Ratings } from '../game/ratings';
import type { CheckRecord, DecisionRecord, SessionLog } from '../game/session';
import type { HistoryEntry } from '../storage';
import { money, PAST, signed } from './format';

interface Props {
  step: 1 | 2 | 3;
  log: SessionLog;
  endingBankroll: number;
  previous: HistoryEntry[]; // older sessions, newest first
}

const SHORT_LIST = 10;
const COMPARE_WITH = 5;

const GROUP_NAMES: Record<ActionGroup, string> = {
  hard12to16: 'Hard 12 to 16',
  double9to11: 'Hard 9 to 11',
  soft: 'Soft hands',
  pairs: 'Pairs',
  other: 'Everything else',
};
const SPOT_NAMES: Record<Spot, string> = {
  ...GROUP_NAMES,
  other: 'Hard 17 and up, 8 and under',
  countMidRound: 'Counting mid-round',
  countRoundEnd: 'Counting to the end of a round',
  raise: 'Raising your bet',
  stayLow: 'Keeping your bet low',
};

const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const average = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

export default function Report({ step, log, endingBankroll, previous }: Props) {
  const change = endingBankroll - log.startingBankroll;
  return (
    <>
      <PractiseNext log={log} previous={previous} />
      <RatingTiles step={step} log={log} previous={previous} />
      <div className="columns">
        <Counting checks={log.checks} />
        {step >= 2 && <Actions decisions={log.decisions} />}
        {step === 3 && <Betting bets={gradeBets(log)} />}
        <Section title="Bankroll">
          <p>
            {money(log.startingBankroll)} to {money(endingBankroll)} ({change > 0 ? '+' : ''}
            {money(change)}). This is mostly luck, so it isn't rated.
          </p>
        </Section>
      </div>
      <Section title="How this is scored">
        <details>
          <summary>Show the rules</summary>
          <ul>
            <li>Counting: exact is 100%, off by 1 is 75, by 2 is 50, by 3 is 25, more is 0.</li>
            <li>
              Actions: the chart's move is 100%. A close call (costs under $5 per $100 bet on average) is
              50, a mistake ($5 to $20) is 25, a blunder ($20 or more) is 0.
            </li>
            <li>
              Betting: the right size is 100%, one size away is 50, more is 0. Rounds to raise and rounds
              to stay low are half each. A bet that was right for a count you had wrong is left out.
            </li>
            <li>Overall: counting 50, actions 30, betting 20, shared among the parts that were rated.</li>
            <li>
              Small sample: fewer than 5 count checks, 20 decisions or 3 rounds to raise. Speed is never
              rated.
            </li>
          </ul>
        </details>
      </Section>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

/** A table that shows its first rows until asked for the rest. */
function Rows({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, SHORT_LIST);
  return (
    <>
      <table>
        <thead>
          <tr>
            {head.map((name) => (
              <th key={name}>{name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map((cells, i) => (
            <tr key={i}>
              {cells.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {shown.length < rows.length && (
        <button className="show-all" onClick={() => setAll(true)}>
          Show all {rows.length}
        </button>
      )}
    </>
  );
}

/** "Wrong in 2 of 4 checks this session, 0 of 26 in earlier ones." */
function tallyText({ now, earlier }: WeakSpot, wrong: string, one: string, many?: string): string {
  const full = (t: Tally) => `${wrong} ${t.missed} of ${plural(t.of, one, many)}`;
  if (now.of === 0) return `${full(earlier)} in earlier sessions. None came up in this one.`;
  const before = earlier.of > 0 ? `, ${earlier.missed} of ${earlier.of} in earlier ones` : '';
  return `${full(now)} this session${before}.`;
}

function evidence(s: WeakSpot): string {
  if (s.avgOff !== null) {
    return `${tallyText(s, 'Wrong in', 'check')} Off by ${s.avgOff.toFixed(1)} on average when wrong.`;
  }
  if (s.spot === 'raise') return tallyText(s, 'Wrong bet in', 'round to raise', 'rounds to raise');
  if (s.spot === 'stayLow') return tallyText(s, 'Bet too much in', 'round to stay low', 'rounds to stay low');
  return `${tallyText(s, 'Wrong', 'time')} Missed: ${s.hands.join('; ')}.`;
}

function PractiseNext({ log, previous }: Pick<Props, 'log' | 'previous'>) {
  const { missed, of } = sessionTally(log);
  const spots = weakSpots(
    log,
    previous.flatMap((entry) => entry.log ?? []),
  );
  return (
    <section className="panel practise">
      <h2>Practise next</h2>
      {of === 0 && <p>Nothing graded this session.</p>}
      {of > 0 && spots.length === 0 && (
        <p>
          {missed === 0
            ? 'No repeated mistakes. Try a faster pace, more players or the next step.'
            : 'No weak spot stands out yet. A longer session will show more.'}
        </p>
      )}
      {spots.length > 0 && (
        <ol>
          {spots.map((s) => (
            <li key={s.spot}>
              <strong>{SPOT_NAMES[s.spot]}</strong>
              <br />
              {evidence(s)}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function RatingTiles({ step, log, previous }: Pick<Props, 'step' | 'log' | 'previous'>) {
  const now = rate(log);
  const small = smallSample(log);
  const past = previous
    .filter((entry) => entry.step === step)
    .flatMap((entry) => entry.ratings ?? [])
    .slice(0, COMPARE_WITH);

  const tile = (name: string, part: keyof Ratings, note: string | false) => {
    const value = now[part];
    const before = past.flatMap((ratings) => ratings[part] ?? []);
    const change = value === null || before.length === 0 ? null : value - Math.round(average(before));
    return (
      <div className={part === 'overall' ? 'rating overall' : 'rating'} key={part}>
        <dt>{name}</dt>
        <dd>
          <b>{value === null ? '–' : value + '%'}</b>
          {change !== null && (
            <span className="change" title="Against your average over up to 5 earlier sessions of this step">
              {signed(change)}
            </span>
          )}
          {note && <small>{note}</small>}
        </dd>
      </div>
    );
  };
  const sample = (part: 'counting' | 'actions' | 'betting', none: string) =>
    now[part] === null ? none : small[part] && 'small sample';
  const noBetting =
    log.bets.length === 0
      ? 'no bets'
      : log.bets.some((b) => !b.expected.includes(1))
        ? 'no raise round left to rate'
        : log.bets.some((b) => b.trueCount >= 2 && b.maxUnits < 2)
          ? 'your bankroll could not cover a raise'
          : 'the count never called for a raise';

  return (
    <Section title="Ratings">
      <dl className="ratings">
        {tile('Overall', 'overall', false)}
        {tile('Counting', 'counting', sample('counting', 'no count checks'))}
        {step >= 2 && tile('Actions', 'actions', sample('actions', 'no rated decisions'))}
        {step === 3 && tile('Betting', 'betting', sample('betting', noBetting))}
      </dl>
      {past.length > 0 && (
        <p className="note">The small figures compare with your average over up to 5 earlier sessions of this step.</p>
      )}
    </Section>
  );
}

function Counting({ checks }: { checks: CheckRecord[] }) {
  if (checks.length === 0) {
    return (
      <Section title="Counting">
        <p>No count checks this session.</p>
      </Section>
    );
  }
  const off = (list: CheckRecord[]) => average(list.map((c) => Math.abs(c.said - c.actual))).toFixed(1);
  const exact = checks.filter((c) => c.said === c.actual).length;
  const midRound = checks.filter((c) => c.moment === 'afterPlayer');
  const roundEnd = checks.filter((c) => c.moment === 'roundEnd');
  const lean = average(checks.map((c) => c.said - c.actual));
  return (
    <Section title="Counting">
      <p>
        {plural(checks.length, 'check')}, {exact} exactly right, off by {off(checks)} on average.
      </p>
      {midRound.length > 0 && roundEnd.length > 0 && (
        <p>
          Mid-round: off by {off(midRound)}. Round end: off by {off(roundEnd)}.
        </p>
      )}
      {Math.abs(lean) >= 0.5 && (
        <p>
          You tend to run {lean > 0 ? 'high' : 'low'}, by {Math.abs(lean).toFixed(1)} on average.
        </p>
      )}
      <Rows
        head={['Round', 'When', 'You said', 'Actual', 'Off by']}
        rows={checks.map((c) => [
          c.round,
          c.moment === 'roundEnd' ? 'Round end' : 'Mid-round',
          signed(c.said),
          signed(c.actual),
          c.said === c.actual ? 'exact' : Math.abs(c.said - c.actual),
        ])}
      />
    </Section>
  );
}

const handName = (d: DecisionRecord) => `${situation(d.cards, d.canSplit)} vs ${dealerName(d.dealerUp)}`;

function costText(cost: number): string {
  const dollars = Math.round(cost * 100);
  return dollars < 1 ? 'under $1 per $100 bet' : `about $${dollars} per $100 bet`;
}

/** Wrong moves, the same one made several times counted together, costliest first. */
function missesOf(decisions: DecisionRecord[]) {
  const groups = new Map<string, { d: DecisionRecord; times: number; cost: number }>();
  for (const d of decisions) {
    if (d.chosen === d.correct) continue;
    const key = [handName(d), d.chosen, d.correct].join();
    const known = groups.get(key);
    if (known) known.times++;
    else groups.set(key, { d, times: 1, cost: moveCost(d.cards, d.dealerUp, d.chosen, d.correct) });
  }
  return [...groups.values()].sort((a, b) => b.cost - a.cost);
}

function Actions({ decisions }: { decisions: DecisionRecord[] }) {
  const rated = decisions.filter((d) => !d.lookedUp);
  const lookedUp = decisions.filter((d) => d.lookedUp);
  const misses = missesOf(rated);
  const right = rated.filter((d) => d.chosen === d.correct).length;
  const seconds = (list: DecisionRecord[]) => (average(list.map((d) => d.ms)) / 1000).toFixed(1) + 's';
  return (
    <Section title="Actions">
      {rated.length === 0 ? (
        <p>No rated decisions this session.</p>
      ) : (
        <>
          <p>
            {right} of {rated.length} right, {seconds(rated)} per decision on average.
          </p>
          <Rows
            head={['Hand type', 'Right', 'Avg time']}
            rows={ACTION_GROUPS.flatMap((group) => {
              const list = rated.filter((d) => actionGroup(d.cards, d.canSplit) === group);
              if (list.length === 0) return [];
              const good = list.filter((d) => d.chosen === d.correct).length;
              return [[GROUP_NAMES[group], `${good} of ${list.length}`, seconds(list)]];
            })}
          />
        </>
      )}
      {misses.length > 0 && (
        <>
          <h3>Every miss, costliest first</h3>
          <Rows
            head={['Hand', 'What happened', 'Cost']}
            rows={misses.map(({ d, times, cost }) => [
              handName(d),
              `You ${PAST[d.chosen]}, should have ${PAST[d.correct]}${times > 1 ? `, ${times} times` : ''}`,
              `${gradeMove(d)}, ${costText(cost)}`,
            ])}
          />
        </>
      )}
      {lookedUp.length > 0 && (
        <p className="note">Looked up, not rated: {[...new Set(lookedUp.map(handName))].join('; ')}</p>
      )}
    </Section>
  );
}

function Betting({ bets }: { bets: GradedBet[] }) {
  if (bets.length === 0) {
    return (
      <Section title="Betting">
        <p>No bets this session.</p>
      </Section>
    );
  }
  const rated = bets.filter((b) => !b.excused);
  const line = (kind: GradedBet['kind'], name: string) => {
    const list = rated.filter((b) => b.kind === kind);
    if (list.length === 0) return null;
    return (
      <p>
        {name}: {list.filter((b) => b.credit === 100).length} of {list.length} right.
      </p>
    );
  };
  const wrong = rated.filter((b) => !b.bet.ok);
  const tooLittle = wrong.filter(({ bet }) => bet.units < Math.min(...bet.expected)).length;
  const verdict = ({ bet, excused }: GradedBet) => {
    if (bet.ok) return 'right';
    if (excused) return 'right for the count you had';
    return bet.units < Math.min(...bet.expected) ? 'too little' : 'too much';
  };
  return (
    <Section title="Betting">
      {line('raise', 'Rounds to raise')}
      {line('low', 'Rounds to stay low')}
      {wrong.length > 0 && (
        <p>
          Too little {plural(tooLittle, 'time')}, too much {plural(wrong.length - tooLittle, 'time')}.
        </p>
      )}
      <Rows
        head={['Round', 'True count', 'You bet', 'Right bet', 'Result']}
        rows={bets.map((b) => [
          b.bet.round,
          signed(b.bet.trueCount),
          b.bet.units,
          b.bet.expected.join(' or '),
          verdict(b),
        ])}
      />
    </Section>
  );
}
