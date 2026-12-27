import type { Bonus } from '../domain/scoring/bonus/bonuses'

import { toggleId } from '../domain/score-entry/score-entry'
import { Section } from './Section'

interface BonusPickerProps {
  bonuses: Bonus[]
  selectedIds: string[]
  // Exactly this many must be chosen.
  count: number
  onChange: (selectedIds: string[]) => void
}

export function BonusPicker({
  bonuses,
  selectedIds,
  count,
  onChange,
}: BonusPickerProps) {
  const isFull = selectedIds.length >= count

  return (
    <Section
      title="Bonus Cards"
      aside={
        <span
          className={`text-sm font-semibold tabular-nums ${
            isFull ? 'text-green-600' : 'text-gray-500'
          }`}
          aria-live="polite"
        >
          {selectedIds.length} of {count}
        </span>
      }
    >
      <p className="mb-3 text-sm text-gray-500">
        Choose the {count} cards in play this game.
      </p>

      <div className="grid gap-2">
        {bonuses.map((bonus) => {
          const selected = selectedIds.includes(bonus.id)

          return (
            <button
              key={bonus.id}
              type="button"
              role="checkbox"
              aria-checked={selected}
              className={`rounded-xl border p-3 text-left disabled:opacity-40 ${
                selected
                  ? 'border-blue-600 bg-blue-50'
                  : 'border-gray-300 bg-white'
              }`}
              disabled={!selected && isFull}
              onClick={() => onChange(toggleId(selectedIds, bonus.id))}
            >
              <span className="flex items-baseline justify-between gap-4">
                <span className="font-medium">
                  {selected && '✓ '}
                  {bonus.displayName}
                </span>
                {bonus.scoringType === 'simple' && (
                  <span className="shrink-0 text-sm font-semibold tabular-nums">
                    {bonus.points} pts
                  </span>
                )}
              </span>
              <span className="block text-sm text-gray-500">
                {bonus.description}
              </span>
            </button>
          )
        })}
      </div>
    </Section>
  )
}
