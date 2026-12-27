import { describe, expect, it } from 'vitest'

import type { PlayerSetup } from '../game-setup'
import type { ScoreEntry, ScoreEntryAction } from './score-entry'

import { loadRealGameConfig } from '../../config/real-game-data'
import { selectBonuses } from '../game-setup'
import { createScoreEntry, scoreEntryReducer } from './score-entry'
import { playerTrainCarsUsed, scoreLimits, trainCarsUsed } from './limits'
import {
  autoMostWinners,
  entryIssues,
  routesReceived,
  scoreGame,
} from './score-game'

const players: PlayerSetup[] = [
  { id: 'p1', name: 'Ann', color: 'red' },
  { id: 'p2', name: 'Bob', color: 'blue' },
  { id: 'p3', name: 'Cat', color: 'green' },
]

// Limits are wide open here so these tests only exercise scoring.
function entryWith(...actions: ScoreEntryAction[]): ScoreEntry {
  const empty = {
    ...createScoreEntry({ config: loadRealGameConfig('usa_base'), players }),
    limits: { trainCarsPerPlayer: Infinity, maxTicketPoints: Infinity },
  }

  return actions.reduce(scoreEntryReducer, empty)
}

function totals(versionId: string, entry: ScoreEntry) {
  const result = scoreGame(loadRealGameConfig(versionId), players, entry)

  return Object.fromEntries(
    result.scoredPlayers.map((scored) => [scored.player.id, scored.score]),
  )
}

function completedTicket(playerId: string, id: string): ScoreEntryAction {
  return {
    type: 'addTicket',
    playerId,
    ticket: { id, points: 5, completed: true },
  }
}

describe('scoreGame', () => {
  it('scores an empty game as zero for everyone', () => {
    const scores = totals('usa_1910', entryWith())

    expect(Object.values(scores).map((score) => score.total)).toEqual([0, 0, 0])
  })

  it('scores routes from the version table', () => {
    const scores = totals(
      'usa_base',
      entryWith(
        { type: 'changeRouteCount', playerId: 'p1', length: 6, delta: 1 },
        { type: 'changeRouteCount', playerId: 'p1', length: 3, delta: 2 },
      ),
    )

    expect(scores.p1.routeScore).toBe(15 + 4 * 2)
  })

  it('applies the Japan bullet train penalty to non-participants', () => {
    const scores = totals(
      'japan',
      entryWith(
        { type: 'setRankedValue', playerId: 'p1', bonusId: 'bullet_train', value: 6 },
        { type: 'setRankedValue', playerId: 'p2', bonusId: 'bullet_train', value: 3 },
      ),
    )

    expect(scores.p1.bonusScore).toBe(15)
    expect(scores.p2.bonusScore).toBe(5)
    expect(scores.p3.bonusScore).toBe(-20)
  })

  it('awards Globetrotter to everyone tied for most completed tickets', () => {
    const scores = totals(
      'france',
      entryWith(
        completedTicket('p1', 'a'),
        completedTicket('p2', 'b'),
      ),
    )

    expect(scores.p1.bonusScore).toBe(15)
    expect(scores.p2.bonusScore).toBe(15)
    expect(scores.p3.bonusScore).toBe(0)
  })

  it('uses the Globetrotter override instead of the automatic result', () => {
    const entry = entryWith(completedTicket('p1', 'a'), {
      type: 'setAwardOverride',
      bonusId: 'globetrotter',
      playerIds: ['p3'],
    })

    const scores = totals('old_west', entry)

    expect(scores.p1.bonusScore).toBe(0)
    expect(scores.p3.bonusScore).toBe(15)

    const config = loadRealGameConfig('old_west')
    const globetrotter = config.bonuses[0]

    if (globetrotter.scoringType !== 'simple') {
      throw new Error('Expected a simple bonus')
    }

    expect(
      autoMostWinners(globetrotter, players, entry),
    ).toEqual(['p1'])
  })

  it('awards Longest Route to every manually selected player', () => {
    const scores = totals(
      'usa_base',
      entryWith(
        { type: 'toggleManualAward', bonusId: 'longest_route', playerId: 'p1' },
        { type: 'toggleManualAward', bonusId: 'longest_route', playerId: 'p3' },
      ),
    )

    expect(scores.p1.bonusScore).toBe(10)
    expect(scores.p2.bonusScore).toBe(0)
    expect(scores.p3.bonusScore).toBe(10)
  })

  it('caps Europe unused stations at the bonus limit', () => {
    const scores = totals(
      'europe_base',
      entryWith({
        type: 'setBonusCount',
        playerId: 'p1',
        bonusId: 'unused_stations',
        count: 5,
      }),
    )

    expect(scores.p1.bonusScore).toBe(12)
  })

  it('scores Germany meeples by majority per color', () => {
    const scores = totals(
      'germany',
      entryWith(
        { type: 'changeMeepleCount', playerId: 'p1', color: 'red', delta: 3 },
        { type: 'changeMeepleCount', playerId: 'p2', color: 'red', delta: 1 },
      ),
    )

    expect(scores.p1.meepleScore).toBe(20)
    expect(scores.p2.meepleScore).toBe(10)
    expect(scores.p3.meepleScore).toBe(0)
  })

  it('scores Italy connected regions from the region table', () => {
    const scores = totals(
      'italy',
      entryWith(
        { type: 'addRegionGroup', playerId: 'p1', bonusId: 'connected_regions', size: 5 },
        { type: 'addRegionGroup', playerId: 'p1', bonusId: 'connected_regions', size: 8 },
      ),
    )

    expect(scores.p1.bonusScore).toBe(1 + 7)
    expect(scores.p1.meepleScore).toBe(0)
  })

  it('subtracts incomplete tickets and ranks players', () => {
    const result = scoreGame(
      loadRealGameConfig('usa_base'),
      players,
      entryWith(
        completedTicket('p2', 'a'),
        {
          type: 'addTicket',
          playerId: 'p3',
          ticket: { id: 'b', points: 9, completed: false },
        },
      ),
    )

    expect(
      result.standings.map((ranked) => [ranked.player.id, ranked.rank]),
    ).toEqual([
      ['p2', 1],
      ['p1', 2],
      ['p3', 3],
    ])
  })
})

