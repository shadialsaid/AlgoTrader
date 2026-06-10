'use client'

import useSWR from 'swr'
import { fetcher, stockApi } from '@/lib/api'
import GaugeChart from '@/components/charts/GaugeChart'
import MetricCard from '@/components/cards/MetricCard'
import TimeSeriesChart from '@/components/charts/TimeSeriesChart'
import Skeleton from '@/components/ui/Skeleton'
import ErrorState from '@/components/ui/ErrorState'
import type { RatiosResponse } from '@/types/stock'

// Green < thresholds[0], Amber < thresholds[1], Red >= thresholds[1].
// reverse=true flips the logic (higher = better, e.g. interest coverage).
function riskColor(value: number | null, thresholds: [number, number], reverse = false): string {
  if (value == null) return '#9E9E9E'
  if (!reverse) {
    if (value < thresholds[0]) return '#2E7D32'
    if (value < thresholds[1]) return '#E65100'
    return '#B71C1C'
  }
  if (value > thresholds[0]) return '#2E7D32'
  if (value > thresholds[1]) return '#E65100'
  return '#B71C1C'
}

function riskLabel(value: number | null, thresholds: [number, number], reverse = false): string {
  if (value == null) return '—'
  const color = riskColor(value, thresholds, reverse)
  return color === '#2E7D32' ? 'Safe' : color === '#E65100' ? 'Caution' : 'Risky'
}

export default function SolvencyPage({ params }: { params: { ticker: string } }) {
  const ticker = params.ticker.toUpperCase()
  const { data, error, mutate } = useSWR<RatiosResponse>(stockApi(ticker, 'ratios'), fetcher)

  if (error) {
    return <ErrorState message={`Could not load ${ticker} solvency.`} onRetry={() => mutate()} />
  }
  if (!data) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Skeleton count={3} />
        </div>
        <Skeleton variant="chart" />
      </div>
    )
  }

  const de = data.debtToEquity
  const debitda = data.debtToEbitda
  const ic = data.interestCoverage

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-brand">Solvency</h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <GaugeChart
          label="Debt/Equity"
          value={de}
          max={Math.max(4, (de ?? 0) * 1.2)}
          display={de == null ? '—' : de.toFixed(2)}
          color={riskColor(de, [1, 2])}
          sublabel={riskLabel(de, [1, 2])}
        />
        <GaugeChart
          label="Debt/EBITDA"
          value={debitda}
          max={Math.max(6, (debitda ?? 0) * 1.2)}
          display={debitda == null ? '—' : debitda.toFixed(2)}
          color={riskColor(debitda, [2, 4])}
          sublabel={riskLabel(debitda, [2, 4])}
        />
        <GaugeChart
          label="Interest Cover"
          value={ic}
          max={Math.max(40, (ic ?? 0) * 1.2)}
          display={ic == null ? '—' : `${ic.toFixed(1)}×`}
          color={riskColor(ic, [3, 1.5], true)}
          sublabel={riskLabel(ic, [3, 1.5], true)}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <MetricCard label="Current Ratio" value={data.currentRatio} />
        <MetricCard label="Quick Ratio" value={data.quickRatio} />
      </div>

      <TimeSeriesChart
        title="Leverage History (5 Year)"
        xLabels={data.history.years}
        series={[{ name: 'Debt/Equity', data: data.history.debtToEquityHistory }]}
      />
    </div>
  )
}
