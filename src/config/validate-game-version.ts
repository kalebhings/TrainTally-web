import type { GameVersion } from "../domain/game-version";

import { TIEBREAKERS } from "../domain/game-version";

function isStringArray(value: unknown): value is string[] {
    return (
        Array.isArray(value) &&
        value.every((item) => typeof item === 'string')
    )
}

export function isGameVersion(value: unknown): value is GameVersion {
    if (typeof value !== 'object' || value === null) {
        return false
    }

    const candidate = value as Record<string, unknown>
    const features = candidate.features as Record<string, unknown> | undefined

    if (typeof features !== 'object' || features === null) {
        return false
    }

    // Feature flags must agree with the config they enable.
    const meeplesAreConsistent =
        features.hasMeeples === (candidate.meepleConfig != null)

    const stationsAreConsistent =
        features.hasStations ===
        (typeof candidate.stationsPerPlayer === 'number')

    const routesCanScoreForOthersIsValid =
        typeof features.routesCanScoreForOthers === 'boolean'

    const maxTicketPointsIsValid =
        candidate.maxTicketPoints === undefined ||
        (Number.isInteger(candidate.maxTicketPoints) &&
            (candidate.maxTicketPoints as number) > 0)

    const bonusSelectionCountIsValid =
        candidate.bonusSelectionCount === undefined ||
        (Number.isInteger(candidate.bonusSelectionCount) &&
            (candidate.bonusSelectionCount as number) > 0 &&
            isStringArray(candidate.bonuses) &&
            (candidate.bonusSelectionCount as number) <=
                candidate.bonuses.length)

    const tiebreakersAreValid =
        candidate.tiebreakers === undefined ||
        (isStringArray(candidate.tiebreakers) &&
            candidate.tiebreakers.every((tiebreaker) =>
                TIEBREAKERS.some((known) => known === tiebreaker),
            ))

    return (
        typeof candidate.id === 'string' &&
        typeof candidate.displayName === 'string' &&
        typeof candidate.minPlayers === 'number' &&
        typeof candidate.maxPlayers === 'number' &&
        typeof candidate.trainCarsPerPlayer === 'number' &&
        typeof candidate.routeScoring === 'string' &&
        isStringArray(candidate.playerColors) &&
        isStringArray(candidate.bonuses) &&
        maxTicketPointsIsValid &&
        bonusSelectionCountIsValid &&
        tiebreakersAreValid &&
        routesCanScoreForOthersIsValid &&
        meeplesAreConsistent &&
        stationsAreConsistent
    )
}