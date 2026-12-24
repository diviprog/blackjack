# Blackjack Count Trainer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A browser blackjack table that grades Devansh's Hi-Lo running count, his play decisions and his bet sizes, with the load added in three steps.

**Architecture:** The game rules are pure TypeScript functions in `src/game/` with no React in them: a round is a state value moved forward one card at a time by `advance` and `act`. One React hook, `useTrainer`, owns the timer, the count-check schedule and the session log, and the screens only render what it returns. Nothing leaves the browser; settings and history sit in local storage.

**Tech Stack:** TypeScript, React 18, Vite, Vitest, vite-plugin-pwa, GitHub Actions and GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-12-24-blackjack-count-trainer-design.md` (in `~/projects/blackjack-counter`). Read it before any task; the strategy chart lives there.

**Where this plan lives:** when work starts, copy this file to `docs/superpowers/plans/2026-12-24-blackjack-count-trainer.md` in the repo and commit it with Task 1.

**Open before Task 9 only:** Devansh has not yet said whether the repo can be public or given the Git URL. Tasks 1 to 8 do not depend on it.

## Global Constraints

- The running count and true count are never rendered during play. They appear only in the count-check result and the end-of-session review.
- Bet feedback during play is right or wrong only.
- No decision timeouts. Decision time is recorded, never enforced.
- Rules are fixed: dealer hits soft 17, blackjack pays 3:2, double on any first two cards including after a split, one split only, split aces get one card each, no surrender, no insurance, reshuffle between rounds once 75% of the shoe is dealt.
- Decks: 4, 6 or 8. Defaults: 6 decks, medium pace, $1,000 bankroll, $10 unit, step 2.
- Pace per card: slow 1000 ms, medium 600 ms, fast 300 ms.
- Bet ramp by true count: +1 or lower is 1 unit, +2 is 2, +3 is 4, +4 or higher is 8.
- No server, no accounts, no analytics. No runtime dependencies beyond React.
- Vite `base` is `'./'` so the build works under any host path.
- Phone held upright first; must also work on a laptop.
- Tests cover realistic cases only. No tests for styling.
- Git: the repo is empty, so Task 1's commit goes on `main`. Every later task commits on a branch named `pilot`.

## Review Focus

1. Count entry on a phone keyboard: empty, "-", "+3", "3.5", letters. Expect Submit to stay disabled until the entry is a whole number; negative counts must be enterable. Pinned in Task 5 (`parseCountInput`).
2. Taps at the wrong moment: double-tapping a button, or tapping while cards are still being dealt. Expect the extra tap to do nothing. Pinned in Task 4 (illegal `act` and `placeBet` return the same state).
3. Old or corrupt saved data in local storage. Expect the app to open with defaults and empty history, not a blank page. Pinned in Task 6.
4. Setup values that cannot be played: bankroll below one unit, zero, negative, blank. Expect Start to be disabled with a reason shown. Pinned in Task 6 (`settingsError`).
5. Half-dollar money: a $5 unit makes a blackjack pay $7.50. Expect the bankroll to keep and show the 50 cents. Pinned in Task 4 (payout test) and Task 7 (money formatting).

---

## File Structure

- `src/game/cards.ts`: cards, Hi-Lo values, building and shuffling a shoe.
- `src/game/hand.ts`: hand totals, blackjack and pair checks.
- `src/game/strategy.ts`: the basic strategy chart as one lookup function.
- `src/game/betting.ts`: true count, the ramp, which bets count as right.
- `src/game/engine.ts`: the round state machine and payouts.
- `src/game/session.ts`: session log, summary numbers, count-check schedule, count input parsing.
- `src/storage.ts`: settings and history in local storage, settings validation.
- `src/ui/useTrainer.ts`: the one hook that drives a session.
- `src/ui/App.tsx`, `SetupScreen.tsx`, `TableScreen.tsx`, `CountCheck.tsx`, `SummaryScreen.tsx`, `HistoryScreen.tsx`, `format.ts`, `app.css`.
- Tests sit beside the code as `*.test.ts`.

---

### Task 1: Project scaffold

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `.gitignore`, `src/main.tsx`, `src/ui/App.tsx`
- Create: `docs/superpowers/plans/2026-12-24-blackjack-count-trainer.md` (copy of this plan)

**Interfaces:**
- Produces: `npm run dev`, `npm run build`, `npm test` (Vitest, `environment: 'node'`).

- [ ] **Step 1:** Scaffold with `npm create vite@latest . -- --template react-ts`, then `npm install` and `npm install -D vitest`. Remove the template's demo component, logo assets and demo CSS.
- [ ] **Step 2:** In `vite.config.ts` set `base: './'` and add a `test` block with `environment: 'node'`. Add `"test": "vitest run"` to `package.json` scripts.
- [ ] **Step 3:** Make `App.tsx` render the heading "Blackjack Count Trainer" and nothing else.
- [ ] **Step 4:** Run `npm run build`. Expected: finishes with no errors and writes `dist/`.
- [ ] **Step 5:** Run `npm test -- --passWithNoTests`. Expected: exits 0.
- [ ] **Step 6:** Commit on `main` (design doc, plan and scaffold together): `chore: scaffold app, add design and plan`. Then `git switch -c pilot`.

### Task 2: Cards, shoe and hand totals

**Files:**
- Create: `src/game/cards.ts`, `src/game/hand.ts`
- Test: `src/game/cards.test.ts`, `src/game/hand.test.ts`

**Interfaces:**
- Produces, from `cards.ts`:
  - `type Rank = 'A'|'2'|'3'|'4'|'5'|'6'|'7'|'8'|'9'|'10'|'J'|'Q'|'K'`
  - `type Suit = 'S'|'H'|'D'|'C'`
  - `interface Card { rank: Rank; suit: Suit }`
  - `cardValue(rank: Rank): number` (ace 11, ten and faces 10)
  - `hiLo(rank: Rank): -1 | 0 | 1`
  - `buildShoe(decks: 4 | 6 | 8): Card[]`
  - `shuffle(cards: Card[], seed: number): Card[]` (returns a new array; Fisher-Yates driven by a small seeded generator such as mulberry32)
  - `seededRng(seed: number): () => number` (values in [0, 1))
- Produces, from `hand.ts`:
  - `handTotal(cards: Card[]): { total: number; soft: boolean }`
  - `isBlackjack(cards: Card[]): boolean` (exactly two cards totalling 21)
  - `isPair(cards: Card[]): boolean` (exactly two cards with equal `cardValue`)

- [ ] **Step 1: Write the failing tests**

```ts
// cards.test.ts
test('hiLo values', () => {
  expect((['2','3','4','5','6'] as Rank[]).map(hiLo)).toEqual([1,1,1,1,1]);
  expect((['7','8','9'] as Rank[]).map(hiLo)).toEqual([0,0,0]);
  expect((['10','J','Q','K','A'] as Rank[]).map(hiLo)).toEqual([-1,-1,-1,-1,-1]);
});
test('a shoe has 52 cards per deck and counts to zero', () => {
  const shoe = buildShoe(6);
  expect(shoe).toHaveLength(312);
  expect(shoe.reduce((n, c) => n + hiLo(c.rank), 0)).toBe(0);
});
test('shuffle is repeatable for a seed and keeps every card', () => {
  const shoe = buildShoe(4);
  expect(shuffle(shoe, 7)).toEqual(shuffle(shoe, 7));
  expect(shuffle(shoe, 7)).not.toEqual(shuffle(shoe, 8));
  expect(shuffle(shoe, 7)).toHaveLength(208);
  expect(shoe).toEqual(buildShoe(4)); // input untouched
});

