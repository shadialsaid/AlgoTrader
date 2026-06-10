'use client'

import useSWR from 'swr'
import { fetcher, stockApi } from '@/lib/api'
import MetricCard from '@/components/cards/MetricCard'
import RangeBar from '@/components/charts/RangeBar'
import Skeleton from '@/components/ui/Skeleton'
import ErrorState from '@/components/ui/ErrorState'
import type { CompanyProfile, EstimatesResponse } from '@/types/stock'

function AnalystConsensusBar({ data }: { data: EstimatesResponse['consensus'] }) {
  const segments = [
    { label: 'Strong Buy', value: data.strongBuy, color: 'bg-accent' },
    { label: 'Buy', value: data.buy, color: 'bg-accent-mid' },
    { label: 'Hold', value: data.hold, color: 'bg-neutral-200' },
    { label: 'Sell', value: data.sell, color: 'bg-warning' },
    { label: 'Strong Sell', value: data.strongSell, color: 'bg-danger' },
  ]
  const total = segments.reduce((s, x) => s + x.value, 0) || 1
  return (
    <div className="rounded-lg border border-neutral-200 bg-surface p-4 shadow-sm">
      <div className="mb-3 text-xs uppercase tracking-wide text-neutral-600">
        Analyst Consensus ({total} analysts)
      </div>
      <div className="flex h-3 overflow-hidden rounded-full">
        {segments.map((s) => (
          <div
            key={s.label}
            className={s.color}
            style={{ width: `${(s.value / total) * 100}%` }}
            title={`${s.label}: ${s.value}`}
          />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-600">
        {segments.map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1">
            <span className={`h-2 w-2 rounded-full ${s.color}`} />
            {s.label} <strong className="text-neutral-900">{s.value}</strong>
          </span>
        ))}
      </div>
    </div>
  )
}

export default function SnapshotPage({ params }: { params: { ticker: string } }) {
  const ticker = params.ticker.toUpperCase()
  const {
    data: profile,
    error,
    mutate,
  } = useSWR<CompanyProfile>(stockApi(ticker, 'profile'), fetcher)
  const { data: estimates } = useSWR<EstimatesResponse>(stockApi(ticker, 'estimates'), fetcher)

  if (error) {
    return <ErrorState message={`Could not load ${ticker} snapshot.`} onRetry={() => mutate()} />
  }
  if (!profile) {
    return (
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Skeleton count={8} />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-brand">Snapshot</h2>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard label="P/E Ratio" value={profile.trailingPE} />
        <MetricCard label="P/B Ratio" value={profile.priceToBook} />
        <MetricCard label="EV/EBITDA" value={profile.evToEbitda} />
        <MetricCard label="Beta" value={profile.beta} />
        <MetricCard label="Dividend Yield" value={profile.dividendYield} format="pct" trend="neutral" />
        <MetricCard label="Payout Ratio" value={profile.payoutRatio} format="pct" trend="neutral" />
        <MetricCard label="Gross Margin" value={profile.grossMargins} format="pct" trend="neutral" />
        <MetricCard label="Net Margin" value={profile.profitMargins} format="pct" trend="neutral" />
        <MetricCard label="Current Ratio" value={profile.currentRatio} />
        <MetricCard label="Quick Ratio" value={profile.quickRatio} />
        <MetricCard label="EPS" value={profile.trailingEps} format="currency" />
        <MetricCard label="Market Cap" value={profile.marketCap} format="currency-large" />
      </div>

      {profile.fiftyTwoWeekLow != null &&
        profile.fiftyTwoWeekHigh != null &&
        profile.currentPrice != null && (
          <RangeBar
            title="52-Week Range"
            low={profile.fiftyTwoWeekLow}
            high={profile.fiftyTwoWeekHigh}
            current={profile.currentPrice}
            lowLabel="52W Low"
            highLabel="52W High"
          />
        )}

      {estimates ? (
        <AnalystConsensusBar data={estimates.consensus} />
      ) : (
        <Skeleton variant="chart" className="!h-28" />
      )}
    </div>
  )
}
