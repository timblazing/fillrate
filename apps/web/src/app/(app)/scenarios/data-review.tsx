"use client"

import type { ScenarioDocument } from "@fillrate/contracts"
import type { GeocodeCapabilities, GeocodeJob, GeocodeOptions } from "@fillrate/db/geocode"
import { COORDINATE_SOURCES, type DataReview } from "@fillrate/db/review"
import { isActive } from "@fillrate/db/status"
import { Crosshair, MapPinned, Search, Undo2 } from "lucide-react"
import dynamic from "next/dynamic"
import { type ReactNode, useState } from "react"

import { StatStrip, Tile } from "@/components/app/blocks"
import { CoordinateSourceFlag, isCoordinateProblem } from "@/components/lab/provenance-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { formatCount, plural } from "@/lib/units"

import { Pager } from "./workbench-ui"

const CoordinateMap = dynamic(() => import("./coordinate-map"), { ssr: false, loading: () => <div className="bg-muted/40 h-full animate-pulse" /> })

type Location = ScenarioDocument["locations"][number]

/** What is in the scenario and whether stock covers it. */
export function ReviewStats({ review }: { review: DataReview }) {
  const short = review.shortProducts
  const sources = COORDINATE_SOURCES.filter((s) => review.coordinates[s]).map((s) => `${formatCount(review.coordinates[s])} ${sourceNote[s]}`)
  return (
    <StatStrip
      stats={[
        {
          label: "Orders",
          value: formatCount(review.orders),
          foot: [plural(review.customers, "customer"), review.orderDates && (review.orderDates.first === review.orderDates.last ? review.orderDates.first : `${review.orderDates.first} to ${review.orderDates.last}`)].filter(Boolean).join(" · "),
        },
        { label: "Order lines", value: formatCount(review.lines), foot: plural(review.products, "product") },
        { label: "Stops", value: formatCount(review.locations), foot: [...sources, review.corrected ? `${formatCount(review.corrected)} corrected by hand` : ""].filter(Boolean).join(" · ") },
        {
          label: "Short on stock",
          value: short.length ? plural(short.length, "product") : "None",
          foot: short.length
            ? `${short.slice(0, 3).map((p) => `${p.product_id}: ${formatCount(p.available)} of ${formatCount(p.ordered)}`).join(" · ")}${short.length > 3 ? " · …" : ""}`
            : "Every order can be filled",
        },
      ]}
    />
  )
}
const sourceNote: Record<(typeof COORDINATE_SOURCES)[number], string> = {
  imported: "located in your file",
  census: "found by address",
  manual: "placed by hand",
  zcta: "by ZIP code only",
  unresolved: "not on the map",
}

/** Things in the data to fix or look at before running; nothing when it is clean. */
export function ReviewNotes({ review, onShowStops }: { review: DataReview; onShowStops?: () => void }) {
  const notes: { text: string; tone: "warning" | "error" | "info"; stops?: boolean }[] = []
  if (review.noAddress) notes.push({ text: `${plural(review.noAddress, "stop")} with no address or coordinates. Place them on the map, or leave their lines out.`, tone: "error", stops: true })
  if (review.geocodable) notes.push({ text: `${plural(review.geocodable, "address", "addresses")} not on the map yet.`, tone: "warning", stops: true })
  if (review.coordinates.zcta) notes.push({ text: `${plural(review.coordinates.zcta, "stop")} placed by ZIP code only, so miles are rough.`, tone: "warning", stops: true })
  if (review.censusNonExact) notes.push({ text: `${plural(review.censusNonExact, "address", "addresses")} matched only approximately. Check them on the map.`, tone: "info", stops: true })
  if (review.sharedCoordinates) notes.push({ text: `${plural(review.sharedCoordinates, "stop")} at exactly the same point as another stop.`, tone: "info", stops: true })
  if (review.zeroPieceLines) notes.push({ text: `${plural(review.zeroPieceLines, "order line")} for zero pieces.`, tone: "info" })
  if (review.zeroValueLines) notes.push({ text: `${plural(review.zeroValueLines, "order line")} with no value.`, tone: "info" })
  if (!notes.length) return null
  return (
    <Tile label="Check the data">
      <ul className="divide-y-[0.5px]">
        {notes.map(({ text, tone, stops }) => (
          <li key={text} className="flex min-h-11 items-center gap-3 px-4 py-2 text-sm">
            <Badge variant={tone} size="sm">{tone === "error" ? "Fix" : tone === "warning" ? "Review" : "Note"}</Badge>
            <span className="min-w-0 flex-1">{text}</span>
            {stops && onShowStops && <Button size="xs" variant="ghost" onClick={onShowStops}>Show stops</Button>}
          </li>
        ))}
      </ul>
    </Tile>
  )
}

