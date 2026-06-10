'use client'

import { useEffect, useRef, useState } from 'react'
import useSWR from 'swr'
import { Star } from 'lucide-react'
import { fetcher, stockApi } from '@/lib/api'
import { formatCurrency, formatLarge } from '@/lib/formatters'
import { useStockStore } from '@/store/stockStore'
import Badge from '@/components/ui/Badge'
import type { CompanyProfile, PriceQuote } from '@/types/stock'

interface StickyHeaderProps {
  ticker: string
}

export default function StickyHeader({ ticker }: StickyHeaderProps) {
  const { data: profile } = useSWR<CompanyProfile>(stockApi(ticker, 'profile'), fetcher)
  const { data: quote } = useSWR<PriceQuote>(stockApi(ticker, 'price'), fetcher, {
    refreshInterval: 60_000, // poll every 60s
  })

  const { watchlist, addToWatchlist, removeFromWatchlist } = useStockStore()
  const followed = watchlist.includes(ticker)

  // Flash green/red for 1.5s when the polled price changes.
  const prevPrice = useRef<number | null>(null)
  const [flash, setFlash] = useState<'up' | 'down' | null>(null)
  useEffect(() => {
    if (quote?.price == null) return
    if (prevPrice.current !== null && quote.price !== prevPrice.current) {
      setFlash(quote.price > prevPrice.current ? 'up' : 'down')
      const t = setTimeout(() => setFlash(null), 1500)
      return () => clearTimeout(t)
    }
    prevPrice.current = quote.price
  }, [quote?.price])
  useEffect(() => {
    if (quote?.price != null) prevPrice.current = quote.price
  }, [quote?.price])

  const up = (quote?.change ?? 0) >= 0

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-200 bg-surface/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 md:px-8">
        {/* CompanyBadge */}
        <div className="flex min-w-0 items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={profile?.logo || `https://static.finnhub.io/logo/${ticker.toLowerCase()}.png`}
            alt=""
            width={36}
            height={36}
            className="h-9 w-9 rounded-md bg-neutral-100 object-contain"
            onError={(e) => ((e.target as HTMLImageElement).style.visibility = 'hidden')}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-base font-bold text-neutral-900">
                {profile?.name ?? ticker}
              </h1>
              <Badge color="brand">{ticker}</Badge>
              {profile?.exchange && <Badge color="gray">{profile.exchange}</Badge>}
              {(profile?.mock || quote?.mock) && <Badge color="amber">Mock data</Badge>}
            </div>
            {profile?.sector && (
              <div className="text-xs text-neutral-600">{profile.sector}</div>
            )}
          </div>
        </div>

        {/* PriceBadge */}
        <div
          className={`flex items-baseline gap-2 rounded-md px-2 py-1 ${
            flash === 'up' ? 'animate-flash-green' : flash === 'down' ? 'animate-flash-red' : ''
          }`}
        >
          <span className="text-xl font-bold text-neutral-900">
            {quote ? formatCurrency(quote.price) : '—'}
          </span>
          {quote && (
            <span className={`text-sm font-semibold ${up ? 'text-accent' : 'text-danger'}`}>
              {up ? '▲' : '▼'} {formatCurrency(Math.abs(quote.change))} (
              {Math.abs(quote.changePct).toFixed(2)}%)
            </span>
          )}
        </div>

        {/* MarketCapBadge */}
        {quote?.marketCap != null && (
          <div className="hidden text-sm text-neutral-600 sm:block">
            Mkt Cap{' '}
            <span className="font-semibold text-neutral-900">
              {formatLarge(quote.marketCap, '$')}
            </span>
          </div>
        )}

        <button
          onClick={() => (followed ? removeFromWatchlist(ticker) : addToWatchlist(ticker))}
          className={`ml-auto inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
            followed
              ? 'border-accent bg-accent-light text-accent'
              : 'border-neutral-200 text-neutral-600 hover:border-accent hover:text-accent'
          }`}
        >
          <Star size={15} fill={followed ? 'currentColor' : 'none'} />
          {followed ? 'Following' : 'Follow'}
        </button>
      </div>
    </header>
  )
}
