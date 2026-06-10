export type NumFormat = 'number' | 'pct' | 'currency' | 'large' | 'currency-large'

const LARGE_UNITS: [number, string][] = [
  [1e12, 'T'],
  [1e9, 'B'],
  [1e6, 'M'],
  [1e3, 'K'],
]

export function formatLarge(value: number, prefix = ''): string {
  const sign = value < 0 ? '-' : ''
  const abs = Math.abs(value)
  for (const [unit, suffix] of LARGE_UNITS) {
    if (abs >= unit) return `${sign}${prefix}${(abs / unit).toFixed(2)}${suffix}`
  }
  return `${sign}${prefix}${abs.toFixed(2)}`
}

export function formatNumber(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return value.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

export function formatPct(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  // Values may arrive as fractions (0.25) or already as percents (25).
  const pct = Math.abs(value) <= 1.5 ? value * 100 : value
  return `${pct.toFixed(digits)}%`
}

export function formatCurrency(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return `$${formatNumber(value, digits)}`
}

export function format(value: number | null | undefined, fmt: NumFormat = 'number'): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  switch (fmt) {
    case 'pct':
      return formatPct(value)
    case 'currency':
      return formatCurrency(value)
    case 'large':
      return formatLarge(value)
    case 'currency-large':
      return formatLarge(value, '$')
    default:
      return formatNumber(value)
  }
}

export function formatDate(input: string | number | null | undefined): string {
  if (input === null || input === undefined || input === '') return '—'
  const d =
    typeof input === 'number'
      ? new Date(input > 1e12 ? input : input * 1000)
      : new Date(input)
  if (Number.isNaN(d.getTime())) return String(input)
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

export function timeAgo(unixSeconds: number): string {
  const diff = Date.now() / 1000 - unixSeconds
  if (diff < 60) return 'just now'
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return `${Math.floor(diff / 86400)}d ago`
}
