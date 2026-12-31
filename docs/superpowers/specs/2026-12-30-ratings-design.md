# Ratings and session report: design

Date: 2026-12-30

Extends the two 2026-12-24 designs. Everything there holds unless changed here. **(Devansh)** marks what he asked for or picked; everything else is Claude's call and open to correction.

## Intent

Devansh wants a finer evaluation, a detailed and exhaustive end report, and a percentage rating for counting, actions and betting. The report should give an overall grade, show progress, and above all say **what to practise next. (Devansh)**

## Non-goals

- Play deviations by count. Actions are still graded against the basic strategy chart.
- Any rating or count shown during play. Feedback at the table stays as it is.
- Accounts, sharing or comparing with friends.
- Scoring speed. Times are shown, never rated.

## Approaches

- **Straight right or wrong:** easiest to read, but close calls cost as much as blunders and always betting 1 unit scores well.
- **Weighted (Devansh picked this):** partial credit and balanced halves.
- **Money lost:** truest for actions and bets, but a wrong count has no direct price and it is harder to learn from.

## Ratings

Each is 0 to 100%, rounded to a whole number. "–" means nothing was graded.

**Counting:** the average over count checks. Exact 100, off by 1 is 75, by 2 is 50, by 3 is 25, by 4 or more 0.

**Actions:** the average over decisions. The right move is 100. A wrong move depends on what it costs on average, as a share of the bet:

| Average cost | Name | Credit | Example |
|---|---|---|---|
| under 5% | close call | 50 | hitting 12 against 4 |
| 5% to 20% | mistake | 25 | standing on soft 18 against 9 |
| 20% or more | blunder | 0 | hitting 11 against 6 instead of doubling |

The app works the cost out from the table rules. The chart decides which move is right; the cost only decides how wrong the other one was. Looked-up decisions are still left out.

**Betting (step 3):** each bet is 100 if right, 50 if one size away (sizes 1, 2, 4, 8), otherwise 0.
- Raise rounds (every accepted bet is 2 or more) and low rounds are averaged separately. Each is half the rating, so always betting 1 cannot score well.
- If no raise round came up, the rating is "–" with the note "the count never called for a raise". It is left out of the overall.
- If the next count check shows he was off by some amount, and his bet was right for a count off by that amount, the bet is marked "right for the count you had" and left out. The count check already cost him. This is a best guess: the slip may have come after the bet. A bet with no later check is graded normally.

**Overall:** counting 50, actions 30, betting 20, shared out in proportion among the parts that were rated. In step 1 it equals counting.

A rating from fewer than 5 checks, 20 decisions or 3 raise rounds is marked "small sample".

## The report, top to bottom

1. **Practise next:** up to three weak spots, worst first, each with its evidence.
2. **Ratings:** overall and the three parts, each with the change from the average of the last 5 sessions of the same step.
3. **Counting:** every check in order (round, mid-round or round end, said, actual, off by), then average error mid-round and at round end, and whether he tends to run high or low.
4. **Actions:** a table by type (hard 12 to 16, doubling 9 to 11, soft hands, pairs, everything else) with right, total and average time. Then every miss with its name and cost, worst first, identical ones grouped. Then hands he looked up.
5. **Betting:** raise rounds and low rounds, how often he bet too little or too much, then every bet in order.
6. **Bankroll:** start, end and change, labelled as luck, not skill.
7. **How this is scored:** the rules above in a few lines, closed until tapped.

Lists longer than 10 rows show 10 and a "Show all" button. Sections for parts the step does not grade are hidden.

## Practise next

- Weak spots come from this session and the last 5 before it that have detail saved. This session counts double.
- The candidates are: counting mid-round, counting at round end, each action type, raising the bet, keeping the bet low.
- A spot needs at least 2 misses to appear, or a looked-up hand plus a miss. Spots are ranked by rating points lost, using the overall weights.
- Action spots name the hands most often missed, such as "soft 18 against 9, 10, A".
- With nothing missed: "No repeated mistakes. Try a faster pace, more players or the next step." With misses that do not repeat, it says no weak spot stands out yet.
- Figures for this session and earlier ones are shown apart.

## History

- Each new session saves its ratings and full detail. Detail is kept for the latest 50 sessions; ratings are kept for all. If the browser runs out of space, detail is kept for fewer.
- History lists overall and the three ratings. Tapping a session that has detail opens its report.
- Above the list, a small line chart shows overall and the three ratings over the last 20 rated sessions.
- Sessions played before this change keep their old figures, are labelled "before ratings", and cannot be opened or charted.

## Also recorded

The round number for every check, decision and bet; whether a check was mid-round or at round end; and the running count and cards left behind each bet. No new library is needed.

## Testing

Realistic cases only: each scoring table, the always-bets-1 player, a bet that matched a wrong count, a session with no raise rounds, overall weights in each step, practice ranking across sessions, known cheap and costly moves, old history still opening, and a perfect player rating 100 in everything.

## Known limit

Easy hands (such as standing on hard 20) count like any other, so the actions rating will usually look high. The table by type and Practise next are where weak spots show.
