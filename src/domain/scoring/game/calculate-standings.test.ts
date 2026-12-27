import { describe, expect, it } from 'vitest'

import type { ScoredPlayer } from './game'
import { calculateStandings, decidingTiebreakers } from './calculate-standings'

describe('calculateStandings', () => {
  const createScoredPlayer = (
    id: string,
    name: string,
    total: number,
  ): ScoredPlayer => ({
    player: {
      id,
      name,
      color: 'blue',
      routeCounts: {},
      destinationTickets: [],
    },
    score: {
      routeScore: total,
      destinationTicketScore: 0,
      bonusScore: 0,
      meepleScore: 0,
      total,
    },
    bonuses: [],
  })

  it('sorts players by total score from highest to lowest', () => {
    const players = [
      createScoredPlayer('player-1', 'Alice', 50),
      createScoredPlayer('player-2', 'Bob', 80),
      createScoredPlayer('player-3', 'Charlie', 30),
    ]

    const result = calculateStandings(players)

    expect(result.map((player) => player.player.name)).toEqual([
      'Bob',
      'Alice',
      'Charlie',
    ])

    expect(result.map((player) => player.rank)).toEqual([
      1,
      2,
      3,
    ])
  })

  it('sorts tied players alphabetically by name', () => {
    const players = [
      createScoredPlayer('player-1', 'Charlie', 90),
      createScoredPlayer('player-2', 'Bob', 90),
      createScoredPlayer('player-3', 'Alice', 100),
    ]

    const result = calculateStandings(players)

    expect(result.map((player) => player.player.name)).toEqual([
      'Alice',
      'Bob',
      'Charlie',
    ])
  })

  it('handles multiple players tied for the same rank', () => {
    const players = [
      createScoredPlayer('player-1', 'Alice', 100),
      createScoredPlayer('player-2', 'David', 90),
      createScoredPlayer('player-3', 'Bob', 90),
      createScoredPlayer('player-4', 'Charlie', 90),
      createScoredPlayer('player-5', 'Eve', 80),
    ]

    const result = calculateStandings(players)

    expect(result.map((player) => player.player.name)).toEqual([
      'Alice',
      'Bob',
      'Charlie',
      'David',
      'Eve',
    ])

    expect(result.map((player) => player.rank)).toEqual([
      1,
      2,
      2,
      2,
      5,
    ])
  })

  describe('tiebreakers', () => {
    const tiebreakers = ['completedTickets', 'bonusesWon'] as const

    function tiedPlayer(
      name: string,
      completed: number,
      bonusesWon: number,
      total = 50,
    ): ScoredPlayer {
      const scored = createScoredPlayer(name, name, total)

      return {
        ...scored,
        player: {
          ...scored.player,
          destinationTickets: [
            ...Array.from({ length: completed }, () => ({
              points: 5,
              completed: true,
            })),
            { points: 5, completed: false },
          ],
        },
        bonuses: [
          ...Array.from({ length: bonusesWon }, (_, index) => ({
            bonusId: `won-${index}`,
            score: 7,
          })),
          { bonusId: 'lost', score: 0 },
        ],
      }
    }

    function rank(players: ScoredPlayer[], rules = [...tiebreakers]) {
      const standings = calculateStandings(players, rules)

      return {
        ranks: standings.map(({ player, rank }) => [player.name, rank]),
        deciding: decidingTiebreakers(standings, rules),
      }
    }

    it('uses completed tickets before bonuses won', () => {
      expect(rank([tiedPlayer('Ann', 1, 4), tiedPlayer('Bob', 2, 0)])).toEqual({
        ranks: [['Bob', 1], ['Ann', 2]],
        deciding: ['completedTickets'],
      })
    })

    it('uses bonuses won when tickets are also tied', () => {
      expect(rank([tiedPlayer('Ann', 2, 1), tiedPlayer('Bob', 2, 2)])).toEqual({
        ranks: [['Bob', 1], ['Ann', 2]],
        deciding: ['bonusesWon'],
      })
    })

    it('shares the rank when every tiebreaker is tied', () => {
      expect(rank([tiedPlayer('Bob', 2, 1), tiedPlayer('Ann', 2, 1)])).toEqual({
        ranks: [['Ann', 1], ['Bob', 1]],
        deciding: [],
      })
    })

    it('never outranks a higher score', () => {
      expect(
        rank([tiedPlayer('Ann', 9, 4), tiedPlayer('Bob', 0, 0, 51)]),
      ).toEqual({ ranks: [['Bob', 1], ['Ann', 2]], deciding: [] })
    })

    it('is ignored by versions without tiebreakers', () => {
      expect(
        rank([tiedPlayer('Ann', 1, 0), tiedPlayer('Bob', 2, 2)], []),
      ).toEqual({ ranks: [['Ann', 1], ['Bob', 1]], deciding: [] })
    })
  })

  it('returns an empty array when there are no players', () => {
    expect(calculateStandings([])).toEqual([])
  })
})