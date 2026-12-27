import type { GameConfig } from '../game-config'
import type { PlayerSetup } from '../game-setup'
import type { SimpleBonus } from '../scoring/bonus/bonuses'
import type { PlayerBonusInputs } from '../scoring/bonus-resolution/bonus-resolution'
import type { CompleteGameScoreResult } from '../scoring/game/complete-game-score'
import type { Player } from '../scoring/player/player'
import type { ScoreLimits } from './limits'
import type { PlayerEntry, ScoreEntry } from './score-entry'

import { mergePlayerBonusInputs } from '../scoring/bonus-resolution/merge-player-bonus-inputs'
import { resolveManualBonus } from '../scoring/bonus-resolution/resolve-manual-bonus'
import { resolveMostBonus } from '../scoring/bonus-resolution/resolve-most-bonus'
import { resolvePlayerRankedBonus } from '../scoring/bonus-resolution/resolve-player-ranked-bonus'
import { calculateCompleteGameScore } from '../scoring/game/calculate-complete-game-score'
import { playerTrainCarsUsed } from './limits'
import { createPlayerEntry, EMPTY_RANKED_VALUE } from './score-entry'

export interface EntryIssue {
  playerId: string
  message: string
}

// Problems that must be fixed before a game can be finished.
export function entryIssues(
  players: PlayerSetup[],
  entry: ScoreEntry,
): EntryIssue[] {
  const issues: EntryIssue[] = []

  for (const player of players) {
    const used = playerTrainCarsUsed(
      entry.players[player.id] ?? createPlayerEntry(),
    )

    if (used > entry.limits.trainCarsPerPlayer) {
      issues.push({
        playerId: player.id,
        message: `${player.name} uses ${used} of ${entry.limits.trainCarsPerPlayer} train cars.`,
      })
    }
  }

  return issues
}

export interface ReceivedRoutes {
  builderId: string
  routeCounts: Record<number, number>
}

// Routes other players built whose points go to `playerId`, one entry
// per builder that gave them any.
export function routesReceived(
  entry: ScoreEntry,
  playerId: string,
): ReceivedRoutes[] {
  return Object.entries(entry.players)
    .map(([builderId, builder]) => ({
      builderId,
      routeCounts: builder.routesForOthers[playerId] ?? {},
    }))
    .filter(({ routeCounts }) =>
      Object.values(routeCounts).some((count) => count > 0),
    )
}

// A player's own routes plus routes built for them by others.
function scoringRouteCounts(
  entry: ScoreEntry,
  playerId: string,
  playerEntry: PlayerEntry,
): Record<number, number> {
  const counts = { ...playerEntry.routeCounts }

  for (const { routeCounts } of routesReceived(entry, playerId)) {
    for (const [length, count] of Object.entries(routeCounts)) {
      const key = Number(length)

      counts[key] = (counts[key] ?? 0) + count
    }
  }

  return counts
}

// Upper bound for a per-player count bonus, or null when unbounded.
export function bonusCountLimit(bonus: SimpleBonus): number | null {
  return bonus.maxCount
}

// The value players are compared on for a "most X wins" bonus.
export function comparedValue(
  bonus: SimpleBonus,
  player: PlayerEntry,
  limits: ScoreLimits,
): number {
  switch (bonus.entryMode) {
    case 'mostCompletedTickets': {
      const maxPoints = bonus.maxTicketPoints ?? Infinity

      return player.tickets.filter(
        (ticket) => ticket.completed && ticket.points <= maxPoints,
      ).length
    }

    case 'mostRoutesOfLength':
      return bonus.routeLength === undefined
        ? 0
        : (player.routeCounts[bonus.routeLength] ?? 0)

    case 'mostTrainsLeft':
      return Math.max(
        0,
        limits.trainCarsPerPlayer - playerTrainCarsUsed(player),
      )

    case 'mostEntered':
      return Math.min(
        player.bonusCounts[bonus.id] ?? 0,
        bonusCountLimit(bonus) ?? Infinity,
      )

    default:
      return 0
  }
}

