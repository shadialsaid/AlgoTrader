'use client'

import useSWR from 'swr'
import { fetcher, stockApi } from '@/lib/api'
import { formatPct } from '@/lib/formatters'
import GaugeChart from '@/components/charts/GaugeChart'
import MetricCard from '@/components/cards/MetricCard'
import TrendChart from '@/components/charts/TrendChart'
import Skeleton from '@/components/ui/Skeleton'
import ErrorState from '@/components/ui/ErrorState'
import type { RatiosResponse } from '@/types/stock'

// Sector benchmark fallbacks for gauge context (PRD: benchmark prop).
const SECTOR_BENCHMARKS = { roe: 0.2, roa: 0.08, roic: 0.1 }

export default function ProfitabilityPage({ params }: { params: { ticker: string } }) {
  const ticker = params.ticker.toUpperCase()
  const { data, error, mutate } = useSWR<RatiosResponse>(stockApi(ticker, 'ratios'), fetcher)

  if (error) {
    return (
      <ErrorState message={`Could not load ${ticker} profitability.`} onRetry={() => mutate()} />
    )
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

  const pct = (v: number | null) => (v == null ? '—' : formatPct(v))

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-brand">Profitability</h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <GaugeChart
          label="ROE"
          value={(data.roe ?? 0) * 100}
          max={Math.max(50, (data.roe ?? 0) * 100 * 1.2)}
          display={pct(data.roe)}
          color="#5BC97E"
          sublabel={`Sector avg ~${formatPct(SECTOR_BENCHMARKS.roe)}`}
        />
        <GaugeChart
          label="ROA"
          value={(data.roa ?? 0) * 100}
          max={Math.max(30, (data.roa ?? 0) * 100 * 1.2)}
          display={pct(data.roa)}
          color="#5B9BD5"
          sublabel={`Sector avg ~${formatPct(SECTOR_BENCHMARKS.roa)}`}
        />
        <GaugeChart
          label="ROIC"
          value={(data.roic ?? 0) * 100}
          max={Math.max(60, (data.roic ?? 0) * 100 * 1.2)}
          display={pct(data.roic)}
          color="#FFA94D"
          sublabel={`Benchmark ${formatPct(SECTOR_BENCHMARKS.roic)}`}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard label="Gross Margin" value={data.grossMargin} format="pct" trend="neutral" />
        <MetricCard
          label="Operating Margin"
          value={data.operatingMargin}
          format="pct"
          trend="neutral"
        />
        <MetricCard label="Net Margin" value={data.netMargin} format="pct" trend="neutral" />
      </div>

      <TrendChart
        title="Margin Trends"
        annualLabels={data.history.years}
        quarterlyLabels={data.quarterlyHistory.years}
        series={[
          {
            name: 'Gross Margin',
            annual: data.history.grossMarginHistory,
            quarterly: data.quarterlyHistory.grossMarginHistory,
          },
          {
            name: 'Operating Margin',
            annual: data.history.operatingMarginHistory,
            quarterly: data.quarterlyHistory.operatingMarginHistory,
          },
          {
            name: 'Net Margin',
            annual: data.history.netMarginHistory,
            quarterly: data.quarterlyHistory.netMarginHistory,
          },
        ]}
        yFormat="pct"
      />
    </div>
  )
}
