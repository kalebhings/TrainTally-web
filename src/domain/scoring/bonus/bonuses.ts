export interface PlayerRankedScoringData {
  rankedPoints: Record<string, number[]>
}

export interface MultipleRegionsScoringData {
    regionPoints: Record<string, number>
}

export interface BonusConfig {
    bonuses: Record<string, Bonus>
}

// How a simple bonus is entered during scoring:
// - manualAward: players pick the winner(s), e.g. Longest Route
// - mostCompletedTickets: awarded automatically from tickets, with manual override
// - mostRoutesOfLength: awarded automatically from routes of `routeLength`, with manual override
// - mostTrainsLeft: awarded automatically from unused train cars, with manual override
// - mostEntered: each player enters a count and the highest wins
// - perPlayerCount: each player enters a count, e.g. unused stations
export type SimpleBonusEntryMode =
  | 'manualAward'
  | 'mostCompletedTickets'
  | 'mostRoutesOfLength'
  | 'mostTrainsLeft'
  | 'mostEntered'
  | 'perPlayerCount'

// TODO: Refactor shared bonus fields. See GitHub issue #1
interface BonusBase {
  id: string
  displayName: string
  description: string
}

export interface SimpleBonus extends BonusBase {
  scoringType: 'simple'
  entryMode: SimpleBonusEntryMode
  points: number
  isPerItem: boolean
  maxCount: number | null
  // mostCompletedTickets: only count tickets worth this much or less.
  maxTicketPoints?: number
  // mostRoutesOfLength: the route length to count.
  routeLength?: number
}

export interface PlayerRankedBonus extends BonusBase {
  scoringType: "playerRanked"
  participationPenalty: number | null
  scoringData: PlayerRankedScoringData
}

export interface MultipleRegionsBonus extends BonusBase {
  scoringType: 'multipleRegions'
  scoringData: MultipleRegionsScoringData
}

export type Bonus =
  | SimpleBonus
  | PlayerRankedBonus
  | MultipleRegionsBonus