import type { ReactNode } from 'react'

export function CarriedOverGroup({ count, children }: { count: number; children: ReactNode }) {
  return (
    <section aria-label="Carried over" className="mt-5">
      <h3 className="mb-1 flex items-center gap-2 px-2 text-xs font-medium tracking-wide text-stone-400 uppercase">
        Carried over
        <span className="font-normal normal-case tracking-normal">{count}</span>
      </h3>
      {children}
    </section>
  )
}
