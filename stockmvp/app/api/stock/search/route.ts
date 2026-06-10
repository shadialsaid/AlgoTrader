import { NextRequest, NextResponse } from 'next/server'
import { TTL } from '@/lib/server/cache'
import { fetchWithCache } from '@/lib/server/pythonApi'
import { mockSearch } from '@/lib/server/mock'

export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams.get('q') ?? ''
  if (!query.trim()) return NextResponse.json([])
  try {
    const data = await fetchWithCache(
      `search:${query.toUpperCase()}`,
      `/search?q=${encodeURIComponent(query)}`,
      TTL.search,
      () => mockSearch(query)
    )
    return NextResponse.json(data)
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 502 })
  }
}
