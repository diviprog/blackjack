# Casino Table Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the one-hand trainer into a five-seat casino table with a hand that deals the cards, seats he can sit in at, and a strategy chart button.

**Architecture:** The round stays a plain state value in `src/game/`, moved one card at a time; it changes from one player to five seats. `useTrainer` still owns the clock, grading and count checks, and gains seat changes and the chart pause. A pure layout module works out where every card goes, and the table screen draws and animates it.

**Tech Stack:** TypeScript, React 18, Vite, Vitest, CSS and the browser's own animations. No new packages.

**Spec:** `docs/superpowers/specs/2026-12-24-casino-table-design.md`, which extends `2026-12-24-blackjack-count-trainer-design.md`. Read both.

**Where the work happens:** `~/projects/blackjack-counter`, existing branch `casino-table`. When work starts, copy this file to `docs/superpowers/plans/2026-12-24-casino-table.md` and commit it with Task 1. This plan does not push, merge or publish.

**Look reference:** `.superpowers/brainstorm/56287-1798146864/content/laptop-and-mobile-v2.html` (local only). A guide, not a pixel target.

## Global Constraints

- The running and true count are never shown during play. Bet feedback is right or wrong only. No decision timeouts.
- Seat 1 is on the player's right, seat 5 on the left. Code uses indexes 0 to 4 for seats 1 to 5. Deal and play run 0 to 4, then the dealer.
- Rules: dealer hits soft 17; blackjack pays 3:2; double any first two cards, including after a split; one split per seat; split aces get one card each; no surrender or insurance; reshuffle between rounds at 75%.
- No card he still has to count may be hidden by another card, the arm at rest, or the count-check cover.
- No scrolling during a hand at 375×550 upright or 667×330 sideways.
- One card per pace interval: slow 1000, medium 600, fast 300 ms, movement included.
- Original artwork only: no casino or machine branding, no sound.
- Every task ends with `npm test` and `npm run build` passing. Commit messages end with `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.

## Review Focus

- A quick second tap after finishing one hand must not play his next hand (test in Task 4).
- Opening the chart while a card is moving, or just before a count check, must not lose a card or the check (Task 4).
- Browser shortcuts such as Cmd+D, and a held-down key, must not play a move (Task 5).
- Turning the phone or resizing mid-round must move the cards, not deal them again (Task 6).
- With reduced motion, or a browser without `element.animate`, the game must still deal and accept moves (Task 6).

## File map

- `src/game/engine.ts`: five-seat round. `src/game/seating.ts` (new): who sits where next round.
- `src/game/strategy.ts`: also exposes the chart. `src/game/session.ts`: looked-up decisions. `src/storage.ts`: "Other players".
- `src/ui/useTrainer.ts`: clock, grading, checks, seat taps, chart pause.
- `src/ui/tableLayout.ts` (new): card and seat positions. `src/ui/Felt.tsx` (new): felt, seats, cards. `src/ui/DealerArm.tsx` (new): the arm. `src/ui/StrategyChart.tsx` (new): the chart.
- `src/ui/TableScreen.tsx`: header, felt, buttons, keyboard. `SetupScreen.tsx`, `SummaryScreen.tsx`, `app.css`: extended.

---

### Task 1: Five-seat round

**Files:** Modify `src/game/engine.ts`, `src/game/engine.test.ts`, `src/game/testHelpers.ts`; adapt `src/ui/useTrainer.ts` and `src/ui/TableScreen.tsx` only enough to compile and play seat 3 as today.

**Interfaces produced:**

```ts
type SeatKind = 'mine' | 'app' | 'empty';
interface Seat { kind: SeatKind; hands: PlayerHand[] }           // app hands have bet 0
// GameState: `seats: Seat[]` (always 5) replaces `hands`; `active: { seat: number; hand: number } | null`;
// `hadPlayerPhase` is removed.
// newGame and gameFromShoe options gain `kinds?: SeatKind[]`, default only index 2 is 'mine'.
setSeats(s: GameState, kinds: SeatKind[]): GameState             // only in phase 'bet', else returns s
needsCard(s: GameState): boolean                                 // phase 'player' and the active hand has one card
chartMove(s: GameState): Move                                    // moves here from useTrainer's correctMove
turnJustEnded(prev: GameState, next: GameState, who: 'mine' | 'all'): boolean
type Outcome = 'won' | 'lost' | 'push' | 'blackjack' | 'bust';
outcome(s: GameState, seat: number, hand: number): Outcome | null // 'bust' at once, the rest only when settled
// testHelpers: seatKinds('-ama-') => kinds for seats 1..5 (m mine, a app, - empty)
```

Behaviour the signatures do not settle:
- **Every state change draws at most one card.** Splitting only separates the pair; `advance` then draws the second card of the active hand while `needsCard` is true. `legalMoves` is empty meanwhile.
- After the hole card: dealer blackjack goes straight to phase `dealer`. Otherwise dealt blackjacks are marked done and play starts at the first unfinished seat, or goes to `dealer` if there is none.
- The dealer draws only if some hand at the table is neither bust nor a dealt blackjack. The hole card is always turned.
- `placeBet` puts the bet on each of his seats and returns `s` if the total exceeds the bankroll. `lastNet` is the total over his hands.
- `turnJustEnded` is true when `prev` is in phase `player` with an unfinished hand in those seats and `next` has none.

- [ ] **Step 1:** Point the existing engine tests at `s.seats[2].hands`, make the `run` helper also advance while `needsCard(s)`, and drop the `hadPlayerPhase` assertions. Add these tests (unit $10, bankroll $1000, 1 unit unless stated; shoe in deal order):
  - `deals right to left, then the dealer`: `-ama-`, shoe `2 3 4 K 5 6 7 9`. Seats 1,2,3 hold `2,5` / `3,6` / `4,7`; dealer `K,9`; running count 4; active `{ seat: 1, hand: 0 }`.
  - `a dealt blackjack waits while others play`: `-ama-`, shoe `10 A 9 7 8 K 9 K`. Stand at seat index 1 moves to index 3; stand again; bankroll 1015; outcome of index 2 is `blackjack`.
  - `dealer draws for an app hand after his bust`: `-am--`, shoe `10 10 10 8 6 6 K 5`; stand, hit. Dealer has 3 cards; bankroll 990.
  - `dealer does not draw against only a blackjack and a bust`: `-am--`, shoe `10 A 9 6 K 7 K`; hit. Dealer has 2 cards, hole turned; bankroll 1015.
  - `dealer blackjack ends the round for everyone`: `-am--`, shoe `10 10 A 8 9 K`. No player phase; bankroll 990.
  - `bankroll moves once by the total of his hands`: `-mm--`, 2 units, shoe `10 10 10 K 8 8`; stand both. Still 1000 before settling, then 1020; outcomes `won`, `push`.
  - `a bet must cover all his hands`: `-mm--`, bankroll 30: `placeBet(g, 2)` returns `g`.
  - `doubling uses money the next hand then lacks`: `-mm--`, bankroll 30, shoe `5 6 10 6 5 7 2`. Index 1 may double; after it does, index 2 may only hit or stand.
  - `split draws one card at a time`: `--m--`, shoe `8 6 8 10 3 K 10 10`. Split, advance, double, advance, stand, then run. `pos` never rises by more than 1 per call; bankroll 1030.
  - `split aces get one card each`: `--m--`, shoe `A 6 A 10 K 5 10`. Split, then two advances reach phase `dealer`.
  - `app seats play the chart without money`: `-am--`, seat 1 dealt `8,8` against 6. `chartMove` is `split`; its bets stay 0 and the bankroll is unchanged by its result.
  - `his turn can end before the app's`: `-ma--`. After he stands, `turnJustEnded` is true for `mine` and false for `all`.
