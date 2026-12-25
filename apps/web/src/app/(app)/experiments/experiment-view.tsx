"use client"

import { asRunStatus, isActive } from "@fillrate/db/status"
import { ArrowDown, ArrowLeft, ArrowUp, Download, Star, X } from "lucide-react"
import Link from "next/link"
import { useState } from "react"

import { EmptyNote, Tile } from "@/components/app/blocks"
import { PageTitle } from "@/components/app/page"
import { JobStatusDot } from "@/components/lab/job-status"
import { usePolled } from "@/hooks/use-polled"
import { FillPercent } from "@/components/lab/trailer-fill"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { toastManager } from "@/components/ui/toast"
import { BEST_TRADEOFF, BEST_TRADEOFF_HINT, variedLabel } from "@/lib/copy"
import type { ExperimentDetail } from "@/lib/server/experiments"
import { formatCount, formatMiles, formatMoney } from "@/lib/units"
import { cn } from "@/lib/utils"

const MI = 1609.344
type MetricKey = keyof ExperimentDetail["metrics"]
type Row = ExperimentDetail["runs"][number]

const display: Record<MetricKey, (v: number) => React.ReactNode> = {
  planned_cents: (v) => formatMoney(v, { compact: true }),
  utilization: (v) => <FillPercent fill={v} />,
  mean_centroid_m: (v) => formatMiles(v / MI),
  trucks: (v) => formatCount(v),
  loaded_distance_m: (v) => formatMiles(v / MI),
  min_fill: (v) => <FillPercent fill={v} />,
  max_diameter_m: (v) => formatMiles(v / MI),
}
/** Signed difference from the Best option, in the column's own unit; "same" when equal at display precision. */
function delta(k: MetricKey, value: number, best: number): string | null {
  const d = value - best
  if (d === 0) return "= Best"
  const sign = d > 0 ? "+" : "−"
  const a = Math.abs(d)
  const body = k === "planned_cents" ? formatMoney(a, { compact: true }) : k === "trucks" ? formatCount(a) : k === "utilization" || k === "min_fill" ? `${(a * 100).toFixed(1)} pts` : formatMiles(a / MI)
  return `${sign}${body}`
}
/** Column names in words; the stored and exported metric names stay as they are. */
const METRIC: Record<MetricKey, string> = {
  planned_cents: "Planned revenue",
  trucks: "Shipments",
  utilization: "Trailer fill",
  min_fill: "Lowest trailer fill",
  mean_centroid_m: "Avg. miles from area centre",
  max_diameter_m: "Widest area",
  loaded_distance_m: "Loaded miles",
}
/** Why a run is not ranked, and what differs from the base settings, in words. */
const reasonText = (reason: string | null) =>
  reason?.startsWith("Different cohort") ? "Different assumptions" : reason === "No summary" ? "No results" : reason === "Undefined metric" ? "Missing a measure" : reason
const changedText = (change: string) =>
  change
    .replace(/^Inventory (\d+)%$/, "Stock $1%")
    .replace(/^Travel circuity /, "Road-mile factor ")
    .replace(/^Cluster circuity /, "Area width factor ")
    .replace(/^Leg limit /, "Drives up to ")
    .replace(/^Diameter policy$/, "Area width limit")
    .replace(/^Trailer capacity$/, "Trailer length")
    .replace(/^Eligibility$/, "Different checks or lines")
    .replace(/^Partial lines allowed$/, "Partly filled orders allowed")
const variedText = (varied: Row["varied"]) => Object.entries(varied).map(([k, v]) => variedLabel(k, v))
const COLUMNS: MetricKey[] = ["planned_cents", "trucks", "utilization", "min_fill", "mean_centroid_m", "max_diameter_m", "loaded_distance_m"]