// hand.test.ts  (h('A','7') builds cards of those ranks, suit 'S')
test('totals', () => {
  expect(handTotal(h('A','7'))).toEqual({ total: 18, soft: true });
  expect(handTotal(h('A','7','9'))).toEqual({ total: 17, soft: false });
  expect(handTotal(h('A','A'))).toEqual({ total: 12, soft: true });
  expect(handTotal(h('K','6','9'))).toEqual({ total: 25, soft: false });
  expect(handTotal(h('A','A','9'))).toEqual({ total: 21, soft: true });
});
test('blackjack and pairs', () => {
  expect(isBlackjack(h('A','K'))).toBe(true);
  expect(isBlackjack(h('7','7','7'))).toBe(false);
  expect(isPair(h('K','10'))).toBe(true);
  expect(isPair(h('8','8'))).toBe(true);
  expect(isPair(h('8','7'))).toBe(false);
  expect(isPair(h('8','8','2'))).toBe(false);
});
```

- [ ] **Step 2:** Run `npm test`. Expected: FAIL, modules not found.
- [ ] **Step 3:** Implement `cards.ts` and `hand.ts` to the signatures above.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: cards, shoe and hand totals`.

### Task 3: Basic strategy and bet grading

**Files:**
- Create: `src/game/strategy.ts`, `src/game/betting.ts`
- Test: `src/game/strategy.test.ts`, `src/game/betting.test.ts`

**Interfaces:**
- Consumes: `Card`, `Rank`, `cardValue` from `cards.ts`; `handTotal`, `isPair` from `hand.ts`.
- Produces, from `strategy.ts`:
  - `type Move = 'hit' | 'stand' | 'double' | 'split'`
  - `basicStrategy(cards: Card[], dealerUp: Rank, can: { double: boolean; split: boolean }): Move`
- Produces, from `betting.ts`:
  - `trueCount(running: number, decksLeft: number): number` (`Math.floor(running / decksLeft)`)
  - `rampUnits(tc: number): 1 | 2 | 4 | 8`
  - `acceptableUnits(running: number, cardsLeft: number): number[]` (the ramp at exact decks left, `cardsLeft / 52`, and at decks left rounded to the nearest half deck with a floor of 0.5; duplicates removed)

- [ ] **Step 1: Write the failing strategy test.** The test holds its own copy of the chart from the spec. Each string is the row for dealer 2, 3, 4, 5, 6, 7, 8, 9, 10, A. `H` hit, `S` stand, `D` double else hit, `d` double else stand, `P` split.

