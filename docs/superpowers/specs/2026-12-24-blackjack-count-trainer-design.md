# Blackjack count trainer: design

Date: 2026-12-24

Items marked **(my call)** were decided by Claude, not by Devansh, and are open to correction.

## Intent

Devansh knows blackjack basic strategy and knows how Hi-Lo counting works. Each is fine on its own. What breaks is doing them together: keeping the running count while also reading his hand against the dealer's and deciding what to do. Bet sizing from the count is a third thing to juggle on top.

The app is an evaluator he practises against. It deals real hands and grades three things: his count, his play decisions and his bet sizes. Friends should be able to use it from a link.

## Goals

- Practise keeping a Hi-Lo running count while playing hands.
- Grade three things: count accuracy, decision accuracy against basic strategy, bet accuracy against a fixed ramp.
- Add the load in steps, so there is always an easier level to drop back to.
- Free to share: friends open a link, no accounts, no App Store, no fees.

## Non-goals (pilot)

- Play deviations by count (for example standing on 16 against a 10 at a positive count). Devansh doesn't know them yet; a later mode can teach them.
- Counting systems other than Hi-Lo.
- Other players at the table. A likely next difficulty lever, not in the pilot.
- Surrender, insurance, side bets.
- Accounts, a server, syncing stats between devices.
- A native iOS app.

## Anti-goals

- The running count or true count is never visible during play. It appears only as feedback after a count check and in the end-of-session review.
- No decision timeouts. Speed is not what is being trained; a clock that fails him would train the wrong thing.
- Feedback must not hand him the count. In particular, bet feedback during play is only right or wrong, never the true count.

## Approaches

1. **Full table from the start.** Every hand he bets, plays and counts. Closest to the first description. If the count falls apart there is no easier level to drop back to.
2. **Same table, load added in steps (picked by Devansh).** One game with parts switched on or off: watch and count, then count and play, then count, play and bet. He can start at any step, so this includes approach 1.
3. **Separate drills** (count flashcards, strategy quiz). Dropped: he already knows each skill alone, and the problem is doing them together.

## The three steps

| Step | He does | App does | Graded |
|------|---------|----------|--------|
| 1. Watch and count | Keeps the count | Plays his hand by basic strategy, bets 1 unit | Count |
| 2. Count and play | Keeps the count, plays the hand | Bets 1 unit | Count, decisions |
| 3. Count, play and bet | Keeps the count, plays the hand, sizes the bet | Nothing | Count, decisions, bets |

The step is chosen on the setup screen and fixed for the session. **(my call)**

## Table rules

Devansh chose: 4, 6 or 8 decks; a paper-money starting bankroll; blackjack payout is not important.

The rest are **(my call)**, picked as a common Las Vegas shoe game and kept fixed so there is exactly one strategy chart:

- One player against the dealer.
- Dealer hits soft 17.
- Blackjack pays 3:2.
- Double on any first two cards, including after a split.
- A pair can be split once (two hands, no resplit). Split aces get one card each and no further decisions. A ten-value card on a split ace is 21, not blackjack.
- Any two ten-value cards count as a pair (the chart never splits them).
- Dealer checks for blackjack when showing an ace or ten. If the dealer has it, the hole card is revealed and the round ends.
- No surrender, no insurance.
- The shoe is reshuffled when 75% of it has been dealt, between rounds. The table shows a "Shuffling" notice and the count restarts at 0.

## The count

Hi-Lo: 2 to 6 are +1, 7 to 9 are 0, tens, face cards and aces are -1.

The running count covers every card that has been turned face up since the last shuffle. The dealer's hole card counts only once it is revealed. If the round ends without the hole card being revealed (he busts or has a blackjack and the dealer has no need to play), it is revealed anyway before the cards are cleared, so every dealt card is seen. **(my call)**

### Count checks

Devansh chose: the game stops after a random 3 to 8 hands and asks for the running count, then shows how far off he was.

Details, **(my call)**:

- After each check, pick the next gap uniformly from 3 to 8 rounds.
- When a check is due, it fires at one of two moments, chosen at random with equal chance: at the end of the round, or right after his last action on his hand and before the dealer's hole card is turned. The second is where the juggling breaks. In step 1 he takes no actions, so the mid-round moment is right after the app finishes playing his hand.
- During a check the cards on the table are hidden, so he cannot recount them.
- He enters a whole number, positive or negative. The app then shows his count, the actual count and the difference. He carries on from the actual count.

## Decisions

In steps 2 and 3 he chooses Hit, Stand, Double or Split. Buttons for moves that are not legal are disabled.

Each choice is compared to the chart below. The game always carries on with the move he chose. A wrong move shows a brief note naming the correct move (for example "Basic strategy: Stand") that does not pause the game. **(my call)**

Time from the moment a decision is available to the moment he taps is recorded, for the average shown in the summary. It is never used to fail him.

### Basic strategy chart

For 4 to 8 decks, dealer hits soft 17, double after split, no surrender. Columns are the dealer's upcard. H hit, S stand, D double (hit if doubling is not available), Ds double (stand if doubling is not available), P split.

Hard totals:

| Hand | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | A |
|------|---|---|---|---|---|---|---|---|----|---|
| 8 or less | H | H | H | H | H | H | H | H | H | H |
| 9 | H | D | D | D | D | H | H | H | H | H |
| 10 | D | D | D | D | D | D | D | D | H | H |
| 11 | D | D | D | D | D | D | D | D | D | D |
| 12 | H | H | S | S | S | H | H | H | H | H |
| 13 to 16 | S | S | S | S | S | H | H | H | H | H |
| 17 or more | S | S | S | S | S | S | S | S | S | S |