function resolveComparedBonus(
  bonus: SimpleBonus,
  players: PlayerSetup[],
  entry: ScoreEntry,
  overridePlayerIds?: string[],
): PlayerBonusInputs[] {
  const entries = players.map((player) => ({
    playerId: player.id,
    playerEntry: entry.players[player.id] ?? createPlayerEntry(),
  }))

  // Before a player's routes are entered they appear to have every train
  // left, so hold the award until everyone has some on the board.
  const notReady =
    bonus.entryMode === 'mostTrainsLeft' &&
    entries.some(({ playerEntry }) => playerTrainCarsUsed(playerEntry) === 0)

  return resolveMostBonus(
    bonus,
    entries.map(({ playerId, playerEntry }) => ({
      playerId,
      value: notReady ? 0 : comparedValue(bonus, playerEntry, entry.limits),
    })),
    overridePlayerIds,
  )
}

// Who would receive a "most X wins" bonus automatically, ignoring any
// manual override. Used as the starting point when the user switches
// to overriding it.
export function autoMostWinners(
  bonus: SimpleBonus,
  players: PlayerSetup[],
  entry: ScoreEntry,
): string[] {
  return resolveComparedBonus(bonus, players, entry)
    .filter((result) =>
      result.bonusInputs.some(
        (input) => 'count' in input && input.count > 0,
      ),
    )
    .map((result) => result.playerId)
}

function resolveSimpleBonus(
  bonus: SimpleBonus,
  players: PlayerSetup[],
  entry: ScoreEntry,
  entryFor: (playerId: string) => PlayerEntry,
): PlayerBonusInputs[] {
  const playerIds = players.map((player) => player.id)

  switch (bonus.entryMode) {
    case 'manualAward':
      return resolveManualBonus(
        bonus,
        playerIds,
        entry.manualAwards[bonus.id] ?? [],
      )

    case 'mostCompletedTickets':
    case 'mostRoutesOfLength':
    case 'mostTrainsLeft':
    case 'mostEntered':
      return resolveComparedBonus(
        bonus,
        players,
        entry,
        entry.awardOverrides[bonus.id],
      )

    case 'perPlayerCount': {
      const limit = bonusCountLimit(bonus) ?? Infinity

      return playerIds.map((playerId) => ({
        playerId,
        bonusInputs: [
          {
            bonus,
            count: Math.min(
              entryFor(playerId).bonusCounts[bonus.id] ?? 0,
              limit,
            ),
          },
        ],
      }))
    }
  }
}

// The single bridge between entered values and the scoring engine.
export function scoreGame(
  config: GameConfig,
  players: PlayerSetup[],
  entry: ScoreEntry,
): CompleteGameScoreResult {
  const entryFor = (playerId: string) =>
    entry.players[playerId] ?? createPlayerEntry()

  const bonusGroups: PlayerBonusInputs[][] = config.bonuses.map(
    (bonus) => {
      switch (bonus.scoringType) {
        case 'simple':
          return resolveSimpleBonus(bonus, players, entry, entryFor)

        case 'playerRanked':
          return resolvePlayerRankedBonus(
            bonus,
            players.map((player) => {
              const ranked =
                entryFor(player.id).rankedValues[bonus.id] ??
                EMPTY_RANKED_VALUE

              return {
                playerId: player.id,
                value: ranked.value,
                participated: ranked.participated,
              }
            }),
          )

        case 'multipleRegions':
          return players.map((player) => ({
            playerId: player.id,
            bonusInputs: [
              {
                bonus,
                completedRegionGroups:
                  entryFor(player.id).regionGroups[bonus.id] ?? [],
              },
            ],
          }))
      }
    },
  )

  const scoringPlayers: Player[] = players.map((player) => {
    const playerEntry = entryFor(player.id)

    return {
      id: player.id,
      name: player.name,
      color: player.color,
      routeCounts: scoringRouteCounts(entry, player.id, playerEntry),
      destinationTickets: playerEntry.tickets,
    }
  })

  const meepleConfig = config.gameVersion.meepleConfig

  return calculateCompleteGameScore(
    {
      players: scoringPlayers,
      bonusInputsByPlayer: mergePlayerBonusInputs(bonusGroups),
      meepleConfig,
      meepleCounts: meepleConfig
        ? players.map((player) => ({
            playerId: player.id,
            counts: entryFor(player.id).meepleCounts,
          }))
        : undefined,
      tiebreakers: config.gameVersion.tiebreakers,
    },
    config.routeScoringTable,
  )
}