```ts
const HARD: Record<number, string> = {
  5:'HHHHHHHHHH', 6:'HHHHHHHHHH', 7:'HHHHHHHHHH', 8:'HHHHHHHHHH',
  9:'HDDDDHHHHH', 10:'DDDDDDDDHH', 11:'DDDDDDDDDD', 12:'HHSSSHHHHH',
  13:'SSSSSHHHHH', 14:'SSSSSHHHHH', 15:'SSSSSHHHHH', 16:'SSSSSHHHHH',
  17:'SSSSSSSSSS', 18:'SSSSSSSSSS', 19:'SSSSSSSSSS', 20:'SSSSSSSSSS',
};
const SOFT: Record<number, string> = {
  13:'HHHDDHHHHH', 14:'HHHDDHHHHH', 15:'HHDDDHHHHH', 16:'HHDDDHHHHH',
  17:'HDDDDHHHHH', 18:'dddddSSHHH', 19:'SSSSdSSSSS', 20:'SSSSSSSSSS',
};
const PAIRS: Record<string, string> = {
  A:'PPPPPPPPPP', '10':'SSSSSSSSSS', '9':'PPPPPSPPSS', '8':'PPPPPPPPPP',
  '7':'PPPPPPHHHH', '6':'PPPPPHHHHH', '5':'DDDDDDDDHH', '4':'HHHPPHHHHH',
  '3':'PPPPPPHHHH', '2':'PPPPPPHHHH',
};
```

  Tests to write over that data, using two-card hands with everything allowed (`{ double: true, split: true }`):
  - `every hard total matches the chart`: build each total from two non-pair, non-ace cards and compare for all ten upcards (`D` expects `'double'`).
  - `every soft total matches the chart`: ace plus 2 to 9.
  - `every pair matches the chart`.
  - `face cards read as ten`: `basicStrategy(h('10','6'), 'K', all)` is `'hit'`, and `h('K','Q')` against `'6'` is `'stand'`.
  - `falls back when doubling is not allowed`: `h('6','5')` vs `'6'` with `double: false` is `'hit'`; `h('A','7')` vs `'3'` with `double: false` is `'stand'`; `h('A','8')` vs `'6'` with `double: false` is `'stand'`.
  - `three-card hands use the total rows`: `h('A','3','4')` vs `'5'` with `double: false` is `'stand'` (soft 18); `h('5','4','2')` vs `'6'` with `double: false` is `'hit'`.
  - `pairs play as totals when split is not allowed`: `h('8','8')` vs `'10'` with `split: false` is `'hit'`; `h('A','A')` vs `'6'` with `split: false` is `'hit'`; `h('9','9')` vs `'7'` with `split: false` is `'stand'`.

- [ ] **Step 2: Write the failing betting test**

```ts
test('true count rounds down', () => {
  expect(trueCount(6, 3)).toBe(2);
  expect(trueCount(7, 3)).toBe(2);
  expect(trueCount(-5, 2)).toBe(-3);
});
test('ramp', () => {
  expect([-4, 0, 1, 2, 3, 4, 9].map(rampUnits)).toEqual([1, 1, 1, 2, 4, 8, 8]);
});
test('acceptable bets allow for a half-deck estimate', () => {
  expect(acceptableUnits(6, 156)).toEqual([2]);                 // 3 decks exactly
  expect(acceptableUnits(8, 110).sort()).toEqual([4, 8]);       // 2.12 decks: TC 3; read as 2 decks: TC 4
  expect(acceptableUnits(-5, 104)).toEqual([1]);
  expect(acceptableUnits(3, 10)).toEqual([8]);                  // floor of half a deck, no divide by zero
});
```

- [ ] **Step 3:** Run `npm test`. Expected: FAIL, modules not found.
- [ ] **Step 4:** Implement both files. `strategy.ts` keeps its own chart tables and resolves in this order: pair row if `isPair` and `can.split`; otherwise soft row if soft; otherwise hard row; then apply the `D`/`d` fallback when `can.double` is false. Hard totals under 5 hit, hard 21 and soft 21 stand, soft 12 hits.
- [ ] **Step 5:** Run `npm test`. Expected: PASS.
- [ ] **Step 6:** Commit: `feat: basic strategy chart and bet grading`.

### Task 4: Round engine

**Files:**
- Create: `src/game/engine.ts`
- Test: `src/game/engine.test.ts`

**Interfaces:**
- Consumes: Task 2 and `Move` from Task 3.
- Produces:

```ts
export type Phase = 'bet' | 'dealing' | 'player' | 'dealer' | 'settled' | 'over';
export interface PlayerHand { cards: Card[]; bet: number; done: boolean; fromSplit: boolean }
export interface GameState {
  decks: 4 | 6 | 8;
  unit: number;            // dollars per unit
  shoe: Card[];
  pos: number;             // index of the next card; cardsLeft = shoe.length - pos
  seed: number;            // bumped by 1 at each reshuffle
  runningCount: number;    // face-up cards since the last shuffle
  bankroll: number;        // changes only when a round settles
  phase: Phase;
  hands: PlayerHand[];
  active: number;          // index into hands during 'player'
  dealer: Card[];          // dealer[1] is the hole card
  holeRevealed: boolean;
  hadPlayerPhase: boolean; // true once this round reached 'player'
  justShuffled: boolean;   // true for the round that follows a reshuffle
  lastNet: number | null;  // dollars won or lost in the round just settled
}
export function newGame(opts: { decks: 4|6|8; unit: number; bankroll: number; seed: number }): GameState;
export function gameFromShoe(opts: { decks: 4|6|8; unit: number; bankroll: number }, shoe: Card[]): GameState; // for tests
export function placeBet(s: GameState, units: number): GameState;   // 'bet' -> 'dealing'
export function advance(s: GameState): GameState;                   // one automatic step
export function legalMoves(s: GameState): Move[];                   // [] outside 'player'
export function act(s: GameState, move: Move): GameState;           // one player move
export function nextRound(s: GameState): GameState;                 // 'settled' -> 'bet' or 'over'
export function cardsLeft(s: GameState): number;
```

Behaviour the tests below do not fully spell out:
- `advance` in `'dealing'` deals one card per call in the order player, dealer upcard, player, dealer hole. The hole card is not counted until revealed. After the fourth card: if the dealer shows an ace or ten-value and has blackjack, or the player has blackjack, go to `'dealer'`; otherwise go to `'player'` and set `hadPlayerPhase`.
- `advance` in `'dealer'`: the first call reveals the hole card and counts it. Later calls draw one card each while the dealer has 16 or less, or soft 17. The dealer draws nothing if every player hand is bust or the round was decided by a blackjack. When the dealer is finished, the same call settles and moves to `'settled'`.
- A hand is finished automatically at 21 or on a bust. Money held by open bets counts against what is available for double and split.
- `act('split')` makes two hands of one card each and deals the first hand its second card. The second hand gets its second card in the transition that makes it active. Split aces: both hands get one card at once and both are done.
- Payouts: blackjack on an unsplit hand pays 1.5 times the bet; other wins pay the bet; a push pays nothing; a double doubles the hand's bet.
- `nextRound` clears the table; if `pos >= 0.75 * shoe.length` it builds a new shuffled shoe with `seed + 1`, sets `pos` 0, `runningCount` 0 and `justShuffled` true. If `bankroll < unit` the phase is `'over'`.
- Any call that does not apply (wrong phase, illegal move, a bet the bankroll cannot cover, units not 1, 2, 4 or 8) returns the same state object.

- [ ] **Step 1: Write the failing tests.** Helpers in the test file: `shoeOf(...ranks)` builds cards, `start(ranks, opts?)` returns `gameFromShoe` after `placeBet(…, 1)`, `run(s)` calls `advance` until the phase is `'player'`, `'settled'` or `'over'`. Shoe order is player, dealer up, player, hole, then draws. Unit is $10 and bankroll $1,000 unless stated.

