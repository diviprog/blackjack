# Casino table: design

Date: 2026-12-24

Extends `2026-12-24-blackjack-count-trainer-design.md`. Everything there still holds unless this document changes it. Items marked **(my call)** were decided by Claude and are open to correction. Items marked **(agreed)** were proposed by Claude and accepted by Devansh.

## Intent

Devansh finds it hard to keep the count while playing his own hand. The current screen is one hand against the dealer on a plain panel. He wants it to look and feel like the blackjack machines in casinos: several player positions around a curved table and a hand that actually deals the cards. More seats also make the count harder in the way a real table does.

## Goals

- A casino-style table with five equal seats and a dealer's hand dealing each card.
- The app plays the other seats. In steps 2 and 3 he can sit in and play several hands himself.
- A small button at the top opens the standard basic strategy chart.

## Non-goals

- Named or branded casino machines, their artwork or sounds. The look is our own.
- Sound, chips that are dragged, other people joining over a network.
- App players that make mistakes, bet or have bankrolls.
- Play deviations by count, surrender, insurance.

## Anti-goals

- Nothing may keep a card he still needs to count out of view: not another card, not the count-check cover. The dealer's arm may pass over cards for a moment while it moves, but is clear of all of them before his turn, a pause or a count check.
- The running count and true count are still never shown during play.
- The table must not need scrolling during a hand. The smallest screens to fit are 375 by 550 px upright and 667 by 330 px sideways, which is a small iPhone with Safari's bars showing. **(my call)**

## Approaches

How to build the look:

1. **Drawn hand and cards, animated by the browser (picked by Claude; Devansh left the how to Claude).** Page elements and an inline drawing, moved with the browser's built-in animation. Sharp at any size, works offline, no new library.
2. **A game graphics engine on a canvas.** Fancier motion, but a large library, and the buttons, chart and tests would need rebuilding around it.
3. **Photos or video of a real hand.** Most lifelike, but hard to aim at five seats at three speeds, and heavy on a phone.

Layouts shown as mockups: whole table with equal seats, your hands enlarged in front, and phone turned sideways. **Devansh picked the whole table with equal seats.** He then asked for laptop and phone versions, so both are first-class screens.

## Seats

- Five seats on a curve. Seat 1 is on the player's right, seat 5 on his left. He starts in seat 3, the middle. **(agreed)**
- **Dealing goes from right to left as the player sees it (Devansh):** seats 1 to 5, then the dealer, then the same again. The dealer's first card is face up and second face down. Empty seats are skipped.
- Play goes in the same order, seat by seat, then the dealer. **(agreed)**
- A setup option, "Other players", fills 0 to 4 of the other seats; the default is 2. **(agreed)** They fill in the order seat 2, 4, 1, 5, so they sit closest to him first. **(my call)**
- App seats play basic strategy from the same chart used for grading, including doubles and splits. They have no money and show no bets. **(my call)**

### Sitting in

- In steps 2 and 3 he can play up to three hands. In step 1 the app plays every seat, including seat 3. **(agreed)**
- Tapping an app seat takes it over; tapping an empty seat adds a hand there. Tapping one of his own seats leaves it, and it goes back to the app or to empty, whichever it was. Seat 3 goes to empty, so moving seats does not add a hand to the table. He always keeps at least one seat. **(my call)**
- Changes apply between rounds only. **(agreed)** Because rounds follow each other automatically in step 2, a tap during a round is remembered, the seat shows "Next round", and the change applies when the next round starts. Tapping again cancels it. **(my call)**
- He cannot sit in at another seat unless the bankroll covers one unit on every hand. If losses mean it no longer does, the seats he joined most recently go back until it does. The session ends when it cannot cover one unit on one hand. **(my call)**
- Seat choices last for the session; a new session starts in seat 3. **(my call)**

## Rules with several hands

The table rules are unchanged. What they mean with several hands:

- The dealer checks for blackjack once, after the deal. If the dealer has it, the round ends for everyone.
- A seat dealt blackjack takes no turn. Play goes on for the others, and it is paid 3:2 at the end of the round.
- The dealer draws only if at least one hand at the table, his or the app's, is neither bust nor a dealt blackjack. The hole card is turned over in every case.
- Each seat can split once. Split hands sit together in that seat and are played one after the other.
- Doubles and splits are available only if the bankroll covers them on top of all his bets already on the table.
- The bankroll changes once, at the end of the round, by the total of all his hands.

## Bets

Steps 1 and 2 bet 1 unit on each of his hands. In step 1 the bankroll follows seat 3.

In step 3 he picks one size, 1, 2, 4 or 8 units, and it goes on each of his hands. It is graded once per round against the existing ramp. **(agreed)** Sizes the bankroll cannot cover across all his hands are disabled, and the expected bet is capped at the largest size that fits. **(my call)**

## Count checks

Every 1 to 4 rounds (first built as 3 to 8, shortened 2026-12-30), chosen at random, at one of two moments with equal chance:

- **Right after his last hand of the round is finished**, before any app seats still to play and before the hole card is turned. In step 1 this is after the last seat has played. If none of his hands had a turn, the check moves to the end of the round.
- **At the end of the round.**

The count covers every face-up card at every seat. As now, the table stays in view for a beat after the last card lands, then the cover goes up. After a mid-round check, the rest of the round carries on.

## Strategy chart

- A small "Strategy" button at the top of the table, in every step. It opens over the table and pauses the game; Close resumes it. **(agreed)** It cannot be opened during a count check. **(my call)**
- It shows the complete chart from the original design: hard totals, soft totals and pairs, by dealer card 2 to A, coloured by move with a key. Cells that mean "double, otherwise stand" are told apart from "double, otherwise hit". It is drawn from the same data the app grades with, so the two cannot disagree.
- A decision made after looking is marked "looked up" and left out of the accuracy score. **(agreed)** That means the current decision if it is his turn, otherwise his next decision in the same round. Opening it between rounds marks nothing. **(my call)**
- Looked-up decisions are also left out of the average time and the list of misses. The summary shows how many there were. **(my call)**

## The table screen

Original casino-style look: green felt, wooden rail, curved printing on the felt, a shoe at the top right and the discard tray at the top left. The mockup `laptop-and-mobile-v2.html` in `.superpowers/brainstorm/` (local only, not in the repo) is a guide, not a pixel target.

```
 Bankroll $1,040                    [Strategy]
 .-------------------------------------------.
 | tray               K [?]             SHOE |
 |                                           |
 |        BLACKJACK PAYS 3 TO 2              |
 |  9 7                                 A 4  |
 | seat 5                              seat 1|
 |        K 3                   8 8          |
 |       seat 4      10 6      seat 2        |
 |                  [ You ]                  |
 '-------------------------------------------'
    [ Hit ]  [ Stand ]  [ Double ]  [ Split ]
                 End session
```

- All seats are the same size. His have a gold ring and a "You" label.
- When it is his turn, that hand lifts and grows, then shrinks back when done. **(agreed)** It must not cover another seat's card ranks. For app seats the ring lights up without growing. **(my call)**
- Cards in a hand stack downward, each covering the one before except for a strip with its rank and suit on one line. Sideways fans do not fit five seats on a phone. Split hands are two columns side by side in the seat. **(my call)**
- For a split, only the column being played grows. If growing would cover a neighbour's rank, it grows less. **(my call)**
- The tray keeps a mark at each deck and must stay readable, since bets depend on it.
- His hands show the bet, and Won, Lost, Push or Blackjack at the end of the round. Bust shows on any seat. **(my call)**
### Laptop and phone

One table, laid out for the space it has:

- **Laptop:** a wide half-moon table with large cards, filling the window up to a sensible maximum and centred beyond that. The action buttons sit below it. H, S, D and P on the keyboard also hit, stand, double and split, and 1, 2, 4 and 8 place a bet. **(my call)**
- **Phone upright:** the same five seats on a tighter curve with smaller cards, and full-width buttons in thumb reach at the bottom.
- **Phone sideways:** the laptop arrangement at a smaller size. **(my call)**
- Setup, summary, history and the strategy chart also use the laptop's width sensibly rather than staying phone-sized. **(my call)**

### The dealing hand

- Its arm comes in from the shoe side, so it mostly stays off the dealer's cards. It reaches to the shoe, slides one card to its seat face up, and pulls back clear of the cards before the next one. It also deals hits, doubles, splits and dealer draws, and turns over the hole card. **(agreed)**
- One card per pace interval, as now: slow 1.0, medium 0.6, fast 0.3 seconds, movement included. A full reach takes about half a second, so at fast pace the hand stays out near the shoe and makes a shorter, quicker flick while the card slides to its seat; the pace itself does not change. **(my call)** A card that has landed must be clear of the hand for part of that interval.
- His action buttons work once the card has landed.
- At the end of a round the cards slide to the discard tray. **(my call)**
- If the device is set to reduce motion, cards simply appear at the same pace, without the hand. **(my call)**

## Saved data

"Other players" is saved with the other settings. Settings saved before this change keep their values and get the default of 2. Existing history still opens.

## How it is made

- Same stack; no new runtime library.
- The rules stay in plain, tested functions. The round state changes from one player to a list of seats, each marked as his, the app's or empty.
- Tests cover realistic cases: deal and play order, app seats playing by the chart, a dealt blackjack while others play, when the dealer draws, bankroll across several hands, joining and leaving seats, looked-up decisions in the summary, and old saved settings. The existing test that a perfect counter is always marked right is extended to a full table and several of his own hands.
- Checked by eye in a browser at 375 px wide, sideways and laptop size, including a five-seat table with splits and long hands.

## Left to the builder

- Exact sizes, colours, drawing of the hand, easing and card overlap.
- File layout and state shape.
- Wording of small labels.
