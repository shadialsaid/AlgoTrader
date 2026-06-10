import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { DCFParams } from '@/types/stock'

interface StockStore {
  watchlist: string[]
  addToWatchlist: (ticker: string) => void
  removeFromWatchlist: (ticker: string) => void

  compareTickers: string[]
  addCompare: (ticker: string) => void
  removeCompare: (ticker: string) => void

  dcfParams: Record<string, Partial<DCFParams>>
  setDcfParams: (ticker: string, params: Partial<DCFParams>) => void
}

export const useStockStore = create<StockStore>()(
  persist(
    (set) => ({
      watchlist: [],
      addToWatchlist: (ticker) =>
        set((s) => ({
          watchlist: s.watchlist.includes(ticker) ? s.watchlist : [...s.watchlist, ticker],
        })),
      removeFromWatchlist: (ticker) =>
        set((s) => ({ watchlist: s.watchlist.filter((t) => t !== ticker) })),

      compareTickers: [],
      addCompare: (ticker) =>
        set((s) => ({
          compareTickers:
            s.compareTickers.includes(ticker) || s.compareTickers.length >= 3
              ? s.compareTickers
              : [...s.compareTickers, ticker],
        })),
      removeCompare: (ticker) =>
        set((s) => ({ compareTickers: s.compareTickers.filter((t) => t !== ticker) })),

      dcfParams: {},
      setDcfParams: (ticker, params) =>
        set((s) => ({
          dcfParams: { ...s.dcfParams, [ticker]: { ...s.dcfParams[ticker], ...params } },
        })),
    }),
    {
      name: 'stockmvp-store',
      partialize: (s) => ({ watchlist: s.watchlist, dcfParams: s.dcfParams }),
    }
  )
)