- [ ] **Step 2:** Run `npx vitest run src/game/engine.test.ts`. Expected: the new tests fail.
- [ ] **Step 3:** Implement in `engine.ts`; adapt the hook (advance when `needsCard`) and screen. Keep mid-round checks working with `turnJustEnded`, and pass a "his turn happened this round" ref to `checkDue` in place of `hadPlayerPhase`.
- [ ] **Step 4:** Run `npm test && npm run build`. Expected: all pass, including the existing perfect-counter test.
- [ ] **Step 5:** Commit with the plan copy: `feat: five-seat round`.

### Task 2: Seat choices and the "Other players" setting

**Files:** Create `src/game/seating.ts`, `src/game/seating.test.ts`. Modify `src/storage.ts`, `src/storage.test.ts`, `src/ui/SetupScreen.tsx`.

**Interfaces produced:**

```ts
interface Seating { mine: number[]; app: number[] }  // mine in the order joined; app = seats the app holds when he is not there
initialSeating(others: 0 | 1 | 2 | 3 | 4): Seating   // mine [2]; app = first `others` of [1, 3, 0, 4]
seatKindsOf(s: Seating): SeatKind[]
seatRefusal(s: Seating, seat: number, bankroll: number, unit: number): string | null
toggleSeat(s: Seating, seat: number): Seating        // call only when seatRefusal is null
trimSeating(s: Seating, maxHands: number): Seating   // drops the most recently joined
// Settings gains `others: 0 | 1 | 2 | 3 | 4`, default 2
```

