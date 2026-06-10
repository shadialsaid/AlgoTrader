'use client'

import useSWR from 'swr'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { fetcher, stockApi } from '@/lib/api'
import { formatCurrency, formatLarge } from '@/lib/formatters'
import DonutChart from '@/components/charts/DonutChart'
import RangeBar from '@/components/charts/RangeBar'
import DataTable from '@/components/tables/DataTable'
import Skeleton from '@/components/ui/Skeleton'
import ErrorState from '@/components/ui/ErrorState'
import type { EstimateRow, EstimatesResponse, PriceQuote } from '@/types/stock'

function EstimatesTable({
  title,
  rows,
  isCurrency,
}: {
  title: string
  rows: EstimateRow[]
  isCurrency: boolean
}) {
  const f = (v: number | null) =>
    v === null ? '—' : isCurrency ? formatCurrency(v) : formatLarge(v, '$')
  return (
    <section>
      <h3 className="mb-2 text-lg font-semibold text-brand">{title}</h3>
      <DataTable
        keyFn={(r) => r.period}
        rows={rows}
        columns={[
          { header: 'Period', render: (r) => <span className="font-medium">{r.period}</span> },
          { header: 'Low', align: 'right', render: (r) => f(r.low) },
          { header: 'Mean', align: 'right', render: (r) => <strong>{f(r.mean)}</strong> },
          { header: 'High', align: 'right', render: (r) => f(r.high) },
          {
            header: 'Actual',
            align: 'right',
            render: (r) =>
              r.actual === null ? (
                <span className="text-neutral-600">—</span>
              ) : (
                <span
                  className={
                    r.mean !== null && r.actual >= r.mean ? 'text-accent' : 'text-danger'
                  }
                >
                  {f(r.actual)}
                </span>
              ),
          },
        ]}
      />
    </section>
  )
}

export default function EstimatesPage({ params }: { params: { ticker: string } }) {
  const ticker = params.ticker.toUpperCase()
  const { data, error, mutate } = useSWR<EstimatesResponse>(
    stockApi(ticker, 'estimates'),
    fetcher,
    { refreshInterval: 14_400_000 } // 4h
  )
  const { data: quote } = useSWR<PriceQuote>(stockApi(ticker, 'price'), fetcher)

  if (error) {
    return <ErrorState message={`Could not load ${ticker} estimates.`} onRetry={() => mutate()} />
  }
  if (!data) {
    return (
      <div className="space-y-4">
        <Skeleton variant="chart" />
        <Skeleton variant="table" />
      </div>
    )
  }

  const { consensus, priceTarget, revisions } = data
  const totalAnalysts =
    consensus.strongBuy + consensus.buy + consensus.hold + consensus.sell + consensus.strongSell
  const bullish = consensus.strongBuy + consensus.buy
  const verdict =
    bullish / Math.max(totalAnalysts, 1) > 0.6
      ? 'Buy'
      : bullish / Math.max(totalAnalysts, 1) > 0.4
        ? 'Hold'
        : 'Sell'

  return (
    <div className="space-y-8">
      <h2 className="text-2xl font-bold text-brand">Wall St Estimates</h2>

      {/* ConsensusBlock */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-neutral-200 bg-surface p-4 shadow-sm">
          <div className="text-xs uppercase tracking-wide text-neutral-600">
            Analyst Ratings ({totalAnalysts})
          </div>
          <DonutChart
            data={[
              { name: 'Strong Buy', value: consensus.strongBuy },
              { name: 'Buy', value: consensus.buy },
              { name: 'Hold', value: consensus.hold },
              { name: 'Sell', value: consensus.sell },
              { name: 'Strong Sell', value: consensus.strongSell },
            ]}
            colors={['#5BC97E', '#A5D6A7', '#64748B', '#FFA94D', '#EF5350']}
            centerLabel={verdict}
            valueSuffix=" analysts"
          />
        </div>
        {priceTarget.low != null && priceTarget.high != null && quote && (
          <RangeBar
            title="Analyst Price Targets vs Current Price"
            low={priceTarget.low}
            high={priceTarget.high}
            current={quote.price}
            lowLabel="Lowest target"
            highLabel="Highest target"
            markers={
              priceTarget.mean != null
                ? [{ label: 'Mean', value: priceTarget.mean, color: '#5B9BD5' }]
                : []
            }
          />
        )}
      </div>

      <EstimatesTable title="EPS Estimates" rows={data.epsEstimates} isCurrency />
      <EstimatesTable title="Revenue Estimates" rows={data.revenueEstimates} isCurrency={false} />

      {/* RevisionTrend */}
      <div className="rounded-lg border border-neutral-200 bg-surface p-4 shadow-sm">
        <div className="text-xs uppercase tracking-wide text-neutral-600">
          Estimate Revisions — {revisions.period}
        </div>
        <div className="mt-2 flex gap-8">
          <span className="inline-flex items-center gap-1.5 text-lg font-bold text-accent">
            <ArrowUpRight size={18} /> {revisions.upgrades} upgrades
          </span>
          <span className="inline-flex items-center gap-1.5 text-lg font-bold text-danger">
            <ArrowDownRight size={18} /> {revisions.downgrades} downgrades
          </span>
        </div>
      </div>
    </div>
  )
}
