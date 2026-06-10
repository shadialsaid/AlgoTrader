import Link from 'next/link'
import { BarChart2, Calculator, Shield, TrendingUp } from 'lucide-react'
import SearchBar from '@/components/layout/SearchBar'

const POPULAR = ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'META', 'TSLA', 'JPM']

const FEATURES = [
  {
    icon: TrendingUp,
    title: 'Wall St Estimates',
    text: 'Analyst consensus, price targets, and EPS/revenue estimates.',
  },
  {
    icon: BarChart2,
    title: 'Full Financials',
    text: 'Income statement, balance sheet, and cash flow — annual and quarterly.',
  },
  {
    icon: Shield,
    title: 'Health Scores',
    text: 'Altman Z-Score and Piotroski F-Score computed for every stock.',
  },
  {
    icon: Calculator,
    title: 'DCF & WACC',
    text: 'Interactive intrinsic-value calculators with sensitivity tables.',
  },
]

export default function HomePage() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-16 md:px-8">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-brand">Invest Like the Pros</h1>
        <p className="mx-auto mt-3 max-w-xl text-neutral-600">
          Type any US stock ticker and get a complete fundamental analysis dashboard —
          valuation, profitability, solvency, estimates, ownership, and intrinsic value.
        </p>
        <div className="mt-8 flex justify-center">
          <SearchBar large placeholder="Search any US ticker — try AAPL…" />
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <span className="text-xs uppercase tracking-wide text-neutral-600">Popular:</span>
          {POPULAR.map((t) => (
            <Link
              key={t}
              href={`/stock/${t}/summary`}
              className="rounded-full border border-neutral-200 bg-surface px-3 py-1 text-sm font-semibold text-brand hover:border-brand hover:bg-brand-light"
            >
              {t}
            </Link>
          ))}
        </div>
      </div>

      <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((f) => (
          <div key={f.title} className="rounded-lg border border-neutral-200 bg-surface p-5 shadow-sm">
            <f.icon className="text-accent" size={22} />
            <h2 className="mt-3 text-sm font-semibold text-brand">{f.title}</h2>
            <p className="mt-1 text-sm text-neutral-600">{f.text}</p>
          </div>
        ))}
      </div>
    </main>
  )
}