export function ExperimentView({ initial, imported }: { initial: ExperimentDetail; imported: boolean }) {
  const [detail, setDetail] = usePolled(`/api/v1/experiments/${initial.id}`, initial, (d) => d.runs.some((r) => isActive(r.status)), { first: 2_000, every: 3_000 })
  const finished = detail.runs.filter((r) => !isActive(r.status)).length
  const top = detail.runs.filter((r) => r.label).sort((a, b) => a.rank! - b.rank! || a.position - b.position)
  const rows = [...detail.runs].sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9) || a.position - b.position)
  const label = (k: MetricKey | "non_dominated") => (k === "non_dominated" ? BEST_TRADEOFF : METRIC[k])

  async function save(comparison: ExperimentDetail["comparison"]) {
    const res = await fetch(`/api/v1/experiments/${detail.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ comparison }) })
    const body = await res.json()
    if (res.ok) setDetail(body)
    else toastManager.add({ type: "error", title: "Ranking not saved", description: body.error?.message })
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="icon-sm" render={<Link href={imported ? "/scenarios" : "/experiments"} aria-label="All comparisons" />}>
          <ArrowLeft />
        </Button>
        <PageTitle>{detail.name}</PageTitle>
        <span className="text-muted-foreground text-xs tabular-nums">{finished} of {detail.runs.length} runs finished</span>
        <div className="ml-auto flex gap-2">
          {(["json", "csv"] as const).map((f) => (
            <Button key={f} variant="outline" size="sm" render={<a href={`/api/v1/experiments/${detail.id}/export?format=${f}`} download />}>
              <Download aria-hidden /> {f.toUpperCase()}
            </Button>
          ))}
        </div>
      </div>

      <Tile label="Ranked options">
        {top.length === 0 ? (
          <EmptyNote>
            {finished < detail.runs.length ? "Ranking appears as runs finish." : "No complete plan to rank."}
          </EmptyNote>
        ) : (
          <div className="bg-border grid gap-px sm:auto-cols-fr sm:grid-flow-col">
          {top.slice(0, 6).map((r) => (
            <Link key={r.id} href={`/runs/${r.id}`} className="bg-card hover:bg-(--row-hover) focus-visible:ring-ring flex flex-col gap-1 px-4 py-3.5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset">
              <span className="text-muted-foreground text-xs font-medium">{r.label}{top.filter((x) => x.rank === r.rank).length > 1 ? " (tie)" : ""}</span>
              <span className="text-2xl/8 tracking-[-0.02em]">{formatMoney(r.metrics!.planned_cents!)}</span>
              <span className="text-muted-foreground text-xs tabular-nums">
                {formatCount(r.metrics!.trucks!)} shipments · {formatMiles(r.metrics!.loaded_distance_m! / MI)} loaded
              </span>
              <span className="flex flex-wrap gap-1 text-[11px]">{variedText(r.varied).map((v) => <Badge key={v} variant="outline" size="sm">{v}</Badge>)}</span>
            </Link>
          ))}
          </div>
        )}
      </Tile>

      <Ordering detail={detail} onSave={save} label={label} />

      <Tile>
        <Table className="min-w-[64rem]">
          <TableHeader>
            <TableRow>
              <TableHead>Rank</TableHead>
              <TableHead className="w-6" aria-label={BEST_TRADEOFF} />
              <TableHead>Run</TableHead>
              {COLUMNS.map((k) => (
                <TableHead key={k} className="text-right" title={`${detail.metrics[k].direction === "max" ? "Higher" : "Lower"} is better`}>
                  {METRIC[k]}
                </TableHead>
              ))}
              <TableHead className="text-right" title="The fewest trailers the load could fill, with stops kept in their areas">Min. shipments</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => <RunRow key={r.id} r={r} best={top[0] && r.rank != null && r.signature === top[0].signature ? top[0] : null} />)}
          </TableBody>
        </Table>
      </Tile>
      <p className="text-muted-foreground max-w-3xl text-xs text-pretty">
        {finished < detail.runs.length ? "To cancel a run, open it." : "Small grey figures show the difference from the Best option."}
      </p>
    </>
  )
}

function RunRow({ r, best }: { r: Row; best: Row | null }) {
  return (
    <TableRow className={cn(r.non_dominated && "bg-[color-mix(in_oklch,var(--success)_5%,transparent)]")}>
      <TableCell className="text-xs">{r.label ? <span className="font-medium">{r.label}</span> : r.rank ? `#${r.rank}` : <span className="text-muted-foreground">{reasonText(r.reason)}</span>}</TableCell>
      <TableCell>{r.non_dominated && <span title={BEST_TRADEOFF_HINT} className="inline-flex"><Star className="text-success-foreground size-3.5 fill-current" aria-label={BEST_TRADEOFF} /></span>}</TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <JobStatusDot state={asRunStatus(r.status)} />
          <Link href={`/runs/${r.id}`} className="text-sm underline-offset-4 hover:underline">{variedText(r.varied).join(" · ") || "Base settings"}</Link>
          {r.validity === "invalid" && <Badge variant="error" size="sm">invalid</Badge>}
        </div>
        {(r.status === "failed" || r.status === "cancelled") && <p className="text-muted-foreground mt-0.5 pl-4 text-[11px]">{r.status === "failed" ? "Failed: open the run to see why." : "Cancelled"}</p>}
        <div className="mt-0.5 flex flex-wrap gap-1 pl-4 text-[10px]">
          {r.changed.map((c) => <span key={c} title="Differs from the base settings" className="border-warning/60 text-warning-foreground rounded border border-dashed px-1 py-px">{changedText(c)}</span>)}
        </div>
      </TableCell>
      {COLUMNS.map((k) => (
        <TableCell key={k} className="text-right font-mono text-xs tabular-nums">
          {r.metrics?.[k] == null ? "–" : display[k](r.metrics[k]!)}
          {best && best.id !== r.id && best.metrics?.[k] != null && r.metrics?.[k] != null && <div className="text-muted-foreground text-[10px]">{delta(k, r.metrics[k]!, best.metrics[k]!)}</div>}
        </TableCell>
      ))}
      <TableCell className="text-right font-mono text-xs tabular-nums">{r.sum_cluster_lower_bounds ?? "–"}</TableCell>
    </TableRow>
  )
}