```ts
test('deals in order and counts only face-up cards', () => {
  const s = run(start(['5','K','6','9']));
  expect(s.phase).toBe('player');
  expect(s.hands[0].cards.map(c => c.rank)).toEqual(['5','6']);
  expect(s.dealer.map(c => c.rank)).toEqual(['K','9']);
  expect(s.holeRevealed).toBe(false);
  expect(s.runningCount).toBe(1);
});
test('hit to 21 ends the hand and wins', () => {
  const s = run(act(run(start(['5','K','6','9','10'])), 'hit'));
  expect(s.phase).toBe('settled');
  expect(s.bankroll).toBe(1010);
  expect(s.runningCount).toBe(0);
});
test('player blackjack pays 3:2 and skips the player phase', () => {
  const s = run(start(['A','9','K','7']));
  expect(s.phase).toBe('settled');
  expect(s.hadPlayerPhase).toBe(false);
  expect(s.dealer).toHaveLength(2);
  expect(s.bankroll).toBe(1015);
});
test('a $5 unit blackjack pays $7.50', () => {
  const s = run(start(['A','9','K','7'], { unit: 5 }));
  expect(s.bankroll).toBe(1007.5);
});
test('dealer blackjack ends the round at the peek', () => {
  const s = run(start(['9','A','8','K']));
  expect(s.phase).toBe('settled');
  expect(s.hadPlayerPhase).toBe(false);
  expect(s.holeRevealed).toBe(true);
  expect(s.runningCount).toBe(-2);
  expect(s.bankroll).toBe(990);
});
test('after a bust the hole card is shown and counted but the dealer does not draw', () => {
  const s = run(act(run(start(['10','6','6','10','10'])), 'hit'));
  expect(s.dealer).toHaveLength(2);
  expect(s.holeRevealed).toBe(true);
  expect(s.runningCount).toBe(-1);
  expect(s.bankroll).toBe(990);
});
test('dealer hits soft 17', () => {
  const s = run(act(run(start(['10','6','9','A','5','6'])), 'stand'));
  expect(s.dealer.map(c => c.rank)).toEqual(['6','A','5','6']);
  expect(s.bankroll).toBe(1010);
});
test('double takes one card and doubles the bet', () => {
  const p = run(start(['5','6','6','10','10','10']));
  expect(legalMoves(p)).toContain('double');
  const s = run(act(p, 'double'));
  expect(s.hands[0].cards).toHaveLength(3);
  expect(s.bankroll).toBe(1020);
});
test('split plays two hands, allows double after split, no resplit', () => {
  let s = act(run(start(['8','6','8','10','3','10','2','10'])), 'split');
  expect(s.hands.map(h => h.cards.map(c => c.rank))).toEqual([['8','3'], ['8']]);
  expect(legalMoves(s)).toEqual(expect.arrayContaining(['hit','stand','double']));
  expect(legalMoves(s)).not.toContain('split');
  s = act(s, 'double');
  expect(s.active).toBe(1);
  expect(s.hands[1].cards.map(c => c.rank)).toEqual(['8','2']);
  s = run(act(s, 'stand'));
  expect(s.bankroll).toBe(1030);
});
test('split aces get one card each and 21 pays even money', () => {
  const s = run(act(run(start(['A','6','A','10','K','9','10'])), 'split'));
  expect(s.hands.map(h => h.cards.map(c => c.rank))).toEqual([['A','K'], ['A','9']]);
  expect(s.bankroll).toBe(1020);
});
test('calls that do not apply return the same state', () => {
  const dealing = start(['5','K','6','9']);
  expect(act(dealing, 'hit')).toBe(dealing);
  const p = run(dealing);
  expect(act(p, 'split')).toBe(p);
  expect(placeBet(p, 1)).toBe(p);
  const fresh = gameFromShoe({ decks: 6, unit: 10, bankroll: 30 }, shoeOf('5','K','6','9'));
  expect(placeBet(fresh, 4)).toBe(fresh);
  expect(placeBet(fresh, 3)).toBe(fresh);
});
test('double and split are not offered when the bankroll cannot cover them', () => {
  const p = run(start(['8','6','8','10'], { bankroll: 10 }));
  expect(legalMoves(p).sort()).toEqual(['hit','stand']);
});
test('reshuffles at 75% and restarts the count', () => {
  const g = newGame({ decks: 4, unit: 10, bankroll: 1000, seed: 1 });
  const s = nextRound({ ...g, phase: 'settled', pos: 156, runningCount: 5 });
  expect(s.pos).toBe(0);
  expect(s.runningCount).toBe(0);
  expect(s.justShuffled).toBe(true);
  expect(s.phase).toBe('bet');
  const t = nextRound({ ...g, phase: 'settled', pos: 155, runningCount: 5 });
  expect(t.runningCount).toBe(5);
  expect(t.justShuffled).toBe(false);
});
test('the session is over when one unit cannot be covered', () => {
  const g = newGame({ decks: 4, unit: 10, bankroll: 5, seed: 1 });
  expect(nextRound({ ...g, phase: 'settled' }).phase).toBe('over');
});
```

- [ ] **Step 2:** Run `npm test`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `engine.ts` to the interface and behaviour notes. Every function returns a new state and never mutates its input.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: round engine with payouts and reshuffle`.

### Task 5: Session log, summary and count checks

**Files:**
- Create: `src/game/session.ts`
- Test: `src/game/session.test.ts`

**Interfaces:**
- Consumes: `Card`, `Rank`, `Move`.
- Produces:

```ts
export interface DecisionRecord { cards: Card[]; dealerUp: Rank; chosen: Move; correct: Move; ms: number }
export interface BetRecord { trueCount: number; units: number; expected: number[]; ok: boolean }
export interface CheckRecord { said: number; actual: number }
export interface SessionLog { decisions: DecisionRecord[]; bets: BetRecord[]; checks: CheckRecord[] }
export interface Summary {
  checks: number; checksExact: number; avgOff: number | null;
  decisionPct: number | null; avgDecisionMs: number | null;
  betPct: number | null; endingBankroll: number;
}
export function summarize(log: SessionLog, endingBankroll: number): Summary;
export type CheckMoment = 'afterPlayer' | 'roundEnd';
export interface CheckPlan { roundsLeft: number; moment: CheckMoment }
export function planNextCheck(rng: () => number): CheckPlan;        // roundsLeft 3..8, moment 50/50
export function tickRound(plan: CheckPlan): CheckPlan;              // call at each round start
export function checkDue(plan: CheckPlan, at: CheckMoment, hadPlayerPhase: boolean): boolean;
export function parseCountInput(text: string): number | null;
```

  `roundsLeft` counts rounds including the one where the check fires: a plan of 3 fires in the third round, when `roundsLeft` has been ticked to 0. Percentages are whole numbers 0 to 100; `null` means nothing was recorded.

- [ ] **Step 1: Write the failing tests**

```ts
test('summary numbers', () => {
  const log: SessionLog = {
    checks: [{ said: 3, actual: 5 }, { said: -1, actual: -1 }, { said: 0, actual: -2 }],
    decisions: [
      { cards: [], dealerUp: '6', chosen: 'hit', correct: 'stand', ms: 2000 },
      { cards: [], dealerUp: '6', chosen: 'stand', correct: 'stand', ms: 1000 },
    ],
    bets: [],
  };
  expect(summarize(log, 940)).toEqual({
    checks: 3, checksExact: 1, avgOff: 4 / 3,
    decisionPct: 50, avgDecisionMs: 1500, betPct: null, endingBankroll: 940,
  });
});
test('an empty session summarizes without dividing by zero', () => {
  expect(summarize({ checks: [], decisions: [], bets: [] }, 1000)).toEqual({
    checks: 0, checksExact: 0, avgOff: null,
    decisionPct: null, avgDecisionMs: null, betPct: null, endingBankroll: 1000,
  });
});
test('check gaps run from 3 to 8 rounds', () => {
  expect(planNextCheck(() => 0).roundsLeft).toBe(3);
  expect(planNextCheck(() => 0.999).roundsLeft).toBe(8);
});
test('a check fires in the planned round at the planned moment', () => {
  let plan: CheckPlan = { roundsLeft: 3, moment: 'afterPlayer' };
  plan = tickRound(tickRound(plan));
  expect(checkDue(plan, 'afterPlayer', true)).toBe(false);   // round 2
  plan = tickRound(plan);
  expect(checkDue(plan, 'afterPlayer', true)).toBe(true);    // round 3
  expect(checkDue(plan, 'roundEnd', true)).toBe(false);
});
test('a mid-round check falls back to round end when there was no player turn', () => {
  const plan: CheckPlan = { roundsLeft: 0, moment: 'afterPlayer' };
  expect(checkDue(plan, 'roundEnd', false)).toBe(true);
});
test('count input', () => {
  expect(parseCountInput('3')).toBe(3);
  expect(parseCountInput('-12')).toBe(-12);
  expect(parseCountInput('+4')).toBe(4);
  expect(parseCountInput(' 0 ')).toBe(0);
  for (const bad of ['', '-', '+', '3.5', 'abc', '1e2']) expect(parseCountInput(bad)).toBeNull();
});
```

- [ ] **Step 2:** Run `npm test`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `session.ts`.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: session summary and count-check schedule`.

