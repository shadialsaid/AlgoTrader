import { NextRequest, NextResponse } from 'next/server'
import { TTL } from '@/lib/server/cache'
import { fetchWithCache } from '@/lib/server/pythonApi'
import { mockEstimates } from '@/lib/server/mock'

export async function GET(
  _req: NextRequest,
  { params }: { params: { ticker: string } }
) {
  const ticker = params.ticker.toUpperCase()
  try {
    const data = await fetchWithCache(
      `estimates:${ticker}`,
      `/estimates/${ticker}`,
      TTL.estimates,
      () => mockEstimates(ticker)
    )
    return NextResponse.json(data)
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 502 })
  }
}