Soft totals:

| Hand | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | A |
|------|---|---|---|---|---|---|---|---|----|---|
| A,2 and A,3 | H | H | H | D | D | H | H | H | H | H |
| A,4 and A,5 | H | H | D | D | D | H | H | H | H | H |
| A,6 | H | D | D | D | D | H | H | H | H | H |
| A,7 | Ds | Ds | Ds | Ds | Ds | S | S | H | H | H |
| A,8 | S | S | S | S | Ds | S | S | S | S | S |
| A,9 | S | S | S | S | S | S | S | S | S | S |

Soft totals of three or more cards use the same rows by total (soft 13 to soft 20). Soft 12 (A,A when a split is not available) is a hit against everything.

Pairs (only while a split is still available; otherwise play the hand as its hard or soft total):

| Hand | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | A |
|------|---|---|---|---|---|---|---|---|----|---|
| A,A | P | P | P | P | P | P | P | P | P | P |
| 10,10 | S | S | S | S | S | S | S | S | S | S |
| 9,9 | P | P | P | P | P | S | P | P | S | S |
| 8,8 | P | P | P | P | P | P | P | P | P | P |
| 7,7 | P | P | P | P | P | P | H | H | H | H |
| 6,6 | P | P | P | P | P | H | H | H | H | H |
| 5,5 | D | D | D | D | D | D | D | D | H | H |
| 4,4 | H | H | H | P | P | H | H | H | H | H |
| 3,3 and 2,2 | P | P | P | P | P | P | H | H | H | H |

## Bets

Step 3 only. Before each round he picks a bet of 1, 2, 4 or 8 units. One unit is the table minimum (default $10, set on the setup screen). Starting bankroll defaults to $1,000. In steps 1 and 2 the app bets 1 unit every round.

The ramp is **(my call)**:

| True count | Bet |
|------------|-----|
| +1 or lower | 1 unit |
| +2 | 2 units |
| +3 | 4 units |
| +4 or higher | 8 units |

True count is the running count divided by decks left in the shoe, rounded down.

The table shows a discard tray that fills as cards are dealt, with a mark at each deck, so he has to estimate decks left by eye as at a real table. To be fair to that estimate, a bet is marked right if it matches the ramp using either the exact decks left or decks left rounded to the nearest half deck. **(my call)**

During play the only bet feedback is right or wrong. The true count and the expected bet for each round are shown in the end-of-session review.

If the bankroll cannot cover the chosen bet, larger bet buttons are disabled. If it cannot cover a double or split, those buttons are disabled and that decision is graded against the best available move. If the bankroll cannot cover 1 unit, the session ends.

## Pace

A setup option with three speeds for how fast cards are dealt: slow, medium, fast (roughly 1.0, 0.6 and 0.3 seconds per card; the builder can tune these). **(my call)**

## Screens

Built for a phone held upright first, and usable on a laptop. Visual styling is left to the builder: a plain, readable card table.

1. **Setup.** Step (1, 2 or 3), decks (4, 6 or 8), pace, starting bankroll, unit size. A Start button and a link to History.
2. **Table.**

```
 Shoe [#######---]   Discard [||  ]        Bankroll $1,040
 ----------------------------------------------------------
                    Dealer:  K  [?]

                    You:     9  7      (bet: 2 units)
 ----------------------------------------------------------
        [ Hit ]  [ Stand ]  [ Double ]  [ Split ]
                                             [ End session ]
```

   Before each round in step 3, the action buttons are replaced by bet buttons: `[1] [2] [4] [8]`.

3. **Count check.** Covers the table. "What's the running count?", a number entry with a plus/minus toggle, then the result: "You said +3. Actual +5. Off by 2."
4. **Summary.** Shown when he ends the session or the bankroll runs out:
   - Count: number of checks, how many exactly right, average amount off.
   - Decisions: percent correct, average decision time, and a list of the misses (his hand, dealer upcard, his move, correct move).
   - Bets (step 3): percent correct, and a list of the misses (true count, his bet, expected bet).
   - Ending bankroll.
5. **History.** Past sessions, newest first: date, step, decks, and the three accuracy figures, so he can see improvement over time.

## How it is made

All **(my call)**; Devansh asked for a web app that is free to share.

- A web app that runs entirely in the browser: TypeScript, React and Vite. No server.
- Settings and session history are saved on the device in the browser's local storage.
- Installable to a phone home screen and usable offline (web app manifest and service worker).
- Hosted free on GitHub Pages, deployed from the repo by a GitHub Actions workflow on push to main. On a free GitHub plan this needs the repo to be public. **Open: Devansh to confirm a public repo, or pick a private repo with a different free host (Cloudflare Pages or Vercel).**
- The game rules (shoe, dealing, hand totals, payouts, count, true count, strategy chart, bet grading) live in plain functions separate from the screens, and are unit tested. The shuffle takes a seed so tests can replay a known shoe.
- Tests cover realistic cases only: the strategy chart against the tables above, count and true count on known card sequences, payouts for win, loss, push, blackjack, double and split.

## Left to the builder

- Visual design, card rendering and animation.
- File layout and state management inside the app.
- Exact pace timings and the wording of on-screen messages.
- Tooling details (test runner, lint, the PWA plugin).
