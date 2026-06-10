'use client'

import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts'

interface GaugeChartProps {
  label: string
  value: number | null
  max: number
  display: string
  color?: string
  sublabel?: string
}

// Semicircular gauge: filled arc proportional to value/max.
export default function GaugeChart({
  label,
  value,
  max,
  display,
  color = '#5BC97E',
  sublabel,
}: GaugeChartProps) {
  const clamped = Math.max(0, Math.min(value ?? 0, max))
  const data = [
    { name: 'value', value: clamped },
    { name: 'rest', value: max - clamped },
  ]
  return (
    <div className="rounded-lg border border-neutral-200 bg-surface p-4 text-center shadow-sm">
      <div className="text-xs uppercase tracking-wide text-neutral-600">{label}</div>
      <div className="relative mx-auto h-28 w-full max-w-[180px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              startAngle={180}
              endAngle={0}
              innerRadius="70%"
              outerRadius="100%"
              strokeWidth={0}
              cy="80%"
            >
              <Cell fill={color} />
              <Cell fill="#2A3950" />
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-x-0 bottom-1 text-2xl font-bold text-neutral-900">
          {display}
        </div>
      </div>
      {sublabel && <div className="mt-1 text-xs text-neutral-600">{sublabel}</div>}
    </div>
  )
}