describe('entryIssues', () => {
  it('reports players over the train car limit', () => {
    const entry = entryWith({
      type: 'changeRouteCount',
      playerId: 'p2',
      length: 6,
      delta: 8,
    })

    const limited = {
      ...entry,
      limits: scoreLimits(loadRealGameConfig('usa_base').gameVersion),
    }

    expect(entryIssues(players, limited)).toEqual([
      { playerId: 'p2', message: 'Bob uses 48 of 45 train cars.' },
    ])
    expect(entryIssues(players, entryWith())).toEqual([])
  })
})

describe('routes scored for other players', () => {
  const routeForOther = (
    playerId: string,
    scorerId: string,
    length: number,
    delta = 1,
  ): ScoreEntryAction => ({
    type: 'changeRouteForOtherCount',
    playerId,
    scorerId,
    length,
    delta,
  })

  it('gives the points to the scorer, not the builder', () => {
    const entry = entryWith(
      { type: 'changeRouteCount', playerId: 'p1', length: 3, delta: 1 },
      { type: 'changeRouteCount', playerId: 'p2', length: 4, delta: 1 },
      routeForOther('p1', 'p2', 4),
      routeForOther('p3', 'p2', 2),
    )
    const scores = totals('old_west', entry)

    expect(scores.p1.routeScore).toBe(4)
    expect(scores.p2.routeScore).toBe(7 + 7 + 2)
    expect(scores.p3.routeScore).toBe(0)
    expect(routesReceived(entry, 'p2')).toEqual([
      { builderId: 'p1', routeCounts: { 4: 1 } },
      { builderId: 'p3', routeCounts: { 2: 1 } },
    ])
    expect(routesReceived(entry, 'p1')).toEqual([])
  })

  it("uses the builder's train cars", () => {
    const entry = entryWith(
      { type: 'changeRouteCount', playerId: 'p1', length: 6, delta: 6 },
      routeForOther('p1', 'p2', 5),
    )

    expect(playerTrainCarsUsed(entry.players.p1)).toBe(41)
    expect(playerTrainCarsUsed(entry.players.p2)).toBe(0)
    expect(
      entryIssues(players, {
        ...entry,
        limits: scoreLimits(loadRealGameConfig('old_west').gameVersion),
      }),
    ).toEqual([{ playerId: 'p1', message: 'Ann uses 41 of 40 train cars.' }])
  })
})

