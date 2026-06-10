import type { Metadata } from 'next'
import Link from 'next/link'
import { TrendingUp } from 'lucide-react'
import SearchBar from '@/components/layout/SearchBar'
import './globals.css'

export const metadata: Metadata = {
  title: 'AlgoTrader — Fundamental Stock Analysis',
  description:
    'Deep fundamental analysis for any US stock: valuation, profitability, solvency, estimates, DCF and more.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="border-b border-neutral-200 bg-brand-dark">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 md:px-8">
            <Link href="/" className="flex items-center gap-2 text-neutral-900">
              <TrendingUp size={20} className="text-accent" />
              <span className="text-lg font-bold tracking-tight">
                Algo<span className="text-accent">Trader</span>
              </span>
            </Link>
            <SearchBar />
          </div>
        </div>
        {children}
        <footer className="mt-16 border-t border-neutral-200 py-6 text-center text-xs text-neutral-600">
          AlgoTrader — for research and education only. Not investment advice.
        </footer>
      </body>
    </html>
  )
}
