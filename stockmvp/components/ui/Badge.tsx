interface BadgeProps {
  children: React.ReactNode
  color?: 'green' | 'red' | 'gray' | 'brand' | 'amber'
  className?: string
}

const COLORS = {
  green: 'bg-green-500/15 text-green-300',
  red: 'bg-red-500/15 text-red-300',
  gray: 'bg-slate-500/15 text-slate-300',
  brand: 'bg-brand-light text-brand',
  amber: 'bg-warning-light text-warning',
}

export default function Badge({ children, color = 'gray', className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${COLORS[color]} ${className}`}
    >
      {children}
    </span>
  )
}