### Task 6: Saved settings and history

**Files:**
- Create: `src/storage.ts`
- Test: `src/storage.test.ts`

**Interfaces:**
- Consumes: `Summary`.
- Produces:

```ts
export interface Settings {
  step: 1 | 2 | 3; decks: 4 | 6 | 8; pace: 'slow' | 'medium' | 'fast';
  bankroll: number; unit: number;
}
export const DEFAULT_SETTINGS: Settings; // step 2, 6 decks, medium, 1000, 10
export interface HistoryEntry { date: string; step: 1|2|3; decks: 4|6|8; summary: Summary } // date is ISO
export function settingsError(s: Settings): string | null;
export function loadSettings(store?: Storage): Settings;
export function saveSettings(s: Settings, store?: Storage): void;
export function loadHistory(store?: Storage): HistoryEntry[];
export function addHistory(e: HistoryEntry, store?: Storage): void; // newest first
```

  Keys are `bjc.settings` and `bjc.history`. `store` defaults to `window.localStorage`; tests pass a small in-memory object with `getItem` and `setItem`.

- [ ] **Step 1: Write the failing tests**

```ts
test('settings round-trip', () => {
  const store = memoryStore();
  saveSettings({ ...DEFAULT_SETTINGS, decks: 8, step: 3 }, store);
  expect(loadSettings(store)).toEqual({ ...DEFAULT_SETTINGS, decks: 8, step: 3 });
});
test('missing or corrupt data falls back to defaults', () => {
  expect(loadSettings(memoryStore())).toEqual(DEFAULT_SETTINGS);
  expect(loadSettings(memoryStore({ 'bjc.settings': '{not json' }))).toEqual(DEFAULT_SETTINGS);
  expect(loadSettings(memoryStore({ 'bjc.settings': '{"decks":5}' }))).toEqual(DEFAULT_SETTINGS);
  expect(loadHistory(memoryStore({ 'bjc.history': 'null' }))).toEqual([]);
  expect(loadHistory(memoryStore({ 'bjc.history': '{not json' }))).toEqual([]);
});
test('history is newest first', () => {
  const store = memoryStore();
  addHistory(entry('2026-12-24T10:00:00Z'), store);
  addHistory(entry('2026-12-25T10:00:00Z'), store);
  expect(loadHistory(store).map(e => e.date)).toEqual(['2026-12-25T10:00:00Z', '2026-12-24T10:00:00Z']);
});
test('settings that cannot be played are rejected', () => {
  expect(settingsError(DEFAULT_SETTINGS)).toBeNull();
  expect(settingsError({ ...DEFAULT_SETTINGS, bankroll: 5, unit: 10 })).toBe('Bankroll must cover at least one unit.');
  expect(settingsError({ ...DEFAULT_SETTINGS, unit: 0 })).toBe('Unit must be more than zero.');
  expect(settingsError({ ...DEFAULT_SETTINGS, bankroll: NaN })).toBe('Enter a bankroll.');
  expect(settingsError({ ...DEFAULT_SETTINGS, unit: NaN })).toBe('Enter a unit size.');
});
```

