'use client'

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { CHART_COLORS } from '@/lib/constants'
import { formatLarge, formatPct } from '@/lib/formatters'

export interface ChartSeries {
  name: string
  data: (number | null)[]
  type?: 'line' | 'bar'
}

interface TimeSeriesChartProps {
  title: string
  xLabels: string[]
  series: ChartSeries[]
  yFormat?: 'pct' | 'currency-large' | 'number'
}

export default function TimeSeriesChart({
  title,
  xLabels,
  series,
  yFormat = 'number',
}: TimeSeriesChartProps) {
  const data = xLabels.map((x, i) => {
    const row: Record<string, string | number | null> = { x }
    for (const s of series) row[s.name] = s.data[i] ?? null
    return row
  })

  const fmtValue = (v: number) =>
    yFormat === 'pct'
      ? formatPct(v)
      : yFormat === 'currency-large'
        ? formatLarge(v, '$')
        : v.toLocaleString()

  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
      <h3 className="mb-3 text-lg font-semibold text-brand">{title}</h3>
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E0E0E0" />
            <XAxis dataKey="x" tick={{ fontSize: 12, fill: '#757575' }} />
            <YAxis
              tick={{ fontSize: 12, fill: '#757575' }}
              tickFormatter={(v: number) => fmtValue(v)}
              width={72}
            />
            <ChartTooltip
              cursor={{ stroke: '#1A3C5E', strokeDasharray: '4 4' }}
              formatter={(value) => (typeof value === 'number' ? fmtValue(value) : '—')}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            {series.map((s, i) =>
              s.type === 'bar' ? (
                <Bar
                  key={s.name}
                  dataKey={s.name}
                  fill={CHART_COLORS[i % CHART_COLORS.length]}
                  radius={[3, 3, 0, 0]}
                />
              ) : (
                <Line
                  key={s.name}
                  type="monotone"
                  dataKey={s.name}
                  stroke={CHART_COLORS[i % CHART_COLORS.length]}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  connectNulls
                />
              )
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
