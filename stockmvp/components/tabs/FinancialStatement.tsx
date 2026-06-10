'use client'

import { useState } from 'react'
import { formatLarge } from '@/lib/formatters'
import type { StatementTable } from '@/types/stock'

interface FinancialStatementProps {
  title: string
  annual: StatementTable
  quarterly: StatementTable
}

const TOGGLES = ['Annual', 'Quarterly'] as const

export default function FinancialStatement({ title, annual, quarterly }: FinancialStatementProps) {
  const [mode, setMode] = useState<(typeof TOGGLES)[number]>('Annual')
  const table = mode === 'Annual' ? annual : quarterly

  const fmtCell = (label: string, v: number | null) => {
    if (v === null || v === undefined) return '—'
    // Per-share rows shouldn't be abbreviated to "0.00".
    if (/eps/i.test(label)) return `$${v.toFixed(2)}`
    return formatLarge(v, '$')
  }

  return (
    <section className="rounded-lg border border-neutral-200 bg-surface shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 px-4 py-3">
        <h3 className="text-lg font-semibold text-brand">{title}</h3>
        <div className="flex rounded-lg border border-neutral-200 p-0.5">
          {TOGGLES.map((t) => (
            <button
              key={t}
              onClick={() => setMode(t)}
              className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                mode === t ? 'bg-brand text-white' : 'text-neutral-600 hover:text-brand'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-neutral-200 bg-neutral-50">
              <th className="sticky left-0 bg-neutral-50 px-4 py-2 text-left text-xs font-semibold uppercase tracking-wide text-neutral-600">
                Line Item
              </th>
              {table.columns.map((c) => (
                <th
                  key={c}
                  className="px-4 py-2 text-right text-xs font-semibold uppercase tracking-wide text-neutral-600"
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => (
              <tr key={row.label} className="border-b border-neutral-100 last:border-0 hover:bg-neutral-50">
                <td className="sticky left-0 bg-surface px-4 py-2 font-medium text-neutral-900">
                  {row.label}
                </td>
                {table.columns.map((c) => {
                  const v = row.values[c] ?? null
                  return (
                    <td
                      key={c}
                      className={`px-4 py-2 text-right tabular-nums ${
                        v !== null && v < 0 ? 'text-danger' : 'text-neutral-900'
                      }`}
                    >
                      {fmtCell(row.label, v)}
                    </td>
                  )
                })}
              </tr>
            ))}
            {table.rows.length === 0 && (
              <tr>
                <td className="px-4 py-8 text-center text-neutral-600" colSpan={table.columns.length + 1}>
                  No data available
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}
