export const fetcher = async (url: string) => {
  const res = await fetch(url)
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`Request to ${url} failed (${res.status}): ${body.slice(0, 200)}`)
  }
  return res.json()
}

export const stockApi = (ticker: string, endpoint: string) =>
  `/api/stock/${encodeURIComponent(ticker.toUpperCase())}/${endpoint}`
