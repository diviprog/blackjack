import { cardValue, type Card, type Rank } from './cards';
import { handTotal, isPair } from './hand';
import { checkCredit, gradeBets, moveCredit, WEIGHTS } from './ratings';
import type { SessionLog } from './session';

export const ACTION_GROUPS = ['hard12to16', 'double9to11', 'soft', 'pairs', 'other'] as const;
export type ActionGroup = (typeof ACTION_GROUPS)[number];
export type Spot = 'countMidRound' | 'countRoundEnd' | ActionGroup | 'raise' | 'stayLow';

export interface WeakSpot {
  spot: Spot;
  missed: number; // these two cover this session and the earlier ones looked at
  of: number;
  avgOff: number | null; // count spots only
  hands: string[]; // action spots only, such as "soft 18 vs 9, 10, A"
  before: boolean; // whether it was also missed in an earlier session
}

const EARLIER_SESSIONS = 5;

export function actionGroup(cards: Card[], canSplit: boolean): ActionGroup {
  if (canSplit && isPair(cards)) return 'pairs';
  const { total, soft } = handTotal(cards);
  if (soft) return 'soft';
  if (total >= 12 && total <= 16) return 'hard12to16';
  return total >= 9 && total <= 11 ? 'double9to11' : 'other';
}

const rankName = (rank: Rank) => (rank === 'A' ? 'A' : String(cardValue(rank)));

/** The hand as the strategy chart names it: "8,8", "soft 18" or "hard 16". */
export function situation(cards: Card[], canSplit: boolean): string {
  if (canSplit && isPair(cards)) return rankName(cards[0].rank) + ',' + rankName(cards[0].rank);
  const { total, soft } = handTotal(cards);
  return (soft ? 'soft ' : 'hard ') + total;
}

/** The dealer's card as the strategy chart names it: a face card is 10. */
export const dealerName = rankName;

/** One graded thing he did, and how much of its part's rating rides on it. */
interface Item {
  spot: Spot;
  credit: number;
  share: number;
  off?: number;
  hand?: { name: string; dealerUp: Rank };
}

function itemsOf(log: SessionLog): Item[] {
  const checks = log.checks.map((c): Item => ({
    spot: c.moment === 'roundEnd' ? 'countRoundEnd' : 'countMidRound',
    credit: checkCredit(c),
    share: WEIGHTS.counting / log.checks.length,
    off: Math.abs(c.said - c.actual),
  }));
  const decisions = log.decisions.filter((d) => !d.lookedUp);
  const actions = decisions.map((d): Item => ({
    spot: actionGroup(d.cards, d.canSplit),
    credit: moveCredit(d),
    share: WEIGHTS.actions / decisions.length,
    hand: { name: situation(d.cards, d.canSplit), dealerUp: d.dealerUp },
  }));
  const bets = gradeBets(log).filter((b) => !b.excused);
  const betting = bets.map((b): Item => ({
    spot: b.kind === 'raise' ? 'raise' : 'stayLow',
    credit: b.credit,
    share: WEIGHTS.betting / 2 / bets.filter((other) => other.kind === b.kind).length,
  }));
  return [...checks, ...actions, ...betting];
}

/** "soft 18 vs 9, 10, A": the most missed hands first, at most three. */
function namesOf(items: Item[]): string[] {
  const byHand = new Map<string, { times: number; dealers: Set<Rank> }>();
  for (const { hand } of items) {
    if (!hand) continue;
    const entry = byHand.get(hand.name) ?? { times: 0, dealers: new Set() };
    entry.times++;
    entry.dealers.add(hand.dealerUp);
    byHand.set(hand.name, entry);
  }
  return [...byHand]
    .sort(([, a], [, b]) => b.times - a.times)
    .slice(0, 3)
    .map(([name, { dealers }]) => {
      const sorted = [...dealers].sort((a, b) => cardValue(a) - cardValue(b));
      return name + ' vs ' + [...new Set(sorted.map(dealerName))].join(', ');
    });
}

/** What to practise next: at most three, the ones costing most rating points first. */
export function weakSpots(current: SessionLog, previous: SessionLog[]): WeakSpot[] {
  const earlier = previous.slice(0, EARLIER_SESSIONS);
  const items = [
    ...itemsOf(current).map((item) => ({ ...item, times: 2, before: false })),
    ...earlier.flatMap(itemsOf).map((item) => ({ ...item, times: 1, before: true })),
  ];
  const lookedUp = new Set<Spot>(
    [current, ...earlier]
      .flatMap((log) => log.decisions)
      .filter((d) => d.lookedUp)
      .map((d) => actionGroup(d.cards, d.canSplit)),
  );
  return [...new Set(items.map((item) => item.spot))]
    .map((spot) => {
      const mine = items.filter((item) => item.spot === spot);
      const misses = mine.filter((item) => item.credit < 100);
      const offs = mine.flatMap((item) => item.off ?? []);
      return {
        lost: misses.reduce((sum, m) => sum + m.times * m.share * (100 - m.credit), 0),
        weak: misses.length >= (lookedUp.has(spot) ? 1 : 2),
        spot: {
          spot,
          missed: misses.length,
          of: mine.length,
          avgOff: offs.length === 0 ? null : offs.reduce((a, b) => a + b, 0) / offs.length,
          hands: namesOf(misses),
          before: misses.some((m) => m.before),
        },
      };
    })
    .filter((s) => s.weak)
    .sort((a, b) => b.lost - a.lost)
    .slice(0, 3)
    .map((s) => s.spot);
}
