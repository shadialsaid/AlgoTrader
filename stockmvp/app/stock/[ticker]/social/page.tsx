'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { ExternalLink } from 'lucide-react'
import { fetcher, stockApi } from '@/lib/api'
import { timeAgo } from '@/lib/formatters'
import { SENTIMENT_COLORS } from '@/lib/constants'
import Badge from '@/components/ui/Badge'
import Skeleton from '@/components/ui/Skeleton'
import ErrorState from '@/components/ui/ErrorState'
import type { NewsArticle } from '@/types/stock'

const PAGE_SIZE = 20
const FILTERS = ['All', 'News', 'Reddit'] as const
type Filter = (typeof FILTERS)[number]

function ArticleCard({ article }: { article: NewsArticle }) {
  return (
    <a
      href={article.url}
      target="_blank"
      rel="noreferrer"
      className="block rounded-lg border border-neutral-200 bg-surface p-4 shadow-sm transition hover:border-brand"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-semibold text-neutral-900">{article.headline}</h3>
        <ExternalLink size={14} className="mt-0.5 shrink-0 text-neutral-600" />
      </div>
      {article.summary && (
        <p className="mt-1 line-clamp-2 text-sm text-neutral-600">{article.summary}</p>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-neutral-600">
        <span className="font-medium text-brand">{article.source}</span>
        <span>·</span>
        <span>{timeAgo(article.datetime)}</span>
        <span
          className={`rounded-full px-2 py-0.5 font-medium capitalize ${
            SENTIMENT_COLORS[article.sentiment] ?? SENTIMENT_COLORS.neutral
          }`}
        >
          {article.sentiment}
        </span>
        {article.type === 'reddit' && <Badge color="amber">Reddit</Badge>}
      </div>
    </a>
  )
}

export default function SocialPage({ params }: { params: { ticker: string } }) {
  const ticker = params.ticker.toUpperCase()
  const { data, error, mutate } = useSWR<NewsArticle[]>(stockApi(ticker, 'news'), fetcher, {
    refreshInterval: 1_800_000, // 30 min
  })

  const [filter, setFilter] = useState<Filter>('All')
  const [visible, setVisible] = useState(PAGE_SIZE)

  const filtered = useMemo(() => {
    const list = Array.isArray(data) ? data : []
    const byType =
      filter === 'News'
        ? list.filter((a) => a.type === 'news')
        : filter === 'Reddit'
          ? list.filter((a) => a.type === 'reddit')
          : list
    return [...byType].sort((a, b) => b.datetime - a.datetime)
  }, [data, filter])

  if (error) {
    return <ErrorState message={`Could not load ${ticker} feed.`} onRetry={() => mutate()} />
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h2 className="text-2xl font-bold text-brand">Social Feed</h2>
      <div className="flex gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => {
              setFilter(f)
              setVisible(PAGE_SIZE)
            }}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              filter === f
                ? 'bg-brand text-white'
                : 'border border-neutral-200 bg-surface text-neutral-600 hover:text-brand'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {!data ? (
        <Skeleton count={4} className="!h-24" />
      ) : (
        <>
          <div className="space-y-3">
            {filtered.slice(0, visible).map((a, i) => (
              <ArticleCard key={`${a.url}-${i}`} article={a} />
            ))}
            {filtered.length === 0 && (
              <div className="rounded-lg border border-neutral-200 bg-surface p-8 text-center text-sm text-neutral-600">
                No {filter.toLowerCase()} items for {ticker}.
              </div>
            )}
          </div>
          {visible < filtered.length && (
            <button
              onClick={() => setVisible((v) => v + PAGE_SIZE)}
              className="mx-auto block rounded-md border border-neutral-200 bg-surface px-4 py-2 text-sm font-medium text-brand hover:border-brand"
            >
              Load more
            </button>
          )}
        </>
      )}
    </div>
  )
}
