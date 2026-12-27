# Adding a version

How to add a Ticket to Ride game or expansion. For how the project fits together, see [Architecture](architecture.md).

Many versions need only JSON. Code changes are needed when a version has a rule the app can't express yet.

## Checklist

1. [ ] Collect the rules [from the rulebook](#1-collect-the-rules).
2. [ ] Create `public/data/versions/<name>.json`.
3. [ ] Add the version to `public/data/game-versions-index.json`.
4. [ ] Reuse or add a route table in `public/data/shared/route-scoring.json`.
5. [ ] Reuse or add bonuses in `public/data/shared/bonuses.json`.
6. [ ] If a rule doesn't fit, [make the code changes](#5-add-code-for-new-rules).
7. [ ] [Test it](#6-test-it).

## 1. Collect the rules

- Minimum and maximum players
- Train cars per player, and stations if any
- Player colors
- Every route length on the board, and its points
- The highest destination ticket value
- Each bonus: its points, how it is won, and what happens on a tie
- Whether all bonuses are used every game or only some
- How a tie for first place is broken
- Anything unusual, such as meeples or routes that score for another player

## 2. Create the version file

Copy the closest existing file in `public/data/versions/`. `france.json` is a good simple one. File names use hyphens (`northern-lights.json`) and ids use underscores (`northern_lights`).

| Field | Notes |
| --- | --- |
| `id`, `displayName` | The id must match the index entry |
| `minPlayers`, `maxPlayers` | Must match the index entry |
| `trainCarsPerPlayer` | Limits how many routes can be entered |
| `maxTicketPoints` | Optional. Highest ticket value accepted; 40 if omitted |
| `stationsPerPlayer` | A number, or `null` without stations |
| `playerColors` | At least `maxPlayers` colors, using names from `src/components/display.ts` |
| `routeScoring` | A table name from `route-scoring.json` |
| `features` | See below. Include every flag |
| `bonuses` | Ids from `bonuses.json`, in display order. May be empty |
| `bonusSelectionCount` | Optional. How many of `bonuses` are picked per game. All are used if omitted |
| `tiebreakers` | Optional. Applied in order; tied players share a rank if omitted. Values are in `TIEBREAKERS` in `src/domain/game-version.ts` |
| `meepleConfig` | Meeple colors and points, or `null`. See `germany.json` |

| Feature flag | Effect |
| --- | --- |
| `hasStations` | Must be `true` exactly when `stationsPerPlayer` is a number |
| `hasMeeples` | Must be `true` exactly when `meepleConfig` is set |
| `routesCanScoreForOthers` | Shows inputs for routes that score for another player, as in Old West |
| `hasFerries`, `hasShips` | Informational only. Nothing reads them yet |

Then add an entry to `public/data/game-versions-index.json`. The order there is the order in the version dropdown, and the first entry is selected by default.

## 3. Choose the route table

The table decides which route lengths can be entered, as well as their points. Use an existing table only if both match the board. For example, the Europe table has no lengths 5 or 7.

## 4. Choose the bonuses

Reuse a bonus only if its points, wording and rule all match. Otherwise add a new one to `bonuses.json`, with its `id` the same as its key.

| The rule | `scoringType` | `entryMode` | Example |
| --- | --- | --- | --- |
| Players judge who won | `simple` | `manualAward` | `longest_route` |
| Most completed tickets | `simple` | `mostCompletedTickets` | `globetrotter` |
| Most completed tickets worth N or less | `simple` | `mostCompletedTickets` with `maxTicketPoints` | `local_network` |
| Most routes of one length | `simple` | `mostRoutesOfLength` with `routeLength` | `small_step_strategist` |
| Most trains left | `simple` | `mostTrainsLeft` | `cost_efficiency` |
| Most of something the app doesn't track | `simple` | `mostEntered` | `ferry_master` |
| Points for each item | `simple` | `perPlayerCount` with `isPerItem: true` | `unused_stations` |
| Points by finishing position | `playerRanked` | none | `bullet_train` |
| Points by size of each connected region group | `multipleRegions` | none | `connected_regions` |

For simple bonuses, `maxCount` caps the count a player can enter; use `null` for no cap. In the `most…` modes everyone tied for the most gets the full points, and nobody wins with zero.

`mostEntered` and `manualAward` cover most unusual bonuses without new code.

## 5. Add code for new rules

Only needed when nothing above fits. Find the kind of change you're making:

**New `entryMode` for a simple bonus**

- `src/domain/scoring/bonus/bonuses.ts`: add it to `SimpleBonusEntryMode`, with any new bonus fields
- `src/domain/score-entry/score-game.ts`: handle it in `resolveSimpleBonus`, and in `comparedValue` if players are compared
- `src/components/scoring/BonusSection.tsx`: add its control in `SimpleBonusControl`, and its wording in `comparedValueLabel` if it is awarded automatically
- `src/config/game-data.test.ts`: add it to the list of allowed modes

**New `scoringType`**

- `src/domain/scoring/bonus/bonuses.ts`: add its type to `Bonus`
- `src/domain/scoring/bonus/`: add a calculator and call it from `calculate-bonus-score.ts`
- `src/domain/scoring/bonus-resolution/`: add a resolver if players are compared
- `src/domain/score-entry/score-game.ts`: handle it in `scoreGame`
- `src/components/scoring/BonusSection.tsx`: add its control
- `src/config/game-data.test.ts`: check its fields

**New tiebreaker**

- `src/domain/game-version.ts`: add it to `TIEBREAKERS`
- `src/domain/scoring/game/calculate-standings.ts`: handle it in `tiebreakerValue`
- `src/screens/ResultsScreen.tsx`: add its wording to `TIEBREAKER_LABELS`

**New version field or feature flag**

- `src/domain/game-version.ts`: add it to the type
- `src/config/validate-game-version.ts`: validate it
- `public/data/versions/`: add it to every file if it is required
- The scoring or UI code that uses it

**New kind of value to enter for a player**

- `src/domain/score-entry/score-entry.ts`: add it to `PlayerEntry`, `createPlayerEntry`, the actions and the reducer
- `src/domain/score-entry/score-game.ts`: pass it to the engine
- `src/components/scoring/` and `src/screens/ScoringScreen.tsx`: add the input

**New player or meeple color**

- `src/components/display.ts`: add its hex value, and check that `playerTextColor` is readable on it

## Easy to miss

- **Shared data affects other versions.** Before editing an existing bonus or route table, search `public/data/versions/` for its name.
- **`hasStations` doesn't score stations.** Add the `unused_stations` bonus too. Its limit of 3 comes from the bonus's `maxCount`, not from `stationsPerPlayer`.
- **The compiler won't catch everything.** A new entry mode or scoring type missing from `BonusSection.tsx` still builds, but its control never appears. One missing from `comparedValue` always counts as 0.
- **Unknown colors don't fail.** They appear gray.
- **A high ticket is rejected** if it is worth more than 40 and `maxTicketPoints` isn't set.

## 6. Test it

```bash
npm run test:run
npm run lint
npm run build
```

`src/config/game-data.test.ts` automatically checks every version in the index: that its file is valid, matches the index, has enough colors, and refers to real bonuses and a real route table. It can't tell whether the points match the rulebook, or notice a version file missing from the index.

If you added new rules, add scoring tests to `src/domain/score-entry/score-game.test.ts`. `loadRealGameConfig('<id>')` loads the real data for a version.

Then run `npm run dev` and score a game with the new version:

- It appears in the dropdown with the right player limits and colors.
- The route lengths match the board.
- Each bonus has a working control and gives the right points, including on a tie.
- The highest ticket can be entered.
- The results and any tiebreaker are right.

## Example: Northern Lights

Northern Lights needed both data and code. See it all with `git show b72f7d1`.

**Data**

- `versions/northern-lights.json` and its index entry
- A new `standard_1-5` route table
- 11 new bonuses

**New rules, and the code they needed**

| Rule | Main changes |
| --- | --- |
| Only 4 of the 11 bonuses are used each game | `bonusSelectionCount`, `selectBonuses`, `BonusPicker.tsx`, `NewGameScreen.tsx` |
| Bonuses for trains left, routes of one length, and counts the app doesn't track | Three new entry modes in `bonuses.ts`, `score-game.ts` and `BonusSection.tsx` |
| "Most of" bonuses beyond Globetrotter | `resolve-globetrotter.ts` became the general `resolve-most-bonus.ts` |
| Ties broken by completed tickets, then bonuses won | `tiebreakers`, `calculate-standings.ts`, `ResultsScreen.tsx` |

Another version with rules like these can now use them from JSON alone.
