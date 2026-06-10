'use client'

import { AlertTriangle, RotateCw } from 'lucide-react'

interface ErrorStateProps {
  message?: string
  onRetry?: () => void
}

export default function ErrorState({
  message = 'Something went wrong loading this data.',
  onRetry,
}: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-danger/20 bg-danger-light/50 p-8 text-center">
      <AlertTriangle className="text-danger" size={28} />
      <p className="text-sm text-neutral-900">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-md bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand/90"
        >
          <RotateCw size={14} /> Retry
        </button>
      )}
    </div>
  )
}
