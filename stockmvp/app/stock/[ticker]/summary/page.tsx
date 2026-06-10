'use client'

import { useState } from 'react'
import useSWR from 'swr'
import {
  Banknote,
  Scale,
  TrendingUp,
  HandCoins,
  BadgeCheck,
  HeartPulse,
} from 'lucide-react'
import { fetcher, stockApi } from '@/lib/api'
import { formatDate } from '@/lib/formatters'
import MVPCard from '@/components/cards/MVPCard'
import Badge from '@/components/ui/Badge'
import Skeleton from '@/components/ui/Skeleton'
import ErrorState from '@/components/ui/ErrorState'
import type { CompanyProfile, RatiosResponse, ScoresResponse } from '@/types/stock'

export default function SummaryPage({ params }: { params: { ticker: string } }) {
  const ticker = params.ticker.toUpperCase()
  const {
    data: profile,
    error: profileError,
    mutate,
  } = useSWR<CompanyProfile>(stockApi(ticker, 'profile'), fetcher)
  const { data: ratios } = useSWR<RatiosResponse>(stockApi(ticker, 'ratios'), fetcher)
  const { data: scores } = useSWR<ScoresResponse>(stockApi(ticker, 'scores'), fetcher)

  const [expanded, setExpanded] = useState(false)

  if (profileError) {
    return <ErrorState message={`Could not load ${ticker} profile.`} onRetry={() => mutate()} />
  }

  const loading = !profile || !ratios

  return (
    <div className="space-y-8">
      {/* CompanyHero */}
      {!profile ? (
        <Skeleton variant="text" count={4} />
      ) : (
        <section className="rounded-lg border border-neutral-200 bg-surface p-5 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-bold text-brand">{profile.name}</h2>
            <Badge color="brand">{profile.ticker}</Badge>
            <Badge color="gray">{profile.exchange}</Badge>
            {profile.sector && <Badge color="green">{profile.sector}</Badge>}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-neutral-600">
            <span>
              CEO: <strong className="text-neutral-900">{profile.ceo || '—'}</strong>
            </span>
            <span>
              Employees:{' '}
              <strong className="text-neutral-900">
                {profile.employees?.toLocaleString() ?? '—'}
              </strong>
            </span>
            <span>
              IPO: <strong className="text-neutral-900">{formatDate(profile.ipoDate)}</strong>
            </span>
            {profile.website && (
              <a
                href={profile.website}
                target="_blank"
                rel="noreferrer"
                className="text-brand underline-offset-2 hover:underline"
              >
                {profile.website.replace(/^https?:\/\//, '')}
              </a>
            )}
          </div>
          <p className="mt-3 max-w-4xl text-sm text-neutral-700">
            {expanded || profile.description.length <= 300
              ? profile.description
              : `${profile.description.slice(0, 300)}…`}
            {profile.description.length > 300 && (
              <button
                onClick={() => setExpanded((v) => !v)}
                className="ml-1 font-medium text-brand hover:underline"
              >
                {expanded ? 'Read less' : 'Read more'}
              </button>
            )}
          </p>
        </section>
      )}

      {/* MVPCardGrid — 6 cards */}
      <section>
        <h2 className="mb-3 text-lg font-semibold text-brand">MVP Scorecard</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {loading ? (
            Array.from({ length: 6 }).map((_, i) => (
              <MVPCard key={i} title="" icon={Banknote} rows={[]} skeleton />
            ))
          ) : (
            <>
              <MVPCard
                title="Cash Generation"
                icon={Banknote}
                rows={[
                  { label: 'Operating CF', value: ratios.ocf, format: 'currency-large' },
                  { label: 'Free CF', value: ratios.fcf, format: 'currency-large' },
                ]}
              />
              <MVPCard
                title="Valuation"
                icon={Scale}
                rows={[
                  { label: 'P/E Ratio', value: profile.trailingPE, format: 'number' },
                  { label: 'P/B Ratio', value: profile.priceToBook, format: 'number' },
                  { label: 'EV/EBITDA', value: profile.evToEbitda, format: 'number' },
                ]}
              />
              <MVPCard
                title="Growth"
                icon={TrendingUp}
                rows={[
                  { label: 'Revenue YoY', value: profile.revenueYoY, format: 'pct' },
                  { label: 'EPS YoY', value: profile.epsYoY, format: 'pct' },
                ]}
              />
              <MVPCard
                title="Dividend"
                icon={HandCoins}
                rows={[
                  { label: 'Dividend Yield', value: profile.dividendYield, format: 'pct' },
                  { label: 'Payout Ratio', value: profile.payoutRatio, format: 'pct' },
                ]}
              />
              <MVPCard
                title="Earnings Quality"
                icon={BadgeCheck}
                rows={[
                  { label: 'EPS', value: profile.trailingEps, format: 'currency' },
                  { label: 'Accrual Ratio', value: ratios.accrualRatio, format: 'number' },
                ]}
              />
              <MVPCard
                title="Financial Health"
                icon={HeartPulse}
                rows={[
                  { label: 'Debt/Equity', value: profile.debtToEquity, format: 'number' },
                  { label: 'Altman Z', value: scores?.altmanZ.score ?? null, format: 'number' },
                ]}
              />
            </>
          )}
        </div>
      </section>
    </div>
  )
}
