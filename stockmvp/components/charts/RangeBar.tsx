'use client'

import { formatCurrency } from '@/lib/formatters'

interface RangeBarProps {
  title: string
  low: number
  high: number
  current: number
  lowLabel?: string
  highLabel?: string
  markers?: { label: string; value: number; color?: string }[]
}

// Horizontal range bar: LOW ──●────────── HIGH
// Used for the 52-week range and analyst price targets.
export default function RangeBar({
  title,
  low,
  high,
  current,
  lowLabel = 'Low',
  highLabel = 'High',
  markers = [],
}: RangeBarProps) {
  const span = high - low || 1
  const pos = Math.max(0, Math.min(100, ((current - low) / span) * 100))

  return (
    <div className="rounded-lg border border-neutral-200 bg-surface p-4 shadow-sm">
      <div className="mb-4 text-xs uppercase tracking-wide text-neutral-600">{title}</div>
      <div className="relative mx-2 mt-6 h-2 rounded-full bg-gradient-to-r from-danger/60 via-warning/60 to-accent/70">
        <div
          className="absolute -top-1.5 h-5 w-5 -translate-x-1/2 rounded-full border-2 border-neutral-200 bg-brand shadow"
          style={{ left: `${pos}%` }}
          title={formatCurrency(current)}
        />
        <div
          className="absolute -top-7 -translate-x-1/2 text-xs font-bold text-brand"
          style={{ left: `${pos}%` }}
        >
          {formatCurrency(current)}
        </div>
        {markers.map((m) => {
          const mp = Math.max(0, Math.min(100, ((m.value - low) / span) * 100))
          return (
            <div key={m.label}>
              <div
                className="absolute top-[-4px] h-4 w-0.5 -translate-x-1/2"
                style={{ left: `${mp}%`, backgroundColor: m.color ?? '#8FA3BC' }}
              />
              <div
                className="absolute top-4 -translate-x-1/2 whitespace-nowrap text-[10px] text-neutral-600"
                style={{ left: `${mp}%` }}
              >
                {m.label} {formatCurrency(m.value)}
              </div>
            </div>
          )
        })}
      </div>
      <div className="mt-7 flex justify-between text-xs text-neutral-600">
        <span>
          {lowLabel}: <strong className="text-neutral-900">{formatCurrency(low)}</strong>
        </span>
        <span>
          {highLabel}: <strong className="text-neutral-900">{formatCurrency(high)}</strong>
        </span>
      </div>
    </div>
  )
}