/** The ranking order and what Best trade-off compares, shown beside the ranking and saved with the comparison. */
function Ordering({ detail, onSave, label }: {
  detail: ExperimentDetail
  onSave: (c: ExperimentDetail["comparison"]) => Promise<void>
  label: (k: MetricKey | "non_dominated") => string
}) {
  const [order, setOrder] = useState(detail.comparison.order)
  const [vector, setVector] = useState(detail.comparison.vector)
  const [cohort, setCohort] = useState<string | null>(detail.comparison.cohort ?? null)
  const [saving, setSaving] = useState(false)
  const keys = Object.keys(detail.metrics) as MetricKey[]
  const dirty = JSON.stringify([order, vector, cohort]) !== JSON.stringify([detail.comparison.order, detail.comparison.vector, detail.comparison.cohort])
  const move = (i: number, d: -1 | 1) => setOrder((o) => { const n = [...o]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n })
  return (
    <Tile label="Ranking order" bodyClassName="grid gap-4 p-4 lg:grid-cols-3">
      <div className="flex flex-col gap-2">
        <h2 className="text-sm font-medium">Ranking order</h2>
        <ol className="flex flex-col gap-1 text-sm">
          {order.map((k, i) => (
            <li key={k} className="flex items-center gap-1">
              <span className="text-muted-foreground w-4 text-xs tabular-nums">{i + 1}.</span>
              <span className="flex-1">{label(k)}{k !== "non_dominated" && <span className="text-muted-foreground text-xs"> ({detail.metrics[k].direction === "max" ? "higher first" : "lower first"})</span>}</span>
              <Button variant="ghost" size="icon-xs" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${label(k)} up`}><ArrowUp /></Button>
              <Button variant="ghost" size="icon-xs" disabled={i === order.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${label(k)} down`}><ArrowDown /></Button>
              <Button variant="ghost" size="icon-xs" disabled={order.length === 1} onClick={() => setOrder(order.filter((x) => x !== k))} aria-label={`Remove ${label(k)}`}><X /></Button>
            </li>
          ))}
        </ol>
        <select aria-label="Add a ranking key" className="bg-background h-8 rounded-md border px-2 text-sm" value="" onChange={(e) => e.target.value && setOrder([...order, e.target.value as MetricKey])}>
          <option value="">Add…</option>
          {(["non_dominated", ...keys] as const).filter((k) => !order.includes(k)).map((k) => <option key={k} value={k}>{label(k)}</option>)}
        </select>
      </div>
      <div className="flex flex-col gap-2">
        <h2 className="text-sm font-medium">{BEST_TRADEOFF} compares</h2>
        {keys.map((k) => (
          <label key={k} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={vector.includes(k)} onChange={(e) => setVector(e.target.checked ? [...vector, k] : vector.filter((x) => x !== k))} />
            {METRIC[k]} <span className="text-muted-foreground text-xs">({detail.metrics[k].direction === "max" ? "higher" : "lower"} is better)</span>
          </label>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="cohort">Rank runs with</Label>
        <select id="cohort" className="bg-background h-9 rounded-md border px-2 text-sm" value={cohort ?? ""} onChange={(e) => setCohort(e.target.value || null)}>
          {detail.cohorts.length === 0 && <option value="">None yet</option>}
          {detail.cohorts.map((c) => {
            const sample = detail.runs.find((r) => r.signature === c.signature)
            return <option key={c.signature} value={c.signature}>{sample?.changed.length ? sample.changed.map(changedText).join(", ") : "Base settings"} · {c.runs} runs</option>
          })}
        </select>
        <p className="text-muted-foreground text-xs">Only complete plans with the same assumptions are ranked together.</p>
        <Button size="sm" className="self-start" disabled={!dirty || vector.length === 0} loading={saving} onClick={async () => { setSaving(true); await onSave({ order, vector, cohort }); setSaving(false) }}>Save ranking</Button>
      </div>
    </Tile>
  )
}