- [ ] **Step 2:** Run `npm test`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `storage.ts`. A loaded settings object is accepted only if every field has a valid value; otherwise return the defaults.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: saved settings and history`.

### Task 7: Table screen and session hook

**Files:**
- Create: `src/ui/useTrainer.ts`, `src/ui/TableScreen.tsx`, `src/ui/CountCheck.tsx`, `src/ui/format.ts`, `src/ui/app.css`
- Modify: `src/ui/App.tsx` (temporarily render `TableScreen` with `DEFAULT_SETTINGS`)
- Test: `src/ui/format.test.ts`

**Interfaces:**
- Consumes: everything from Tasks 2 to 6.
- Produces:

```ts
// format.ts
export function money(n: number): string;      // 1040 -> "$1,040", 1007.5 -> "$1,007.50", -15 -> "-$15"
export function signed(n: number): string;     // 3 -> "+3", 0 -> "0", -2 -> "-2"
export const PACE_MS = { slow: 1000, medium: 600, fast: 300 } as const;

// useTrainer.ts
export interface Trainer {
  game: GameState;
  check: null | { result: CheckRecord | null };  // non-null while the count check is open
  note: string | null;                           // e.g. "Basic strategy: Stand"
  betMark: 'right' | 'wrong' | null;             // step 3, for the current round
  moves: Move[];                                 // legal moves when it is his turn, else []
  canBet: number[];                              // affordable units when a bet is needed, else []
  bet(units: number): void;
  move(m: Move): void;
  submitCount(n: number): void;
  closeCheck(): void;
  end(): void;
}
export function useTrainer(settings: Settings, onFinish: (log: SessionLog, endingBankroll: number) => void): Trainer;
```

What `useTrainer` does:
- Starts `newGame` with `Date.now()` as the seed and `planNextCheck(Math.random)`.
- While the phase is `'dealing'` or `'dealer'`, calls `advance` every `PACE_MS[settings.pace]`. While `'settled'`, waits one pace interval and calls `nextRound`. The timer is stopped while a count check is open.
- Steps 1 and 2: places a 1-unit bet itself at `'bet'`. Step 3: waits for `bet(units)`, records a `BetRecord` using `acceptableUnits(game.runningCount, cardsLeft(game))` and the exact `trueCount`, and sets `betMark`.
- Step 1: at `'player'`, plays `basicStrategy` for the active hand on the pace timer. Steps 2 and 3: waits for `move(m)`, records a `DecisionRecord` with `correct` from `basicStrategy(cards, dealerUp, { double, split })` taken from `legalMoves`, and `ms` since the move became available. If the move was wrong, sets `note` to `Basic strategy: Hit`, `Stand`, `Double` or `Split` until the next decision or round.
- Count checks: calls `tickRound` at each round start. Opens the check when `checkDue(plan, 'afterPlayer', true)` and the phase has just become `'dealer'` with `holeRevealed` false and `hadPlayerPhase` true, or when `checkDue(plan, 'roundEnd', hadPlayerPhase)` and the phase has just become `'settled'`. `submitCount(n)` records `{ said: n, actual: game.runningCount }` and shows it; `closeCheck()` plans the next check and resumes.
- `end()`, or the phase reaching `'over'`, calls `onFinish` once.

What the screens show:
- `TableScreen`: top row with a shoe bar, a discard tray and the bankroll via `money`. The tray is a vertical bar that fills by `pos / shoe.length`, with one tick mark per deck. Dealer cards with the hole card face down until revealed; each player hand with its bet in units; the active hand highlighted. A "Shuffling" banner while `justShuffled` is true and the phase is `'bet'` or `'dealing'`. Buttons Hit, Stand, Double, Split, disabled unless in `moves`; in step 3 at `'bet'` they are replaced by `1`, `2`, `4`, `8`, disabled unless in `canBet`. A tick or cross for `betMark`. The `note` text. An "End session" button. No count anywhere.
- `CountCheck`: a full-screen cover that hides the cards. Prompt "What's the running count?", a text field with `inputMode="numeric"`, a plus/minus toggle button, and Submit disabled while `parseCountInput` returns null. After submit: `You said +3. Actual +5. Off by 2.` (using `signed`; "Exactly right." when the difference is 0) and a Continue button.
- Layout: single column, max width about 480 px, centred on wider screens, buttons at least 48 px tall.

- [ ] **Step 1: Write the failing format test**

```ts
test('money', () => {
  expect(money(1040)).toBe('$1,040');
  expect(money(1007.5)).toBe('$1,007.50');
  expect(money(-15)).toBe('-$15');
});
test('signed', () => {
  expect([3, 0, -2].map(signed)).toEqual(['+3', '0', '-2']);
});
```

- [ ] **Step 2:** Run `npm test`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `format.ts`. Run `npm test`. Expected: PASS.
- [ ] **Step 4:** Implement `useTrainer.ts`, `CountCheck.tsx`, `TableScreen.tsx` and `app.css` as described.
- [ ] **Step 5:** Run `npm run build`. Expected: no type errors.
- [ ] **Step 6: Check by hand.** Run `npm run dev` and open the page at a phone-sized window. Confirm each of these: cards arrive one at a time; the hole card stays face down until the dealer plays; a wrong move shows the note and play continues; tapping a button twice quickly makes one move; a count check appears within 8 rounds, hides the cards, refuses "3.5" and accepts "-2"; the discard tray grows; no count is visible anywhere outside the check result.
- [ ] **Step 7:** Commit: `feat: table screen with count checks`.

### Task 8: Setup, summary and history screens

**Files:**
- Create: `src/ui/SetupScreen.tsx`, `src/ui/SummaryScreen.tsx`, `src/ui/HistoryScreen.tsx`
- Modify: `src/ui/App.tsx`, `src/ui/app.css`

**Interfaces:**
- Consumes: `Settings`, `settingsError`, `loadSettings`, `saveSettings`, `loadHistory`, `addHistory`, `summarize`, `SessionLog`, `money`, `signed`, `TableScreen`.
- Produces: the finished app flow. `App` holds `screen: 'setup' | 'table' | 'summary' | 'history'`.

- [ ] **Step 1:** `SetupScreen`: choices for step (labelled "1 Watch and count", "2 Count and play", "3 Count, play and bet"), decks (4, 6, 8), pace (Slow, Medium, Fast), and number fields for bankroll and unit. It opens with `loadSettings()`. Start is disabled while `settingsError` is not null, with the message shown under the fields. Start saves the settings and opens the table. A "History" link opens history.
- [ ] **Step 2:** `App` passes `onFinish` to the table: it calls `summarize`, calls `addHistory` with the current time, and opens the summary. A session with no checks, no decisions and no bets is not added to history.
- [ ] **Step 3:** `SummaryScreen` shows, in this order:
  - Count: `N checks, M exactly right, off by X on average` (one decimal), or "No count checks this session."
  - Decisions (steps 2 and 3): percent correct, average decision time in seconds to one decimal, then each miss as `9,7 vs K: you hit, correct was stand`.
  - Bets (step 3): percent correct, then each miss as `True count +3: you bet 1, correct was 4` (list every accepted bet when there are two, joined by "or").
  - Ending bankroll via `money`.
  - Buttons "Play again" (back to setup) and "History".
- [ ] **Step 4:** `HistoryScreen` lists `loadHistory()` newest first, one row each: local date, step, decks, count exact as `M/N`, decision percent, bet percent, with a dash where a figure is null. Shows "No sessions yet." when empty. A Back button returns to setup.
- [ ] **Step 5:** Run `npm test` and `npm run build`. Expected: both pass.
- [ ] **Step 6: Check by hand** with `npm run dev`: play a short session in each step; confirm step 1 plays the hand itself, step 3 asks for bets and marks them; end the session and check the summary lists the misses you made on purpose; reload the page and confirm the settings and the history row are still there; set bankroll 5 with unit 10 and confirm Start is disabled with the reason shown.
- [ ] **Step 7:** Commit: `feat: setup, summary and history screens`.

### Task 9: Install to home screen and publish

**Blocked on Devansh:** the Git URL, and whether the repo may be public. If public, follow the steps as written. If private, replace Steps 3 to 5 with Cloudflare Pages connected to the repo (build command `npm run build`, output `dist`) and skip the workflow file.

**Files:**
- Modify: `vite.config.ts`, `index.html`
- Create: `public/icon-192.png`, `public/icon-512.png`, `.github/workflows/deploy.yml`, `README.md`

- [ ] **Step 1:** `npm install -D vite-plugin-pwa`. In `vite.config.ts` add `VitePWA` with `registerType: 'autoUpdate'` and a manifest: name "Blackjack Count Trainer", short name "Count Trainer", `display: 'standalone'`, `start_url: '.'`, theme and background colour matching the table, and the two icons. Draw a plain icon (a spade on the table colour). Add the `viewport` and `apple-mobile-web-app-capable` meta tags and an `apple-touch-icon` link to `index.html`.
- [ ] **Step 2:** Run `npm run build` then `npm run preview`. Expected: the page loads, and the build output lists a service worker and `manifest.webmanifest`.
- [ ] **Step 3:** Add `.github/workflows/deploy.yml`: on push to `main`, run `npm ci`, `npm test`, `npm run build`, then publish `dist` with `actions/upload-pages-artifact` and `actions/deploy-pages`.
- [ ] **Step 4:** Add a short `README.md`: what the app is, the share link, and how to add it to an iPhone home screen (Share, then Add to Home Screen).
- [ ] **Step 5:** Commit: `feat: installable app and Pages deploy`. Then, only once Devansh has confirmed each of them: add the remote, push, merge `pilot` to `main`, and set the repo's Pages source to GitHub Actions.
- [ ] **Step 6: Check by hand** on the live link from a phone: the page loads, Add to Home Screen gives a full-screen app, and it still opens with the phone in airplane mode.

---

## Self-review notes

- Spec coverage: steps (Tasks 7, 8), table rules and count (Task 4), count checks (Tasks 5, 7), decisions and chart (Tasks 3, 7), bets and tray (Tasks 3, 7), pace (Task 7), five screens (Tasks 7, 8), storage (Task 6), install and hosting (Task 9). Non-goals have no tasks.
- Not covered by automated tests, by choice: the React screens and the timer in `useTrainer`. They are checked by hand in Tasks 7 and 8.