- [ ] **Step 1:** Write failing tests:
  - `others fill seats 2, 4, 1, 5`: kinds for 0, 2 and 4 others are `--m--`, `-ama-`, `aamaa`.
  - `joining and leaving`: from 2 others, joining index 1 then leaving it gives `app` there again; joining index 1 then leaving index 2 leaves index 2 `empty`.
  - `refusals`: leaving the only seat gives `You need at least one seat.`; a fourth hand gives `You can play up to three hands.`; joining a second seat with bankroll 15 and unit 10 gives `Your bankroll can't cover another hand.`
  - `trim returns the newest seats first`: mine `[2, 1, 4]` trimmed to 2 is `[2, 1]`.
  - `settings saved before "Other players" keep their values`: stored settings without `others`, step 3 and 8 decks, load with `others: 2` and the rest unchanged. An invalid `others` also becomes 2.
- [ ] **Step 2:** Run `npx vitest run src/game/seating.test.ts src/storage.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. On setup, add an "Other players" row of choices 0 to 4 after "Decks", in the existing style.
- [ ] **Step 4:** Run `npm test && npm run build`. Expected: pass.
- [ ] **Step 5:** Commit: `feat: seat choices and other-players setting`.

### Task 3: Strategy chart and looked-up decisions

**Files:** Modify `src/game/strategy.ts`, `src/game/strategy.test.ts`, `src/game/session.ts`, `src/game/session.test.ts`, `src/ui/SummaryScreen.tsx`, `src/ui/useTrainer.ts` (record `lookedUp: false` for now). Create `src/ui/StrategyChart.tsx`.

**Interfaces produced:**

```ts
type ChartCode = 'H' | 'S' | 'D' | 'd' | 'P';
interface ChartSection { title: string; rows: { label: string; codes: ChartCode[] }[] } // codes for dealer 2..10, A
strategyChart(): ChartSection[]      // read from the same HARD, SOFT and PAIRS data that basicStrategy uses
// DecisionRecord gains `lookedUp: boolean`; Summary gains `lookedUp: number`
StrategyChart(props: { onClose(): void })
```

- [ ] **Step 1:** Write failing tests:
  - `the chart lists every hand`: sections `Hard totals` (labels `8 or less`, `9` to `16`, `17+`), `Soft totals` (`A,2` to `A,9`) and `Pairs` (`A,A`, `10,10` down to `2,2`), each row with 10 codes.
  - `the chart shows the graded moves`: `11` is `DDDDDDDDDD`, `A,7` is `dddddSSHHH`, `9,9` is `PPPPPSPPSS`.
  - `looked-up decisions are not scored`: one right at 1000 ms, one wrong at 3000 ms, one wrong and looked up at 9000 ms give 50%, 2000 ms and `lookedUp` 1.
  - `only looked-up decisions`: accuracy and time are null, `lookedUp` 1.
- [ ] **Step 2:** Run `npx vitest run src/game`. Expected: the new tests fail.
- [ ] **Step 3:** Implement. The chart is a dialog labelled `Basic strategy` with Close at the top; Escape also closes it and focus starts on Close. Cells are coloured by move and also show text: `H`, `S`, `P`, `D`, and `Ds` for `d`. Key: `H hit · S stand · P split · D double, or hit if you can't · Ds double, or stand if you can't`. The summary adds `N looked up, not scored` when N is above 0, and leaves those out of the misses.
- [ ] **Step 4:** Run `npm test && npm run build`. Expected: pass. Old history entries have no `lookedUp`; the history screen must not read it.
- [ ] **Step 5:** Commit: `feat: strategy chart and looked-up decisions`.

### Task 4: Running a full table

**Files:** Modify `src/ui/useTrainer.ts`, `src/ui/format.ts`, `src/ui/TableScreen.tsx` (plain list of all seats in the old look, replaced in Task 5), `src/ui/countCheckTiming.test.tsx`. Create `src/ui/useTrainer.test.tsx`.

**Interfaces produced:**

```ts
// format.ts: time until a dealt card has landed, and until the arm is clear of the cards
LAND_MS = { slow: 400, medium: 300, fast: 140 }; CLEAR_MS = { slow: 650, medium: 480, fast: 230 }
// Trainer gains:
seats: { kind: SeatKind; next: SeatKind | null }[]   // next is set when a change waits for the next round
canTapSeats: boolean                                 // steps 2 and 3, no count check, chart closed
tapSeat(seat: number): void
chartOpen: boolean; canOpenChart: boolean; openChart(): void; closeChart(): void
```

Behaviour:
- **Who plays:** app seats play `chartMove` once per pace interval. In step 1 his seat does too.
- **Seat taps:** applied at once in phase `bet`, otherwise when the next round starts. Tapping again cancels and restores the original joining order. A refusal shows its text in `note`. Each new round trims to `floor(bankroll / unit)` hands first.
- **Bets:** affordable sizes and the `maxUnits` passed to `acceptableUnits` both divide by his number of hands. One bet record per round.
- **Mid-round check:** due when `turnJustEnded(prev, next, step === 1 ? 'all' : 'mine')`. If that never happened in the round, the check moves to round end. Nothing moves until it is answered; then the round carries on.
- **Moves:** `moves` is empty until `CLEAR_MS` after the last card was dealt, and decision time starts then. The 300 ms double-tap guard stays.
- **Chart:** stops the clock and empties `moves` and `canBet`. Not available while a check is open or about to open. Opening it in phases `dealing`, `player` or `dealer` marks his next decision this round as looked up; the mark clears on that decision or at the next round.

- [ ] **Step 1:** Write failing tests with `renderHook`, fake timers, and `shuffle` mocked to return a chosen shoe padded to 208 cards:
  - `app seats play and he is asked only for his own hand`.
  - `a seat tapped mid-round changes next round`, and `tapping twice cancels`.
  - `lost bankroll gives back the newest seat`.
  - `three hands at $10 with $70 allow only 1 and 2 units`, with one bet recorded.
  - `mid-round check opens after his last hand, before later app seats and the hole card`, then play continues after Continue.
  - `mid-round check moves to round end when he was dealt blackjack`.
  - `a second tap within 300 ms does not play the next hand`.
  - `the chart pauses dealing and marks one decision`; `opened between rounds it marks nothing`; `opened just before a check it is refused and the check still opens`.
- [ ] **Step 2:** Extend the perfect-counter test into three runs: step 1 with 4 others; step 2 with 4 others and seats 2 and 4 joined, always standing; and today's run with 0 others. Each must be exactly right in 12 checks.
- [ ] **Step 3:** Run `npx vitest run src/ui`. Expected: the new tests fail.
- [ ] **Step 4:** Implement, then run `npm test && npm run build`. Expected: pass.
- [ ] **Step 5:** Commit: `feat: run a full table with seats he can join`.

### Task 5: The casino table screen

**Files:** Create `src/ui/tableLayout.ts`, `src/ui/tableLayout.test.ts`, `src/ui/Felt.tsx`, `src/ui/TableScreen.test.tsx`. Modify `src/ui/TableScreen.tsx`, `src/ui/app.css`.

**Interfaces produced:**

```ts
interface TableLayout { w: number; h: number; cardW: number; cardH: number; strip: number; dealerCardW: number;
  seats: { x: number; y: number }[]; shoe: Box; tray: Box }      // Box = { x, y, w, h }; seat x is its centre, y its top
