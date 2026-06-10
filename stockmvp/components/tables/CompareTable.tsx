'use client'

import { X } from 'lucide-react'
import { COMPARE_METRICS } from '@/lib/constants'
import { format as fmt } from '@/lib/formatters'
import type { CompanyProfile } from '@/types/stock'

interface CompareTableProps {
  profiles: (CompanyProfile | undefined)[]
  tickers: string[]
  baseTicker: string
  onRemove: (ticker: string) => void
}

export default function CompareTable({ profiles, tickers, baseTicker, onRemove }: CompareTableProps) {
  // Index of the "best" value per metric → green highlight.
  const bestIndex = (key: string, highlight?: 'low' | 'high'): number => {
    if (!highlight) return -1
    let best = -1
    let bestVal: number | null = null
    profiles.forEach((p, i) => {
      const v = p?.[key as keyof CompanyProfile]
      if (typeof v !== 'number' || Number.isNaN(v)) return
      if (
        bestVal === null ||
        (highlight === 'high' ? v > bestVal : v < bestVal)
      ) {
        bestVal = v
        best = i
      }
    })
    return best
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-surface shadow-sm">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-neutral-200 bg-neutral-50">
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-neutral-600">
              Metric
            </th>
            {tickers.map((t) => (
              <th key={t} className="px-4 py-3 text-right">
                <div className="flex items-center justify-end gap-1.5">
                  <span className="font-bold text-brand">{t}</span>
                  {t !== baseTicker && (
                    <button
                      onClick={() => onRemove(t)}
                      aria-label={`Remove ${t}`}
                      className="rounded p-0.5 text-neutral-600 hover:bg-danger-light hover:text-danger"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {COMPARE_METRICS.map((m) => {
            const best = bestIndex(m.key, m.highlight)
            return (
              <tr key={m.key} className="border-b border-neutral-100 last:border-0">
                <td className="px-4 py-2.5 font-medium text-neutral-900">{m.label}</td>
                {tickers.map((t, i) => {
                  const p = profiles[i]
                  const v = p?.[m.key as keyof CompanyProfile]
                  const val = typeof v === 'number' ? v : null
                  return (
                    <td
                      key={t}
                      className={`px-4 py-2.5 text-right tabular-nums ${
                        i === best
                          ? 'bg-accent-light font-bold text-accent'
                          : 'text-neutral-900'
                      }`}
                    >
                      {p ? fmt(val, m.format) : <span className="text-neutral-600">…</span>}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