describe('scoreLimits', () => {
  it('defaults the ticket cap and lets a version override it', () => {
    const { gameVersion } = loadRealGameConfig('usa_base')

    expect(scoreLimits(gameVersion).maxTicketPoints).toBe(40)
    expect(
      scoreLimits({ ...gameVersion, maxTicketPoints: 22 }).maxTicketPoints,
    ).toBe(22)
  })
})

describe('trainCarsUsed', () => {
  it('sums route length times count', () => {
    expect(trainCarsUsed({ 1: 2, 4: 3, 6: 1 })).toBe(2 + 12 + 6)
  })
})

describe('Northern Lights', () => {
  const config = loadRealGameConfig('northern_lights')

  const route = (
    playerId: string,
    length: number,
    delta = 1,
  ): ScoreEntryAction => ({ type: 'changeRouteCount', playerId, length, delta })

  const ticket = (
    playerId: string,
    points: number,
    completed = true,
  ): ScoreEntryAction => ({
    type: 'addTicket',
    playerId,
    ticket: { id: `${playerId}-${points}-${completed}`, points, completed },
  })

  const count = (
    playerId: string,
    bonusId: string,
    value: number,
  ): ScoreEntryAction => ({
    type: 'setBonusCount',
    playerId,
    bonusId,
    count: value,
  })

  function play(bonusIds: string[], ...actions: ScoreEntryAction[]) {
    const entry = actions.reduce(
      scoreEntryReducer,
      createScoreEntry({ config, players }),
    )

    return scoreGame(selectBonuses(config, bonusIds), players, entry)
  }

  function bonusScores(bonusId: string, ...actions: ScoreEntryAction[]) {
    return play([bonusId], ...actions).scoredPlayers.map(
      (scored) => scored.score.bonusScore,
    )
  }

  it('awards entered counts to everyone tied for the most', () => {
    expect(
      bonusScores(
        'ferry_master',
        count('p1', 'ferry_master', 3),
        count('p2', 'ferry_master', 3),
        count('p3', 'ferry_master', 2),
      ),
    ).toEqual([12, 12, 0])
    expect(bonusScores('ferry_master')).toEqual([0, 0, 0])
  })

  it('caps countries at the 9 on the board', () => {
    expect(
      bonusScores(
        'international_tycoon',
        count('p1', 'international_tycoon', 9),
        count('p2', 'international_tycoon', 12),
      ),
    ).toEqual([12, 12, 0])
  })

  it('counts only one-space routes for Small Step Strategist', () => {
    expect(
      bonusScores(
        'small_step_strategist',
        route('p1', 1, 2),
        route('p2', 1),
        route('p2', 5, 3),
      ),
    ).toEqual([10, 0, 0])
  })

  it('counts only completed tickets of 5 points or less for Local Network', () => {
    expect(
      bonusScores(
        'local_network',
        ticket('p1', 5),
        ticket('p2', 6),
        ticket('p2', 7),
        ticket('p3', 4, false),
      ),
    ).toEqual([10, 0, 0])
  })

  it('awards Cost Efficiency only once every player has routes', () => {
    const partial = [route('p1', 5), route('p2', 2)]

    expect(bonusScores('cost_efficiency', ...partial)).toEqual([0, 0, 0])
    expect(
      bonusScores('cost_efficiency', ...partial, route('p3', 3)),
    ).toEqual([0, 7, 0])
  })

  it('scores only the selected bonuses', () => {
    const result = play(
      ['wild_west', 'call_of_the_wild'],
      count('p1', 'ferry_master', 3),
      count('p1', 'wild_west', 1),
    )

    // Config order, not selection order.
    expect(result.scoredPlayers[0].bonuses).toEqual([
      { bonusId: 'call_of_the_wild', score: 0 },
      { bonusId: 'wild_west', score: 7 },
    ])
  })

  it('breaks a points tie with completed tickets', () => {
    const result = play([], route('p1', 5), ticket('p2', 4), ticket('p2', 6))

    expect(
      result.standings.map(({ player, rank }) => [player.id, rank]),
    ).toEqual([['p2', 1], ['p1', 2], ['p3', 3]])
  })
})
