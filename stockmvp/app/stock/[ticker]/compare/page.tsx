'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { Plus } from 'lucide-react'
import { fetcher, stockApi } from '@/lib/api'
import { useStockStore } from '@/store/stockStore'
import CompareTable from '@/components/tables/CompareTable'
import type { CompanyProfile } from '@/types/stock'

export default function ComparePage({ params }: { params: { ticker: string } }) {
  const baseTicker = params.ticker.toUpperCase()
  const { compareTickers, addCompare, removeCompare } = useStockStore()
  const [input, setInput] = useState('')
  const [warning, setWarning] = useState('')

  const others = compareTickers.filter((t) => t !== baseTicker).slice(0, 3)
  const tickers = [baseTicker, ...others] // max 4 total

  // Fixed number of hooks regardless of how many tickers are selected.
  const base = useSWR<CompanyProfile>(stockApi(baseTicker, 'profile'), fetcher)
  const c1 = useSWR<CompanyProfile>(others[0] ? stockApi(others[0], 'profile') : null, fetcher)
  const c2 = useSWR<CompanyProfile>(others[1] ? stockApi(others[1], 'profile') : null, fetcher)
  const c3 = useSWR<CompanyProfile>(others[2] ? stockApi(others[2], 'profile') : null, fetcher)
  const profiles = [base.data, c1.data, c2.data, c3.data].slice(0, tickers.length)

  const add = () => {
    const t = input.trim().toUpperCase()
    setWarning('')
    if (!t) return
    if (!/^[A-Z.\-]{1,6}$/.test(t)) {
      setWarning(`"${t}" doesn't look like a valid ticker.`)
      return
    }
    if (tickers.includes(t)) {
      setWarning(`${t} is already in the comparison.`)
      return
    }
    if (tickers.length >= 4) {
      setWarning('Maximum of 4 tickers — remove one first.')
      return
    }
    addCompare(t)
    setInput('')
  }

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-brand">Compare</h2>
      <div className="flex max-w-md gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
          placeholder="Add ticker to compare (e.g. MSFT)"
          aria-label="Add ticker to compare"
          className="w-full rounded-lg border border-neutral-200 bg-surface px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand-light"
        />
        <button
          onClick={add}
          className="inline-flex items-center gap-1 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90"
        >
          <Plus size={15} /> Add
        </button>
      </div>
      {warning && <p className="text-sm text-warning">{warning}</p>}

      <CompareTable
        profiles={profiles}
        tickers={tickers}
        baseTicker={baseTicker}
        onRemove={removeCompare}
      />
      <p className="text-xs text-neutral-600">
        Green cells mark the best value across the compared tickers for each metric.
      </p>
    </div>
  )
}
