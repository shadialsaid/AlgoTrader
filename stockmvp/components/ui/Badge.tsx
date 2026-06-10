interface BadgeProps {
  children: React.ReactNode
  color?: 'green' | 'red' | 'gray' | 'brand' | 'amber'
  className?: string
}

const COLORS = {
  green: 'bg-green-100 text-green-800',
  red: 'bg-red-100 text-red-800',
  gray: 'bg-gray-100 text-gray-600',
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
