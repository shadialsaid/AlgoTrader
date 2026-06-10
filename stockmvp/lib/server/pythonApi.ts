import { cache } from './cache'

const PYTHON_API_URL = process.env.PYTHON_API_URL ?? 'http://localhost:8000'
const MOCK_FALLBACK = process.env.MOCK_FALLBACK ?? 'auto'

/**
 * Fetch `path` from the Python data service with caching.
 * If the service is unreachable (and MOCK_FALLBACK !== 'never'),
 * serve bundled mock data so the UI never white-screens in dev/demo.
 */
export async function fetchWithCache<T>(
  cacheKey: string,
  path: string,
  ttlSeconds: number,
  mock: () => T
): Promise<T> {
  const cached = cache.get<T>(cacheKey)
  if (cached !== undefined) return cached

  try {
    const res = await fetch(`${PYTHON_API_URL}${path}`, {
      signal: AbortSignal.timeout(15_000),
      cache: 'no-store',
    })
    if (!res.ok) throw new Error(`Python service returned ${res.status}`)
    const data = (await res.json()) as T
    cache.set(cacheKey, data, ttlSeconds)
    return data
  } catch (err) {
    if (MOCK_FALLBACK === 'never') throw err
    const mocked = mock()
    // Arrays (news, search) can't carry a `mock` flag without corrupting shape.
    const data = (
      Array.isArray(mocked) ? mocked : { ...(mocked as object), mock: true }
    ) as T
    // Short TTL for mock data so a recovering Python service takes over quickly.
    cache.set(cacheKey, data, Math.min(ttlSeconds, 60))
    return data
  }
}
