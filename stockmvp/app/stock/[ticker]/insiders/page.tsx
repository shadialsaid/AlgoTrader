'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { fetcher, stockApi } from '@/lib/api'
import { formatCurrency, formatDate, formatLarge } from '@/lib/formatters'
import DonutChart from '@/components/charts/DonutChart'
import StatRow from '@/components/cards/StatRow'
import DataTable from '@/components/tables/DataTable'
import Badge from '@/components/ui/Badge'
import Skeleton from '@/components/ui/Skeleton'
import ErrorState from '@/components/ui/ErrorState'
import type { OwnershipResponse } from '@/types/stock'

const SUB_TABS = [
  'Overview',
  'Top Holders',
  'Insider Trading',
  'Institutional',
  'Congressional',
] as const
type SubTab = (typeof SUB_TABS)[number]

function Overview({ data }: { data: OwnershipResponse }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-lg border border-neutral-200 bg-surface p-4 shadow-sm">
        <div className="mb-2 text-xs uppercase tracking-wide text-neutral-600">
          Ownership Breakdown
        </div>
        <DonutChart
          data={[
            { name: 'Institutional', value: data.institutionalPct },
            { name: 'Insider', value: data.insiderPct },
            { name: 'Retail', value: data.retailPct },
          ]}
          colors={['#5B9BD5', '#5BC97E', '#94A3B8']}
        />
      </div>
      <div className="rounded-lg border border-neutral-200 bg-surface p-4 shadow-sm">
        <StatRow
          label="Institutional Investors"
          value={data.institutionalPct}
          isPct
          subtext="Mutual funds, hedge funds, pension funds"
        />
        <StatRow
          label="Insider Investors"
          value={data.insiderPct}
          isPct
          subtext="Company executives, directors, employees"
        />
        <StatRow label="Shares Outstanding" value={data.sharesOutstanding} format="large" />
        <StatRow label="Float Shares" value={data.floatShares} format="large" />
        <StatRow label="Market Cap" value={data.marketCap} format="currency-large" />
        <StatRow label="Total Institutional Holders" value={data.institutionsCount} format="number" />
      </div>
    </div>
  )
}

function HoldersTable({ data }: { data: OwnershipResponse }) {
  return (
    <DataTable
      keyFn={(r) => r.name}
      rows={data.topHolders}
      columns={[
        { header: 'Holder', render: (r) => <span className="font-medium">{r.name}</span> },
        { header: 'Shares', align: 'right', render: (r) => formatLarge(r.shares) },
        { header: '% Held', align: 'right', render: (r) => `${r.pctHeld.toFixed(2)}%` },
        { header: 'Value', align: 'right', render: (r) => formatLarge(r.value, '$') },
        { header: 'Reported', align: 'right', render: (r) => formatDate(r.dateReported) },
      ]}
    />
  )
}

function InsiderTrades({ data }: { data: OwnershipResponse }) {
  return (
    <DataTable
      keyFn={(r, i) => `${r.name}-${i}`}
      rows={data.insiderTransactions}
      columns={[
        { header: 'Insider', render: (r) => <span className="font-medium">{r.name}</span> },
        { header: 'Title', render: (r) => r.title },
        { header: 'Date', render: (r) => formatDate(r.date) },
        {
          header: 'Type',
          render: (r) => <Badge color={r.type === 'Buy' ? 'green' : 'red'}>{r.type}</Badge>,
        },
        { header: 'Shares', align: 'right', render: (r) => r.shares.toLocaleString() },
        { header: 'Value', align: 'right', render: (r) => formatLarge(r.value, '$') },
      ]}
    />
  )
}

function Congressional({ data }: { data: OwnershipResponse }) {
  return (
    <DataTable
      keyFn={(r, i) => `${r.representative}-${i}`}
      rows={data.congressionalTrades}
      columns={[
        {
          header: 'Representative',
          render: (r) => <span className="font-medium">{r.representative}</span>,
        },
        { header: 'Chamber', render: (r) => r.chamber },
        { header: 'Date', render: (r) => formatDate(r.date) },
        {
          header: 'Type',
          render: (r) => (
            <Badge color={r.type === 'Purchase' ? 'green' : 'red'}>{r.type}</Badge>
          ),
        },
        { header: 'Amount', align: 'right', render: (r) => r.amountRange },
      ]}
    />
  )
}

export default function InsidersPage({ params }: { params: { ticker: string } }) {
  const ticker = params.ticker.toUpperCase()
  const { data, error, mutate } = useSWR<OwnershipResponse>(
    stockApi(ticker, 'ownership'),
    fetcher
  )
  const [tab, setTab] = useState<SubTab>('Overview')

  if (error) {
    return <ErrorState message={`Could not load ${ticker} ownership.`} onRetry={() => mutate()} />
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-brand">Insiders & Ownership</h2>
      <div className="flex flex-wrap gap-2">
        {SUB_TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              tab === t
                ? 'bg-brand text-white'
                : 'border border-neutral-200 bg-surface text-neutral-600 hover:text-brand'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {!data ? (
        <Skeleton variant="table" />
      ) : tab === 'Overview' ? (
        <Overview data={data} />
      ) : tab === 'Insider Trading' ? (
        <InsiderTrades data={data} />
      ) : tab === 'Congressional' ? (
        <Congressional data={data} />
      ) : (
        // Top Holders & Institutional both show the institutional holders table;
        // Institutional adds the holder count headline.
        <div className="space-y-3">
          {tab === 'Institutional' && (
            <p className="text-sm text-neutral-600">
              {data.institutionsCount?.toLocaleString() ?? '—'} institutions hold{' '}
              {data.institutionalPct.toFixed(2)}% of shares outstanding.
            </p>
          )}
          <HoldersTable data={data} />
        </div>
      )}
    </div>
  )
}
