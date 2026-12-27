# Architecture

TrainTally scores Ticket to Ride games in the browser. Each game version is described by JSON, and all versions share one scoring engine.

To add a game version or expansion, see [Adding a version](adding-a-version.md).

## Folders

| Path | What it holds |
| --- | --- |
| `public/data/` | Game data, fetched at runtime: the version index, one file per version, and shared bonuses and route tables |
| `src/config/` | Loads the JSON, validates version files, and resolves the bonuses and route table a version refers to |
| `src/domain/` | Types and logic for versions and game setup |
| `src/domain/score-entry/` | What users type in while scoring, the limits on it, and the bridge to the scoring engine |
| `src/domain/scoring/` | The scoring engine, split into `route`, `ticket`, `bonus`, `bonus-resolution`, `meeple`, `player` and `game` |
| `src/screens/` | One component per full screen |
| `src/components/` | Shared UI, with the scoring-screen sections in `scoring/` |

Two of the engine folders have similar names:

- `bonus-resolution/` compares players to decide who gets a bonus.
- `bonus/` turns one player's result into points.

Tests sit beside the code they cover, as `*.test.ts`.

## How a game flows through the app

1. `src/App.tsx` loads the version index and tracks the current screen. There is no router.
2. `NewGameScreen` loads the selected version with `loadGameConfig`. This validates the version file, then `resolveGameConfig` looks up its bonuses and route table. The result is a `GameConfig`.
3. Starting the game creates a `GameSetup`: the config plus the players. If the version uses only some of its bonuses per game, `selectBonuses` narrows the config first.
4. `ScoringScreen` keeps everything entered in a `ScoreEntry`, updated through `scoreEntryReducer`.
5. On every change, `scoreGame` converts the config, players and entry into engine inputs and calls `calculateCompleteGameScore`.
6. `ResultsScreen` shows the standings and each player's breakdown.

## Rules to keep

- **No React in `src/domain/`.** Game rules stay testable without the UI.
- **Store what was entered, never scores.** Scores are always recalculated from `ScoreEntry`, so they can't get out of sync.
- **Score the whole game together.** One player's input can change another player's bonus.
- **Use `scoreGame` as the only bridge** from entered values to final game scores.
- **Put version differences in JSON.** Don't check for a specific version id in code. If a version needs something new, add a general field or bonus type that other versions could use.

## Where to look

| To change… | Look in… |
| --- | --- |
| A version's trains, colors, bonuses or features | `public/data/versions/` |
| Which versions are listed, and their order | `public/data/game-versions-index.json` |
| A bonus's points, name or description | `public/data/shared/bonuses.json` |
| Points per route length | `public/data/shared/route-scoring.json` |
| The allowed fields in a version file | `src/domain/game-version.ts` and `src/config/validate-game-version.ts` |
| The kinds of bonus that exist | `src/domain/scoring/bonus/bonuses.ts` |
| How entered values become bonus results | `src/domain/score-entry/score-game.ts` |
| Train car and ticket limits | `src/domain/score-entry/limits.ts` |
| What can be entered for a player | `src/domain/score-entry/score-entry.ts` |
| Bonus and meeple controls on the scoring screen | `src/components/scoring/BonusSection.tsx` |
| Ranking and tiebreakers | `src/domain/scoring/game/calculate-standings.ts` |
| How player colors are displayed | `src/components/display.ts` |
| Game setup: players, colors, choosing bonuses | `src/screens/NewGameScreen.tsx` and `src/domain/game-setup.ts` |
| The production content security policy | `vite.config.ts` |

## Commands

| Command | Use |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run test:run` | Run the tests once |
| `npm run lint` | Run Oxlint |
| `npm run build` | Type-check and build |

The tests do not type-check, so run the build as well.

## Not built yet

The History and Settings screens are placeholders. Games are not saved, so leaving or refreshing the page loses the current one.
