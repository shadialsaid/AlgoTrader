import StickyHeader from '@/components/layout/StickyHeader'
import TabNav from '@/components/layout/TabNav'

export default function StockLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: { ticker: string }
}) {
  const ticker = params.ticker.toUpperCase()
  return (
    <>
      <StickyHeader ticker={ticker} />
      <TabNav ticker={ticker} />
      <main className="mx-auto max-w-7xl px-4 py-6 md:px-8">{children}</main>
    </>
  )
}
