export interface GameVersionIndexEntry {
  id: string
  displayName: string
  minPlayers: number
  maxPlayers: number
  configFile: string
}

export interface GameVersionIndexMetaData {
  version: string
  lastUpdated: string
}

export interface GameVersionIndex {
  versions: GameVersionIndexEntry[]
  metadata: GameVersionIndexMetaData
}

export interface GameVersionFeatures {
  hasStations: boolean
  hasMeeples: boolean
  hasFerries: boolean
  hasShips: boolean
  // A route can use one player's train cars but score for another
  // (e.g. Old West routes into another player's station city).
  routesCanScoreForOthers: boolean
}

export interface MeepleConfig {
  colors: string[]
  majorityPoints: number
  secondPlacePoints: number
}

// Applied in order when players are tied on points.
export const TIEBREAKERS = ['completedTickets', 'bonusesWon'] as const

export type Tiebreaker = (typeof TIEBREAKERS)[number]

export interface GameVersion {
  id: string
  displayName: string
  minPlayers: number
  maxPlayers: number
  trainCarsPerPlayer: number
  // Highest destination ticket value. Defaults when omitted.
  maxTicketPoints?: number
  stationsPerPlayer: number | null
  playerColors: string[]
  routeScoring: string
  features: GameVersionFeatures
  bonuses: string[]
  // How many of `bonuses` are chosen for each game. All when omitted.
  bonusSelectionCount?: number
  // Players tied on points share a rank when omitted.
  tiebreakers?: Tiebreaker[]
  meepleConfig: MeepleConfig | null
}