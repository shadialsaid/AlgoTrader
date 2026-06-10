interface SkeletonProps {
  variant?: 'card' | 'table' | 'chart' | 'text'
  count?: number
  className?: string
}

const pulse = 'animate-pulse rounded-lg bg-neutral-200'

export default function Skeleton({ variant = 'card', count = 1, className = '' }: SkeletonProps) {
  const items = Array.from({ length: count })
  switch (variant) {
    case 'text':
      return (
        <div className={`space-y-2 ${className}`}>
          {items.map((_, i) => (
            <div key={i} className={`${pulse} h-4 w-full`} />
          ))}
        </div>
      )
    case 'chart':
      return <div className={`${pulse} h-72 w-full ${className}`} />
    case 'table':
      return (
        <div className={`space-y-2 ${className}`}>
          <div className={`${pulse} h-8 w-full`} />
          {items.map((_, i) => (
            <div key={i} className={`${pulse} h-6 w-full opacity-70`} />
          ))}
          {count === 1 &&
            Array.from({ length: 5 }).map((_, i) => (
              <div key={`r${i}`} className={`${pulse} h-6 w-full opacity-70`} />
            ))}
        </div>
      )
    default:
      return (
        <>
          {items.map((_, i) => (
            <div key={i} className={`${pulse} h-32 w-full ${className}`} />
          ))}
        </>
      )
  }
}
