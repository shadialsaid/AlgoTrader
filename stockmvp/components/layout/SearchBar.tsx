'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search } from 'lucide-react'
import type { SearchResult } from '@/types/stock'

interface SearchBarProps {
  large?: boolean
  placeholder?: string
}

export default function SearchBar({
  large = false,
  placeholder = 'Search ticker or company (e.g. AAPL)…',
}: SearchBarProps) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState(0)
  const boxRef = useRef<HTMLDivElement>(null)

  // Debounced search
  useEffect(() => {
    if (!query.trim()) {
      setResults([])
      return
    }
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/stock/search?q=${encodeURIComponent(query)}`)
        if (res.ok) {
          const data = await res.json()
          setResults(Array.isArray(data) ? data : [])
          setOpen(true)
          setHighlight(0)
        }
      } catch {
        setResults([])
      }
    }, 250)
    return () => clearTimeout(t)
  }, [query])

  // Close on outside click
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  const go = (ticker: string) => {
    setOpen(false)
    setQuery('')
    router.push(`/stock/${ticker.toUpperCase()}/summary`)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlight((h) => Math.min(h + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlight((h) => Math.max(h - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (results[highlight]) go(results[highlight].ticker)
      else if (/^[A-Za-z.\-]{1,6}$/.test(query.trim())) go(query.trim())
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div ref={boxRef} className={`relative ${large ? 'w-full max-w-xl' : 'w-64 max-w-full'}`}>
      <div className="relative">
        <Search
          size={large ? 18 : 15}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-600"
        />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => results.length && setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          aria-label="Search stocks"
          className={`w-full rounded-lg border border-neutral-200 bg-surface text-neutral-900 placeholder-neutral-600/70 outline-none transition focus:border-brand focus:ring-2 focus:ring-brand-light ${
            large ? 'py-3 pl-10 pr-4 text-base' : 'py-1.5 pl-9 pr-3 text-sm'
          }`}
        />
      </div>
      {open && results.length > 0 && (
        <ul className="absolute z-50 mt-1 w-full overflow-hidden rounded-lg border border-neutral-200 bg-surface shadow-lg">
          {results.map((r, i) => (
            <li key={r.ticker}>
              <button
                onMouseEnter={() => setHighlight(i)}
                onClick={() => go(r.ticker)}
                className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm ${
                  i === highlight ? 'bg-brand-light' : ''
                }`}
              >
                <span>
                  <span className="font-bold text-brand">{r.ticker}</span>
                  <span className="ml-2 text-neutral-600">{r.name}</span>
                </span>
                <span className="text-xs text-neutral-600">{r.exchange}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
