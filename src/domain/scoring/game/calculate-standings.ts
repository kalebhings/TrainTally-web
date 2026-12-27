import type { Tiebreaker } from '../../game-version'
import type { ScoredPlayer } from './game'

export interface RankedPlayer extends ScoredPlayer {
  rank: number
}

function tiebreakerValue(
  player: ScoredPlayer,
  tiebreaker: Tiebreaker,
): number {
  switch (tiebreaker) {
    case 'completedTickets':
      return player.player.destinationTickets.filter(
        (ticket) => ticket.completed,
      ).length

    case 'bonusesWon':
      return player.bonuses.filter((bonus) => bonus.score > 0).length
  }
}

// Negative when `a` ranks above `b`; zero when they share a rank.
function compareRank(
  a: ScoredPlayer,
  b: ScoredPlayer,
  tiebreakers: Tiebreaker[],
): number {
  let difference = b.score.total - a.score.total

  for (const tiebreaker of tiebreakers) {
    if (difference !== 0) {
      break
    }

    difference =
      tiebreakerValue(b, tiebreaker) - tiebreakerValue(a, tiebreaker)
  }

  return difference
}

export function calculateStandings(
  players: ScoredPlayer[],
  tiebreakers: Tiebreaker[] = [],
): RankedPlayer[] {
  const sortedPlayers = [...players].sort(
    (a, b) =>
      compareRank(a, b, tiebreakers) ||
      a.player.name.localeCompare(b.player.name),
  )

  let currentRank = 0

  return sortedPlayers.map((player, index) => {
    const previous = sortedPlayers[index - 1]

    if (!previous || compareRank(previous, player, tiebreakers) !== 0) {
      currentRank = index + 1
    }

    return {
      ...player,
      rank: currentRank,
    }
  })
}

// The tiebreakers that separated the winner(s) from players with the same
// points. Empty when points alone decided it or nothing broke the tie.
export function decidingTiebreakers(
  standings: RankedPlayer[],
  tiebreakers: Tiebreaker[] = [],
): Tiebreaker[] {
  const winner = standings[0]

  if (!winner) {
    return []
  }

  let contenders = standings.filter(
    (player) => player.score.total === winner.score.total,
  )

  return tiebreakers.filter((tiebreaker) => {
    const best = tiebreakerValue(winner, tiebreaker)
    const remaining = contenders.filter(
      (player) => tiebreakerValue(player, tiebreaker) === best,
    )
    const eliminated = remaining.length < contenders.length

    contenders = remaining

    return eliminated
  })
}
