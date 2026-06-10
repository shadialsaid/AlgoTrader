'use client'

import { useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { CHART_COLORS } from '@/lib/constants'
import { formatLarge, formatPct } from '@/lib/formatters'

export interface TrendSeries {
  name: string
  annual: (number | null)[]
  quarterly: (number | null)[]
}

interface TrendChartProps {
  title: string
  annualLabels: string[]
  quarterlyLabels: string[]
  series: TrendSeries[]
  yFormat?: 'pct' | 'currency-large' | 'number'
}

const MODES = ['Annual', 'Quarterly'] as const

export default function TrendChart({
  title,
  annualLabels,
  quarterlyLabels,
  series,
  yFormat = 'number',
}: TrendChartProps) {
  const [mode, setMode] = useState<(typeof MODES)[number]>('Annual')
  const labels = mode === 'Annual' ? annualLabels : quarterlyLabels

  const data = labels.map((x, i) => {
    const row: Record<string, string | number | null> = { x }
    for (const s of series) row[s.name] = (mode === 'Annual' ? s.annual : s.quarterly)[i] ?? null
    return row
  })

  const fmtValue = (v: number) =>
    yFormat === 'pct'
      ? formatPct(v)
      : yFormat === 'currency-large'
        ? formatLarge(v, '$')
        : v.toLocaleString()

  return (
    <div className="rounded-lg border border-neutral-200 bg-surface p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold text-brand">{title}</h3>
        <div className="flex rounded-lg border border-neutral-200 p-0.5">
          {MODES.map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                mode === m ? 'bg-brand text-white' : 'text-neutral-600 hover:text-brand'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#2A3950" />
            <XAxis dataKey="x" tick={{ fontSize: 12, fill: '#8FA3BC' }} />
            <YAxis
              tick={{ fontSize: 12, fill: '#8FA3BC' }}
              tickFormatter={(v: number) => fmtValue(v)}
              width={72}
            />
            <ChartTooltip
              cursor={{ fill: 'rgba(91, 155, 213, 0.08)' }}
              contentStyle={{
                backgroundColor: '#16202F',
                border: '1px solid #2A3950',
                borderRadius: 8,
                color: '#E8EFF7',
              }}
              labelStyle={{ color: '#8FA3BC' }}
              formatter={(value) => (typeof value === 'number' ? fmtValue(value) : '—')}
            />
            <Legend wrapperStyle={{ fontSize: 12, color: '#8FA3BC' }} />
            {series.map((s, i) => (
              <Bar
                key={s.name}
                dataKey={s.name}
                fill={CHART_COLORS[i % CHART_COLORS.length]}
                radius={[3, 3, 0, 0]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
