import { NextRequest, NextResponse } from 'next/server'
import { TTL } from '@/lib/server/cache'
import { fetchWithCache } from '@/lib/server/pythonApi'
import { mockNews } from '@/lib/server/mock'

export async function GET(
  _req: NextRequest,
  { params }: { params: { ticker: string } }
) {
  const ticker = params.ticker.toUpperCase()
  try {
    const data = await fetchWithCache(
      `news:${ticker}`,
      `/news/${ticker}`,
      TTL.news,
      () => mockNews(ticker)
    )
    return NextResponse.json(data)
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 502 })
  }
}
