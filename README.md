# Blackjack Count Trainer

Practise keeping a Hi-Lo running count while you play blackjack hands. The app deals real hands and grades three things: your count, your play decisions (against basic strategy) and your bet sizes (against a fixed ramp by true count). It is paper money only.

Play it here: https://hilo-blackjack-trainer.vercel.app

## Add it to an iPhone home screen

1. Open the link in Safari.
2. Tap Share, then "Add to Home Screen".

It then opens full screen like an app and works offline. Your settings and history stay on your own device.

## The three steps

1. **Watch and count.** The app plays every hand; you only keep the count.
2. **Count and play.** You play your hands and keep the count.
3. **Count, play and bet.** You also size each bet from the true count.

## At the table

The table has five seats. Cards are dealt from your right to your left, then to the dealer. You start in the middle seat, and "Other players" on the setup screen fills 0 to 4 of the others. The app plays those by basic strategy.

- **Play more hands (steps 2 and 3).** Tap a seat to sit there, up to three hands. Tap one of your seats to leave it. During a round the change waits for the next one.
- **Strategy.** This button opens the basic strategy chart and pauses the game. A decision made after looking is not rated.
- **Keyboard.** H, S, D and P hit, stand, double and split. 1, 2, 4 and 8 place a bet.

Every 1 to 4 rounds the table is covered and you are asked for the running count.

## The session report

Each session ends with a report. It opens with up to three things to practise next, taken from this session and the five before it, then rates each part from 0 to 100%:

- **Counting:** partial credit for being off by 1 to 3.
- **Actions:** a wrong move loses more the more it costs on average, from a close call to a blunder.
- **Betting:** rounds to raise and rounds to stay low count half each.
- **Overall:** counting 50, actions 30, betting 20.

Below that are every count check, every missed move and every bet. History charts your ratings and reopens the report of any of your last 50 sessions (fewer if the browser runs out of space).

## Table rules

4, 6 or 8 decks. Dealer hits soft 17. Blackjack pays 3:2. Double on any first two cards, including after a split. One split only; split aces get one card each. No surrender or insurance. The shoe is reshuffled once 75% has been dealt.

Bet ramp: 1 unit at true count +1 or lower, 2 at +2, 4 at +3, 8 at +4 or higher.

## Run it locally

```
npm install
npm run dev
npm test
```

The design is in `docs/superpowers/specs/`.
