'use client'

import type { LucideIcon } from 'lucide-react'
import { format as fmt, type NumFormat } from '@/lib/formatters'
import { METRIC_DESCRIPTIONS } from '@/lib/constants'
import Tooltip from '@/components/ui/Tooltip'

export interface MVPCardRow {
  label: string
  value: number | null | undefined
  format: NumFormat
}

interface MVPCardProps {
  title: string
  icon: LucideIcon
  rows: MVPCardRow[]
  skeleton?: boolean
}

export default function MVPCard({ title, icon: Icon, rows, skeleton }: MVPCardProps) {
  if (skeleton) return <div className="h-36 animate-pulse rounded-lg bg-neutral-200" />

  return (
    <div className="rounded-lg border border-neutral-200 bg-surface p-4 shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <span className="rounded-md bg-brand-light p-1.5 text-brand">
          <Icon size={16} />
        </span>
        <h3 className="text-sm font-semibold text-brand">{title}</h3>
      </div>
      <dl className="space-y-2">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between">
            <dt className="flex items-center gap-1 text-xs uppercase tracking-wide text-neutral-600">
              {row.label}
              {METRIC_DESCRIPTIONS[row.label] && (
                <Tooltip text={METRIC_DESCRIPTIONS[row.label]} />
              )}
            </dt>
            <dd className="text-sm font-bold text-neutral-900">{fmt(row.value, row.format)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
