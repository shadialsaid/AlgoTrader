import { format as fmt, type NumFormat } from '@/lib/formatters'

interface StatRowProps {
  label: string
  value: number | null | undefined
  subtext?: string
  format?: NumFormat
  isPct?: boolean
}

export default function StatRow({ label, value, subtext, format, isPct }: StatRowProps) {
  const display =
    format !== undefined
      ? fmt(value, format)
      : isPct
        ? value != null
          ? `${value.toFixed(2)}%`
          : '—'
        : fmt(value, 'number')
  return (
    <div className="flex items-center justify-between border-b border-neutral-100 py-2.5 last:border-0">
      <div>
        <div className="text-sm font-medium text-neutral-900">{label}</div>
        {subtext && <div className="text-xs text-neutral-600">{subtext}</div>}
      </div>
      <div className="text-sm font-bold text-neutral-900">{display}</div>
    </div>
  )
}
