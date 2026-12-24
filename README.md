# Blackjack Count Trainer

Practise keeping a Hi-Lo running count while you play blackjack hands. The app deals real hands and grades three things: your count, your play decisions (against basic strategy) and your bet sizes (against a fixed ramp by true count). It is paper money only.

Play it here: https://diviprog.github.io/blackjack/

## Add it to an iPhone home screen

1. Open the link in Safari.
2. Tap Share, then "Add to Home Screen".

It then opens full screen like an app and works offline. Your settings and history stay on your own device.

## The three steps

1. **Watch and count.** The app plays the hand; you only keep the count.
2. **Count and play.** You play the hand and keep the count.
3. **Count, play and bet.** You also size each bet from the true count.

Every 3 to 8 hands the table is covered and you are asked for the running count.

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
