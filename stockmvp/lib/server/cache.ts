import NodeCache from 'node-cache'

// Single shared in-memory cache for all API routes.
// Swap for Redis in production by implementing the same get/set surface.
const globalForCache = globalThis as unknown as { __stockCache?: NodeCache }

export const cache =
  globalForCache.__stockCache ?? (globalForCache.__stockCache = new NodeCache())

export const TTL = {
  price: 15 * 60, // 15 minutes
  profile: 24 * 60 * 60, // 24 hours
  financials: 24 * 60 * 60,
  ratios: 24 * 60 * 60,
  scores: 24 * 60 * 60,
  estimates: 4 * 60 * 60, // 4 hours
  news: 30 * 60, // 30 minutes
  ownership: 24 * 60 * 60,
  search: 24 * 60 * 60,
} as const
