"use client"

import { isActive } from "@fillrate/db/status"
import { ArrowDown, ArrowUp } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { type MouseEvent, useState } from "react"

import { EmptyNote, Tile } from "@/components/app/blocks"
import { JobStatusBadge } from "@/components/lab/job-status"
import { FillPercent } from "@/components/lab/trailer-fill"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { usePolled } from "@/hooks/use-polled"
import type { RunRow } from "@/lib/server/run-list"
import { METERS_PER_MILE } from "@/lib/shipment-sheet"
import { formatCount, formatMiles, formatMoney, formatWhen, plural } from "@/lib/units"
import { cn } from "@/lib/utils"

const columns = [
  { key: "revenue", label: "Planned revenue", value: (r: RunRow) => r.outcome?.planned_cents },
  { key: "shipments", label: "Shipments", value: (r: RunRow) => r.outcome?.trucks },
  { key: "fill", label: "Trailer fill", value: (r: RunRow) => r.outcome?.fill },
  { key: "miles", label: "Loaded miles", value: (r: RunRow) => r.outcome?.distance_m },
  { key: "ran", label: "Ran", value: (r: RunRow) => r.created_at },
] as const
type Key = (typeof columns)[number]["key"]

const miles = (m: number) => formatMiles(m / METERS_PER_MILE)
const blank = <span className="text-subtle-foreground">–</span>

function When({ ms }: { ms: number }) {
  return (
    <time dateTime={new Date(ms).toISOString()} suppressHydrationWarning>
      {formatWhen(ms)}
    </time>
  )
}

function Name({ run }: { run: RunRow }) {
  return (
    <>
      {run.scenario}
      {run.revision > 1 && <span className="text-subtle-foreground font-normal"> v{run.revision}</span>}
    </>
  )
}

/** Past runs with the numbers that compare them; runs without a plan sort last and show blanks. */
export function RunList({ initial }: { initial: RunRow[] }) {
  const router = useRouter()
  const [{ runs }] = usePolled("/api/v1/runs", { runs: initial }, (list) => list.runs.some((r) => isActive(r.status)))
  const [sort, setSort] = useState<{ key: Key; desc: boolean }>({ key: "ran", desc: true })
  const { value } = columns.find((c) => c.key === sort.key)!
  const sorted = [...runs].sort((a, b) => {
    const [x, y] = [value(a), value(b)]
    if (x == null || y == null) return x == null && y == null ? b.created_at - a.created_at : x == null ? 1 : -1
    return (sort.desc ? y - x : x - y) || b.created_at - a.created_at
  })

  // The name is the link; the rest of its row opens it too, in a new tab with the usual modifier.
  const open = (event: MouseEvent, href: string) => {
    if ((event.target as Element).closest("a")) return
    if (event.metaKey || event.ctrlKey) window.open(href, "_blank")
    else router.push(href)
  }

  if (!runs.length)
    return (
      <Tile label="Runs">
        <EmptyNote>No runs yet. Open a scenario and run it, or run an example.</EmptyNote>
      </Tile>
    )
  return (
    <Tile label="Runs">
      <Table className="max-lg:hidden">
        <TableHeader>
          <TableRow>
            <TableHead>Scenario</TableHead>
            {columns.map(({ key, label }) => {
              const active = sort.key === key
              const Arrow = active && !sort.desc ? ArrowUp : ArrowDown
              return (
                <TableHead key={key} className="text-right" aria-sort={active ? (sort.desc ? "descending" : "ascending") : "none"}>
                  <button
                    type="button"
                    onClick={() => setSort({ key, desc: active ? !sort.desc : true })}
                    className={cn("group hover:text-foreground focus-visible:ring-ring inline-flex cursor-pointer items-center gap-1 rounded outline-none focus-visible:ring-2", active && "text-foreground")}
                  >
                    <Arrow className={cn("size-3", !active && "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100")} aria-hidden />
                    {label}
                  </button>
                </TableHead>
              )
            })}
            <TableHead className="text-right">Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map((run) => (
            <TableRow key={run.id} className="cursor-pointer" onClick={(event) => open(event, run.href)}>
              <TableCell className="w-full max-w-0">
                <Link href={run.href} className="focus-visible:ring-ring block truncate rounded font-medium outline-none focus-visible:ring-2">
                  <Name run={run} />
                </Link>
                <span className="text-subtle-foreground block truncate text-xs">{run.detail}</span>
              </TableCell>
              <TableCell className="text-right tabular-nums">{run.outcome ? formatMoney(run.outcome.planned_cents) : blank}</TableCell>
              <TableCell className="text-right tabular-nums">{run.outcome ? formatCount(run.outcome.trucks) : blank}</TableCell>
              <TableCell className="text-right">{run.outcome?.fill == null ? blank : <FillPercent fill={run.outcome.fill} />}</TableCell>
              <TableCell className="text-right tabular-nums">{run.outcome ? miles(run.outcome.distance_m) : blank}</TableCell>
              <TableCell className="text-muted-foreground text-right tabular-nums">
                <When ms={run.created_at} />
              </TableCell>
              <TableCell className="text-right">
                <JobStatusBadge state={run.status} outcome={run.outcome} />
                {run.failure && <span className="text-subtle-foreground mt-1 block text-xs">{run.failure}</span>}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <ul className="divide-y-[0.5px] lg:hidden">
        {sorted.map((run) => (
          <li key={run.id}>
            <Link href={run.href} className="hover:bg-(--row-hover) focus-visible:ring-ring flex flex-col gap-1.5 px-4 py-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset">
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate font-medium">
                  <Name run={run} />
                </span>
                {run.outcome && <span className="tabular-nums">{formatMoney(run.outcome.planned_cents)}</span>}
              </span>
              <span className="text-subtle-foreground flex items-baseline justify-between gap-3 text-xs">
                <span className="truncate">{run.detail}</span>
                <span className="shrink-0 tabular-nums">
                  <When ms={run.created_at} />
                </span>
              </span>
              <span className="text-muted-foreground flex items-center justify-between gap-3 text-xs">
                <span className="tabular-nums">
                  {run.outcome ? (
                    <>
                      {plural(run.outcome.trucks, "shipment")} · {run.outcome.fill != null && <><FillPercent fill={run.outcome.fill} /> · </>}
                      {miles(run.outcome.distance_m)}
                    </>
                  ) : (
                    run.failure
                  )}
                </span>
                <JobStatusBadge state={run.status} outcome={run.outcome} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Tile>
  )
}
