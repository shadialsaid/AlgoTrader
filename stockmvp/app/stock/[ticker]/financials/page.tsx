'use client'

import useSWR from 'swr'
import { Check, X } from 'lucide-react'
import { fetcher, stockApi } from '@/lib/api'
import GaugeChart from '@/components/charts/GaugeChart'
import TrendChart from '@/components/charts/TrendChart'
import FinancialStatement from '@/components/tabs/FinancialStatement'
import Skeleton from '@/components/ui/Skeleton'
import ErrorState from '@/components/ui/ErrorState'
import Tooltip from '@/components/ui/Tooltip'
import type { FinancialsResponse, RatiosResponse, ScoresResponse } from '@/types/stock'

const SIGNAL_LABELS: Record<string, string> = {
  roa_positive: 'Positive return on assets',
  ocf_positive: 'Positive operating cash flow',
  roa_increasing: 'ROA increasing year over year',
  accruals_low: 'Cash flow exceeds net income',
  leverage_down: 'Leverage decreasing',
  liquidity_up: 'Current ratio improving',
  no_dilution: 'No share dilution',
  gross_margin_up: 'Gross margin improving',
  asset_turnover_up: 'Asset turnover improving',
}

function PiotroskiCard({ data }: { data: ScoresResponse['piotroski'] }) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-surface p-4 shadow-sm">
      <div className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-neutral-600">
        Piotroski F-Score
        <Tooltip text="Nine-point fundamental strength checklist across profitability, leverage, and efficiency. 7+ is strong." />
      </div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="text-3xl font-bold text-neutral-900">{data.score ?? '—'}</span>
        <span className="text-neutral-600">/ 9</span>
        {data.interpretation && (
          <span
            className={`ml-auto rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              data.interpretation === 'Strong'
                ? 'bg-accent-light text-accent'
                : data.interpretation === 'Neutral'
                  ? 'bg-warning-light text-warning'
                  : 'bg-danger-light text-danger'
            }`}
          >
            {data.interpretation}
          </span>
        )}
      </div>
      <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
        {Object.entries(data.signals).map(([key, ok]) => (
          <li key={key} className="flex items-center gap-1.5 text-xs text-neutral-700">
            {ok ? (
              <Check size={13} className="shrink-0 text-accent" />
            ) : (
              <X size={13} className="shrink-0 text-danger" />
            )}
            {SIGNAL_LABELS[key] ?? key}
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function FinancialsPage({ params }: { params: { ticker: string } }) {
  const ticker = params.ticker.toUpperCase()
  const { data, error, mutate } = useSWR<FinancialsResponse>(
    stockApi(ticker, 'financials'),
    fetcher
  )
  const { data: scores } = useSWR<ScoresResponse>(stockApi(ticker, 'scores'), fetcher)
  const { data: ratios } = useSWR<RatiosResponse>(stockApi(ticker, 'ratios'), fetcher)

  if (error) {
    return <ErrorState message={`Could not load ${ticker} financials.`} onRetry={() => mutate()} />
  }
  if (!data) {
    return (
      <div className="space-y-4">
        <Skeleton variant="chart" />
        <Skeleton variant="table" />
      </div>
    )
  }

  const z = scores?.altmanZ

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-brand">Financials</h2>

      {/* ScoresRow */}
      <div className="grid gap-4 lg:grid-cols-2">
        {z ? (
          <GaugeChart
            label="Altman Z-Score"
            value={z.score}
            max={Math.max(15, (z.score ?? 0) * 1.1)}
            display={z.score == null ? '—' : z.score.toFixed(2)}
            color={z.zone === 'Safe' ? '#5BC97E' : z.zone === 'Grey Zone' ? '#FFA94D' : '#EF5350'}
            sublabel={`${z.zone ?? '—'} · Distress < 1.81 · Grey 1.81–2.99 · Safe > 2.99`}
          />
        ) : (
          <Skeleton />
        )}
        {scores ? <PiotroskiCard data={scores.piotroski} /> : <Skeleton />}
      </div>

      {ratios && (
        <TrendChart
          title="Revenue & Net Income"
          annualLabels={ratios.history.years}
          quarterlyLabels={ratios.quarterlyHistory.years}
          series={[
            {
              name: 'Revenue',
              annual: ratios.history.revenue,
              quarterly: ratios.quarterlyHistory.revenue,
            },
            {
              name: 'Net Income',
              annual: ratios.history.netIncome,
              quarterly: ratios.quarterlyHistory.netIncome,
            },
          ]}
          yFormat="currency-large"
        />
      )}

      <FinancialStatement
        title="Income Statement"
        annual={data.annual.incomeStatement}
        quarterly={data.quarterly.incomeStatement}
      />
      <FinancialStatement
        title="Balance Sheet"
        annual={data.annual.balanceSheet}
        quarterly={data.quarterly.balanceSheet}
      />
      <FinancialStatement
        title="Cash Flow"
        annual={data.annual.cashFlow}
        quarterly={data.quarterly.cashFlow}
      />
    </div>
  )
}
