'use client'

import { format as fmt, type NumFormat } from '@/lib/formatters'
import { METRIC_DESCRIPTIONS } from '@/lib/constants'
import Tooltip from '@/components/ui/Tooltip'

export interface MetricCardProps {
  label: string
  value: number | null | undefined
  format?: NumFormat
  trend?: 'up' | 'down' | 'neutral'
  benchmark?: number
  description?: string
  skeleton?: boolean
}

export default function MetricCard({
  label,
  value,
  format = 'number',
  trend,
  benchmark,
  description,
  skeleton,
}: MetricCardProps) {
  if (skeleton) {
    return <div className="h-24 animate-pulse rounded-lg bg-neutral-200" />
  }

  const tip = description ?? METRIC_DESCRIPTIONS[label]
  const derivedTrend =
    trend ?? (value !== null && value !== undefined && format === 'pct'
      ? value > 0
        ? 'up'
        : value < 0
          ? 'down'
          : 'neutral'
      : undefined)

  return (
    <div className="rounded-lg border border-neutral-200 bg-surface p-4 shadow-sm">
      <div className="flex items-center gap-1.5">
        <span className="text-xs uppercase tracking-wide text-neutral-600">{label}</span>
        {tip && <Tooltip text={tip} />}
      </div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <span
          className={`text-2xl font-bold ${
            derivedTrend === 'up'
              ? 'text-accent'
              : derivedTrend === 'down'
                ? 'text-danger'
                : 'text-neutral-900'
          }`}
        >
          {derivedTrend === 'up' && '▲ '}
          {derivedTrend === 'down' && '▼ '}
          {fmt(value, format)}
        </span>
      </div>
      {benchmark !== undefined && (
        <div className="mt-1 text-xs text-neutral-600">
          Industry avg: {fmt(benchmark, format)}
        </div>
      )}
    </div>
  )
}
