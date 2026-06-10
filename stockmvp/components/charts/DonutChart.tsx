'use client'

import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'

interface DonutChartProps {
  data: { name: string; value: number }[]
  colors: string[]
  centerLabel?: string
  valueSuffix?: string
}

export default function DonutChart({
  data,
  colors,
  centerLabel,
  valueSuffix = '%',
}: DonutChartProps) {
  return (
    <div className="relative h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="60%"
            outerRadius="85%"
            paddingAngle={2}
            strokeWidth={0}
          >
            {data.map((entry, i) => (
              <Cell key={entry.name} fill={colors[i % colors.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: '#16202F',
              border: '1px solid #2A3950',
              borderRadius: 8,
              color: '#E8EFF7',
            }}
            itemStyle={{ color: '#E8EFF7' }}
            formatter={(v) => `${typeof v === 'number' ? v.toFixed(2) : v}${valueSuffix}`}
          />
          <Legend wrapperStyle={{ fontSize: 12, color: '#8FA3BC' }} />
        </PieChart>
      </ResponsiveContainer>
      {centerLabel && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-6">
          <span className="text-sm font-semibold text-neutral-600">{centerLabel}</span>
        </div>
      )}
    </div>
  )
}
