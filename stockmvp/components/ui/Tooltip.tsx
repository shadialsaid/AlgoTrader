'use client'

import { Info } from 'lucide-react'

interface TooltipProps {
  text: string
  children?: React.ReactNode
}

// CSS-only hover tooltip with the Lucide Info icon as default trigger.
export default function Tooltip({ text, children }: TooltipProps) {
  return (
    <span className="group relative inline-flex items-center">
      {children ?? <Info size={13} className="text-neutral-600/70 hover:text-brand" />}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-1.5 w-56 -translate-x-1/2 rounded-md border border-neutral-200 bg-neutral-100 px-2.5 py-1.5 text-xs font-normal normal-case tracking-normal text-neutral-900 opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100"
      >
        {text}
      </span>
    </span>
  )
}
