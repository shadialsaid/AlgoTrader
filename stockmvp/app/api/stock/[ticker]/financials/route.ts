import { NextRequest, NextResponse } from 'next/server'
import { TTL } from '@/lib/server/cache'
import { fetchWithCache } from '@/lib/server/pythonApi'
import { mockFinancials } from '@/lib/server/mock'

export async function GET(
  _req: NextRequest,
  { params }: { params: { ticker: string } }
) {
  const ticker = params.ticker.toUpperCase()
  try {
    const data = await fetchWithCache(
      `financials:${ticker}`,
      `/financials/${ticker}`,
      TTL.financials,
      () => mockFinancials(ticker)
    )
    return NextResponse.json(data)
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 502 })
  }
}
