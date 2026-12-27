import type { SimpleBonus } from '../bonus/bonuses'
import type {
  PlayerBonusInputs,
  PlayerComparedValue,
} from './bonus-resolution'

import { resolveManualBonus } from './resolve-manual-bonus'

// Awards every player tied for the highest value, or the override if given.
export function resolveMostBonus(
  bonus: SimpleBonus,
  players: PlayerComparedValue[],
  overridePlayerIds?: string[],
): PlayerBonusInputs[] {
  const playerIds = players.map((player) => player.playerId)

  if (overridePlayerIds !== undefined) {
    return resolveManualBonus(
      bonus,
      playerIds,
      overridePlayerIds,
    )
  }

  if (players.length === 0) {
    return []
  }

  const highestValue = Math.max(
    ...players.map((player) => player.value),
  )

  // Nobody earns a "most" bonus with zero.
  const awardedPlayerIds =
    highestValue > 0
      ? players
          .filter(
            (player) =>
              player.value === highestValue,
          )
          .map((player) => player.playerId)
      : []

  return resolveManualBonus(
    bonus,
    playerIds,
    awardedPlayerIds,
  )
}