interface Place { x: number; y: number; scale: number; z: number }
tableLayout(w: number, h: number): TableLayout                   // felt size in px
handPlaces(l: TableLayout, seats: Seat[], grown: { seat: number; hand: number } | null): Place[][][] // [seat][hand][card]
dealerPlaces(l: TableLayout, count: number): Place[]
Felt(props: { game: GameState; trainerSeats: Trainer['seats']; canTapSeats: boolean; onTapSeat(seat: number): void; grown: { seat: number; hand: number } | null })
```

Starting values, as fractions of the felt, seats 1 to 5:
- Felt width 600 px and over: x `.864 .692 .5 .308 .136`, y `.302 .409 .451 .409 .302`, card width `min(.061w, .13h)`, strip half a card width.
- Under 600: x `.902 .7 .5 .3 .098`, y `.404 .46 .494 .46 .404`, card width `.087w`, strip `.58` of a card width.
- Card height is 1.42 × width. Long hands shrink the strip to stay on the felt. The growing column tries scale 1.3 and steps down by .05 until it covers no neighbour's strip.

- [ ] **Step 1:** Write failing layout tests at felt sizes 375×425, 667×235 and 1100×560:
  - `every hand stays on the felt`: seven-card hands at all seats, split or not, are inside it, with at least 12 px of each card showing.
  - `a growing hand covers no other rank`: for each seat and each split column, with every neighbour split and holding six cards.
  - `dealer cards clear the shoe, tray and seats`: with six dealer cards.
- [ ] **Step 2:** Write failing screen tests: H, S, D and P play and 1, 2, 4 and 8 bet; Cmd, Ctrl or Alt combinations, held keys and typing in the count box do nothing; a tapped seat shows `Next round`; Strategy opens and closes the chart.
- [ ] **Step 3:** Run `npx vitest run src/ui`. Expected: FAIL.
- [ ] **Step 4:** Implement:
  - Cards are one flat list keyed by reshuffle seed and position in the shoe, class `card`, with the rank as the first text and the suit beside it. This keeps the perfect-counter test's reading valid.
  - Seats are buttons labelled `Seat 1` to `Seat 5`. His have a gold ring, `You` and the bet. Results are `Won`, `Lost`, `Push`, `Blackjack`; `Bust` shows on any seat. The active seat's ring lights up; only his grows.
  - Felt look from the reference: green felt, wooden rail, curved `BLACKJACK PAYS 3 TO 2`, tray top left with a mark per deck, shoe top right.
  - The header holds bankroll and Strategy. End session sits below the buttons, or in the header when sideways. The screen is `100dvh`, widest 1100 px, centred.
  - The felt is measured with `ResizeObserver`, falling back to the window size where it is missing.
- [ ] **Step 5:** Run `npm test && npm run build`. Expected: pass. Look at it in the browser at 375×550, 667×330 and laptop size.
- [ ] **Step 6:** Commit: `feat: casino table screen`.

### Task 6: The dealing hand

**Files:** Create `src/ui/DealerArm.tsx`. Modify `src/ui/Felt.tsx`, `src/ui/TableScreen.tsx`, `src/ui/useTrainer.ts`, `src/ui/app.css`, `src/ui/TableScreen.test.tsx`.

**Interfaces produced:** `DealerArm(props: { layout: TableLayout; target: Place | null; dealKey: string; pace: Settings['pace'] })`. A new `dealKey` plays one reach. `Felt` gains `pace`.

- [ ] **Step 1:** Write failing tests:
  - `resizing mid-round keeps the same card elements and plays no new deal`.
  - `with reduced motion there is no arm and moves work at once`: `matchMedia` stubbed to match.
  - `cards sliding to the tray are not read as on the table`: they have class `leaving` and are hidden from screen readers. The perfect-counter reader ignores `.leaving`.
- [ ] **Step 2:** Run `npx vitest run src/ui`. Expected: FAIL.
- [ ] **Step 3:** Implement with `element.animate`, skipped where it does not exist:
  - The arm goes from rest to the shoe, to the card's place, and back to rest within `CLEAR_MS`; the card leaves the shoe with it and lands at `LAND_MS`. At rest it touches no card.
  - The shoulder sits at .74 of the felt width, above the top edge. At fast pace the hand goes only about a third of the way while the card slides on.
  - The arm also turns the hole card. Cards already down move by CSS transition when a hand grows or splits.
  - At the end of a round the cards slide to the tray in 300 ms.
  - With reduced motion there is no arm or sliding, and the wait before `moves` is 0.
- [ ] **Step 4:** Run `npm test && npm run build`. Expected: pass. Watch a round at each pace in the browser: one card at a time, right to left, with the arm clear before his buttons light up.
- [ ] **Step 5:** Commit: `feat: a hand deals the cards`.

### Task 7: Other screens and the full check

**Files:** Modify `src/ui/app.css`, `src/ui/StrategyChart.tsx`, `src/ui/SetupScreen.tsx`, `src/ui/SummaryScreen.tsx`, `src/ui/HistoryScreen.tsx`, `README.md`.

- [ ] **Step 1:** From 800 px wide, use the space: setup fields and summary panels in two columns, the three chart sections side by side, page width up to 960 px. The phone layout stays as it is.
- [ ] **Step 2:** Update the README: five seats, sitting in, Other players, Strategy and keyboard shortcuts.
- [ ] **Step 3:** Check a hard table by eye at 375×550, 667×330 and laptop size. Use an uncommitted scratch page that renders `Felt` with five seats, splits, a six-card hand and a five-card dealer hand. Expected: every rank and suit readable, nothing cut off, no scrolling. Delete the scratch page.
- [ ] **Step 4:** Play one session of each step in the browser, including joining and leaving a seat, a count check and the chart. Open History with an entry from before this change. Expected: no console errors and a correct summary.
- [ ] **Step 5:** Run `npm test && npm run build`. Expected: pass. Commit: `feat: laptop-width screens and README`.

A real iPhone is not covered by these checks. Devansh should try one after the build.