/** Finds coordinates for addresses with the Census geocoder, falling back to the ZIP code. */
export function GeocodePanel({ capabilities, review, job, dirty, busy, status, onStart }: {
  capabilities: GeocodeCapabilities | null
  review: DataReview
  job: GeocodeJob | null
  dirty: boolean
  busy: boolean
  status: ReactNode
  onStart: (options: GeocodeOptions) => void
}) {
  const [fallback, setFallback] = useState(true)
  const [regeocode, setRegeocode] = useState(false)
  if (!capabilities || (!capabilities.census && !capabilities.zcta)) return null
  const running = !!job && isActive(job.status)
  const report = job?.status === "succeeded" ? job.report : null
  return (
    <Tile title="Look up addresses" bodyClassName="gap-3 p-4 text-sm">
      <p className="text-muted-foreground">
        {capabilities.census ? "Sends addresses to the free US Census geocoder" : "Places addresses by ZIP code, because Census lookup is off,"} and saves the result as a new version.
      </p>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        {capabilities.zcta && (
          <label className="flex items-center gap-2">
            <Switch checked={fallback} onCheckedChange={setFallback} /> Use the ZIP code when there is no match
          </label>
        )}
        {capabilities.census && (
          <label className="flex items-center gap-2">
            <Switch checked={regeocode} onCheckedChange={setRegeocode} /> Also replace coordinates from your file
          </label>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" variant="outline" disabled={busy || dirty || running || (!review.geocodable && !regeocode)} loading={running} onClick={() => onStart({ fallback: fallback && capabilities.zcta ? "zcta" : "off", regeocode })}>
          <MapPinned aria-hidden /> {regeocode ? "Look up all addresses" : `Look up ${plural(review.geocodable, "address", "addresses")}`}
        </Button>
        {dirty && <span className="text-muted-foreground text-xs">Save your edits first.</span>}
        {running && <span className="text-muted-foreground text-xs tabular-nums">{job?.progress ? `${formatCount(job.progress.done)} of ${formatCount(job.progress.total)} addresses` : "Queued"}</span>}
        {job?.status === "failed" && <span role="alert" className="text-destructive-foreground text-xs">{job.error}</span>}
      </div>
      {status}
      {report && (
        <p className="text-xs" role="status">
          {formatCount(report.census_exact)} exact, {formatCount(report.census_non_exact)} approximate, {formatCount(report.zcta)} by ZIP code, {formatCount(report.unresolved)} not found
          {report.no_zip || report.zip_without_zcta ? ` (${report.no_zip} without a ZIP, ${report.zip_without_zcta} with a ZIP that has no area)` : ""}
          {report.kept ? ` · ${report.kept} kept their earlier coordinates` : ""} · {formatCount(report.cached)} reused, {formatCount(report.requested)} sent in{" "}
          {plural(report.batches, "batch", "batches")}.
        </p>
      )}
      <details className="text-muted-foreground text-xs">
        <summary className="w-fit cursor-pointer">How exact is this?</summary>
        <p className="mt-1.5 max-w-3xl">
          Address matches are estimated along the street, not at the building. The ZIP fallback uses the middle of the matching Census area; ZIP codes for PO
          boxes or a single business have none and stay off the map. Stops you placed by hand are always kept.
          {capabilities.census ? ` Census data ${capabilities.census.benchmark}, up to ${formatCount(capabilities.census.batch_limit)} addresses per batch.` : ""}
          {capabilities.zcta ? ` ZIP data ${capabilities.zcta.dataset}.` : ""}
        </p>
      </details>
    </Tile>
  )
}

function CoordinateCell({ label, value, onCommit }: { label: string; value: number | null; onCommit: (value: string) => void }) {
  return <Input key={String(value)} aria-label={label} placeholder={label.split(" ")[0]} className="min-w-24 font-mono text-xs" defaultValue={value ?? ""} onBlur={(e) => onCommit(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur() }} />
}

/**
 * Coordinate review (spec §6; design review `orders.coords`): problems first, badges only on problems unless
 * "Show all sources" is on. Place or drag stops on the map, type coordinates, or look up one address.
 */
export function CoordinateReview({ doc, canFind, busy, undoLabel, onPlace, onAxis, onFind, onUndo, onError }: {
  doc: ScenarioDocument
  canFind: boolean
  busy: boolean
  undoLabel: string | null
  onPlace: (id: string, lat: number, lon: number) => void
  /** One typed value; a stop stays unresolved until it has both (never (0, 0) by default). */
  onAxis: (id: string, axis: "lat" | "lon", value: number | null) => void
  onFind: (id: string, address: string) => void
  onUndo: () => void
  onError: (message: string) => void
}) {
  const problems = doc.locations.filter((l) => isCoordinateProblem(l.coordinate_source))
  const [onlyProblems, setOnlyProblems] = useState(problems.length > 0)
  const [showAll, setShowAll] = useState(false)
  const [wantedPage, setPage] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [placing, setPlacing] = useState(false)
  const rows = onlyProblems ? problems : doc.locations
  // Placing the last stop on a page empties it, so fall back to the page before.
  const page = Math.min(wantedPage, Math.max(0, Math.ceil(rows.length / 25) - 1))
  const shown = rows.slice(page * 25, (page + 1) * 25)
  const axis = (loc: Location, which: "lat" | "lon", raw: string) => {
    const n = raw.trim() ? Number(raw) : null
    if (n !== null && (!Number.isFinite(n) || Math.abs(n) > (which === "lat" ? 90 : 180))) { onError(`${which === "lat" ? "Latitude must be from -90 to 90" : "Longitude must be from -180 to 180"}.`); return }
    if (n !== loc[which]) onAxis(loc.id, which, n)
  }
  const select = (id: string | null) => { setSelected(id); setPlacing(false); if (id && onlyProblems && !problems.some((p) => p.id === id)) setOnlyProblems(false) }
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b-[0.5px] px-4 py-2.5">
        <ToggleGroup aria-label="Which stops" variant="outline" size="sm" value={[onlyProblems ? "problems" : "all"]} onValueChange={(next) => { if (next[0]) { setOnlyProblems(next[0] === "problems"); setPage(0) } }}>
          <ToggleGroupItem value="problems">To review ({formatCount(problems.length)})</ToggleGroupItem>
          <ToggleGroupItem value="all">All ({formatCount(doc.locations.length)})</ToggleGroupItem>
        </ToggleGroup>
        <label className="text-muted-foreground flex items-center gap-2 text-xs"><Switch checked={showAll} onCheckedChange={setShowAll} /> Show where each came from</label>
        {undoLabel && <Button size="sm" variant="ghost" className="ml-auto max-w-full" onClick={onUndo}><Undo2 aria-hidden /> <span className="truncate">Undo {undoLabel}</span></Button>}
      </div>
      <div className="grid xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col">
            <Table className="max-sm:block">
              <TableHeader className="max-sm:hidden"><TableRow><TableHead>Stop</TableHead><TableHead>Latitude</TableHead><TableHead>Longitude</TableHead><TableHead>Source</TableHead><TableHead /></TableRow></TableHeader>
              <TableBody className="max-sm:block">
                {shown.map((loc) => (
                  <TableRow key={loc.id} data-state={loc.id === selected ? "selected" : undefined} onClick={() => select(loc.id)} className="cursor-pointer max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-3 max-sm:gap-y-2 max-sm:px-4 max-sm:py-3">
                    <TableCell className="max-sm:col-span-2 max-sm:p-0! sm:max-w-44">
                      <div className="truncate font-medium">{loc.label}</div>
                      {loc.address && loc.address !== loc.label && <div className="text-muted-foreground truncate text-xs">{loc.address}</div>}
                      {loc.original && <div className="text-muted-foreground text-xs">Was {loc.original.coordinate_source}{loc.original.lat != null ? ` ${loc.original.lat.toFixed(5)}, ${loc.original.lon!.toFixed(5)}` : ""}</div>}
                    </TableCell>
                    {(["lat", "lon"] as const).map((a) => (
                      <TableCell key={a} className="max-sm:p-0!" onClick={(e) => e.stopPropagation()}>
                        <CoordinateCell label={`${a === "lat" ? "Latitude" : "Longitude"} ${loc.label}`} value={loc[a]} onCommit={(v) => axis(loc, a, v)} />
                      </TableCell>
                    ))}
                    <TableCell className="max-sm:p-0!">
                      <div className="flex flex-col items-start gap-1">
                        <CoordinateSourceFlag source={loc.coordinate_source} showAll={showAll} />
                        {loc.geocode?.match_type === "non_exact" && <span className="text-muted-foreground text-[11px]">not exact</span>}
                        {loc.geocode?.zcta && <span className="text-muted-foreground text-[11px]">ZCTA {loc.geocode.zcta}</span>}
                      </div>
                    </TableCell>
                    <TableCell className="max-sm:p-0!" onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-end gap-1">
                        <Button size="icon-sm" aria-label={`Place ${loc.label} on the map`} title="Place on the map" aria-pressed={placing && selected === loc.id} variant={placing && selected === loc.id ? "secondary" : "outline"} onClick={() => { setSelected(loc.id); setPlacing(!(placing && selected === loc.id)) }}>
                          <Crosshair aria-hidden />
                        </Button>
                        {canFind && loc.address && (
                          <Button size="icon-sm" aria-label={`Find ${loc.label} by address`} title="Find by address" variant="outline" disabled={busy} onClick={() => onFind(loc.id, loc.address!)}><Search aria-hidden /></Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {!shown.length && <TableRow><TableCell colSpan={5} className="text-muted-foreground py-8! text-center max-sm:block">{onlyProblems ? "Every stop has a good location." : "No stops."}</TableCell></TableRow>}
              </TableBody>
            </Table>
          <Pager page={page} size={25} count={rows.length} setPage={setPage} />
        </div>
        <div className="h-[360px] border-t-[0.5px] xl:sticky xl:top-14 xl:h-[min(640px,calc(100vh-5rem))] xl:border-t-0 xl:border-l-[0.5px]">
          <CoordinateMap depot={doc.depot} locations={doc.locations} selected={selected} placing={placing} onSelect={select} onPlace={(id, lat, lon) => { onPlace(id, lat, lon); setPlacing(false) }} />
        </div>
      </div>
    </>
  )
}
