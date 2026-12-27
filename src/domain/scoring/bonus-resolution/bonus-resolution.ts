import type { BonusScoreInput } from "../bonus/calculate-bonus-score";

export interface PlayerBonusInputs {
    playerId: string
    bonusInputs: BonusScoreInput[]
}

export interface PlayerComparedValue {
  playerId: string
  value: number
}

export interface PlayerRankedValue {
  playerId: string
  value: number
  participated: boolean
}