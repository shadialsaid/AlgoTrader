'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  BarChart2,
  Calculator,
  Camera,
  DollarSign,
  GitCompare,
  LayoutGrid,
  MessageSquare,
  Shield,
  TrendingUp,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { TABS } from '@/lib/constants'

const ICONS: Record<string, LucideIcon> = {
  LayoutGrid,
  Camera,
  MessageSquare,
  GitCompare,
  TrendingUp,
  DollarSign,
  Shield,
  BarChart2,
  Calculator,
  Users,
}

interface TabNavProps {
  ticker: string
}

export default function TabNav({ ticker }: TabNavProps) {
  const pathname = usePathname()

  return (
    <nav className="sticky top-[61px] z-30 border-b border-neutral-200 bg-surface">
      <div className="mx-auto max-w-7xl overflow-x-auto px-4 md:px-8">
        <ul className="flex w-max min-w-full gap-1">
          {TABS.map((tab) => {
            const href = `/stock/${ticker}/${tab.slug}`
            const active = pathname?.endsWith(`/${tab.slug}`)
            const Icon = ICONS[tab.icon]
            return (
              <li key={tab.slug}>
                <Link
                  href={href}
                  className={`flex items-center gap-1.5 whitespace-nowrap border-b-[3px] px-3 py-3 text-sm font-medium transition-colors ${
                    active
                      ? 'border-accent bg-accent-light/60 text-accent'
                      : 'border-transparent text-neutral-600 hover:bg-neutral-50 hover:text-brand'
                  }`}
                >
                  <Icon size={15} />
                  {tab.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </nav>
  )
}
