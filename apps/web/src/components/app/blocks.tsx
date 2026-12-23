import { type ReactNode, useId } from "react"

import { cn } from "@/lib/utils"

/**
 * The app's content surface: a tray holding an inset body, with an optional header row (title, muted meta, actions on the
 * right). Tables go in it edge to edge; anything else sets its padding through `bodyClassName`.
 */
export function Tile({
  title,
  meta,
  actions,
  children,
  className,
  bodyClassName,
  label,
}: {
  title?: ReactNode
  meta?: ReactNode
  actions?: ReactNode
  children?: ReactNode
  className?: string
  bodyClassName?: string
  /** Accessible name for a tile without a visible title. */
  label?: string
}) {
  const titleId = useId()
  const heading = Boolean(title || meta || actions)
  return (
    <section
      aria-label={title ? undefined : label}
      aria-labelledby={title ? titleId : undefined}
      data-slot="tile"
      className={cn("border-tray-border bg-tray shadow-tile flex min-w-0 flex-col rounded-[14px] border-[0.5px] p-[5px]", heading && "pt-0", className)}
    >
      {heading && (
        <header className="flex min-h-[43px] min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5 py-2 pr-2 pl-3">
          {title && (
            <h2 id={titleId} className="min-w-0 text-sm font-medium">
              {title}
            </h2>
          )}
          {meta && <div className="text-subtle-foreground min-w-0 text-sm">{meta}</div>}
          {actions && <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div data-slot="tile-body" className={cn("bg-card flex min-h-0 grow flex-col overflow-hidden rounded-[10px] border-[0.5px]", bodyClassName)}>
        {children}
      </div>
    </section>
  )
}

/** A tile filled by a map. Set the height through `bodyClassName`. */
export function MapTile({ children, className, bodyClassName }: { children: ReactNode; className?: string; bodyClassName?: string }) {
  return (
    <Tile className={className} bodyClassName={cn("relative", bodyClassName)}>
      <div className="absolute inset-0">{children}</div>
    </Tile>
  )
}

export type Stat = { label: string; value: ReactNode; foot?: ReactNode; /** Between the value and the foot, e.g. a bar. */ chart?: ReactNode }

/** Headline numbers in one tile: two columns on a phone (an odd first stat takes the full row), one row when wide. */
export function StatStrip({ stats, className }: { stats: Stat[]; className?: string }) {
  return (
    <Tile className={className}>
      <dl className="bg-border grid grid-cols-2 gap-px lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">
        {stats.map(({ label, value, foot, chart }) => (
          <div key={label} className="bg-card flex min-w-0 flex-col px-4 py-3.5 max-lg:first:nth-last-[odd]:col-span-2">
            <dt className="text-muted-foreground text-sm">{label}</dt>
            <dd className="mt-1.5 text-2xl/8 tracking-[-0.02em]">{value}</dd>
            {chart && <dd className="mt-3">{chart}</dd>}
            {foot && <dd className="text-subtle-foreground mt-3 text-xs text-pretty">{foot}</dd>}
          </div>
        ))}
      </dl>
    </Tile>
  )
}

/** What a list shows when it has nothing yet. Goes inside a `Tile`. */
export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="text-muted-foreground px-4 py-8 text-center text-sm text-pretty">{children}</p>
}
