"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import type { RunSettings, ScenarioDocument } from "@fillrate/contracts"
import type { GeocodeCapabilities, GeocodeJob, GeocodeOptions } from "@fillrate/db/geocode"
import type { CsvImportInput, CsvImportPreview } from "@fillrate/db/imports"
import { reviewScenario } from "@fillrate/db/review"
import { isActive } from "@fillrate/db/status"
import { ArrowLeft, Ellipsis, Pencil, Play, Save } from "lucide-react"
import { Tile } from "@/components/app/blocks"
import { PageHeader, PageTitle } from "@/components/app/page"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "@/components/ui/menu"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { hiddenSetting, runDefaults as defaults, type ScenarioRunSettings } from "@/lib/run-defaults"
import { plural } from "@/lib/units"
import { SweepBuilder } from "../experiments/sweep-builder"
import { USE_K_KEY } from "../explore/explorer-view"
import { DataTables } from "./data-tables"
import { CoordinateReview, GeocodePanel, ReviewNotes, ReviewStats } from "./data-review"
import { ImportPanel } from "./import-panel"
import { type PreflightFinding, PreflightFindings } from "./preflight-findings"
import { RunSettingsPanel } from "./run-settings"
import { ScenarioList } from "./scenario-list"
import { EditCell, Field, download } from "./workbench-ui"

type Location = ScenarioDocument["locations"][number]
const round6 = (n: number) => Math.round(n * 1e6) / 1e6
// Local Fillrate is single-user; versions still record an author.
const author = "Local"
/** A correction keeps the location's first non-manual coordinate and its provenance (spec §6). */
function correct(loc: Location, next: Pick<Location, "lat" | "lon" | "coordinate_source" | "geocode">) {
  if (!loc.original && loc.coordinate_source !== "unresolved" && loc.coordinate_source !== "manual") {
    loc.original = { lat: loc.lat, lon: loc.lon, coordinate_source: loc.coordinate_source, geocode: loc.geocode ?? null }
  }
  Object.assign(loc, next)
}
type Saved = { id: string; scenarioId: string; revision: number; parentVersionId: string | null; author: string; document: ScenarioDocument; source: unknown }
export type Listed = {
  id: string
  name: string
  branches: { id: string; name: string }[]
  revision: number
  versionId: string
  branchedFrom: string | null
  createdAt: number
  depotLabel: string | null
  orderCount: number
}
/** Where a message shows: next to the control that caused it. */
type Place = "top" | "import" | "addresses" | "data"

export function ScenarioWorkbench() {
  const router = useRouter()
  const params = useSearchParams()
  const [browserId, setBrowserId] = useState("")
  const [timezone, setTimezone] = useState("America/Chicago")
  const [planningDate, setPlanningDate] = useState("")
  const [list, setList] = useState<Listed[] | null>(null)
  const [saved, setSaved] = useState<Saved | null>(null)
  const [doc, setDoc] = useState<ScenarioDocument | null>(null)
  const [dirty, setDirty] = useState(false)
  const [conflict, setConflict] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ at: Place; text: string }>({ at: "top", text: "" })
  const say = (text: string, at: Place = "top") => setMessage({ at, text })
  const [input, setInput] = useState<CsvImportInput>({
    name: "New scenario",
    depot: { id: "depot", label: "", lat: Number.NaN, lon: Number.NaN },
    ordersCsv: "",
    inventoryCsv: "",
  })
  // The depot is entered per import (no default): raw text keeps a half-typed number from being coerced.
  const [depotRaw, setDepotRaw] = useState({ lat: "", lon: "" })
  const [preview, setPreview] = useState<CsvImportPreview | null>(null)
  const [tab, setTab] = useState("orders")
  const [page, setPage] = useState(0)
  const [settings, setSettings] = useState<ScenarioRunSettings>(defaults)
  const [findings, setFindings] = useState<PreflightFinding[]>([])
  const [sweeping, setSweeping] = useState(false)
  const [capabilities, setCapabilities] = useState<GeocodeCapabilities | null>(null)
  const [geocodeJob, setGeocodeJob] = useState<GeocodeJob | null>(null)
  const [undo, setUndo] = useState<{ label: string; doc: ScenarioDocument }[]>([])
  const [importOpen, setImportOpen] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [addressesOpen, setAddressesOpen] = useState(false)
  const [moreSettings, setMoreSettings] = useState(false)
  // The open scenario is in the address, so Back returns to the list. A run's "Open scenario" link adds &run= to bring its settings.
  const wanted = params.get("scenario")
  const wantedVersion = params.get("version")
  const opening = useRef(false)
  const [linkError, setLinkError] = useState("")
  const [examples, setExamples] = useState<{ id: string; label: string; orders: number }[]>([])
  useEffect(() => {
    fetch("/api/v1/geocode", { cache: "no-store" })
      .then(r => (r.ok ? r.json() : null))
      .then(setCapabilities, () => setCapabilities(null))
  }, [])
  useEffect(() => {
    fetch("/api/v1/scenarios", { cache: "no-store" })
      .then(r => (r.ok ? r.json() : { scenarios: [] }))
      .then(
        data => setList(data.scenarios),
        () => setList([]),
      )
    fetch("/api/v1/examples")
      .then(r => r.json())
      .then(
        data => setExamples(data.examples),
        () => setExamples([]),
      )
  }, [])
  // Poll a geocoding job; when it finishes, open the version it saved.
  useEffect(() => {
    if (!geocodeJob || !isActive(geocodeJob.status)) return
    const timer = window.setTimeout(async () => {
      try {
        const next = await api<GeocodeJob>(`/api/v1/geocode/jobs/${geocodeJob.id}`)
        setGeocodeJob(next)
        if (next.status === "succeeded" && next.resultScenarioId && next.resultVersionId) {
          await load(next.resultScenarioId, next.resultVersionId, { job: true, view: true })
          say(next.branched ? "Saved as a copy, because the scenario changed meanwhile." : "Saved as a new version.", "addresses")
        }
      } catch (e) {
        say(e instanceof Error ? e.message : "Could not check the address lookup.", "addresses")
      }
    }, 1500)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geocodeJob])
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const id = localStorage.getItem("fillrate.browser.v1") ?? crypto.randomUUID()
      localStorage.setItem("fillrate.browser.v1", id)
      setBrowserId(id)
      // "Use N areas" from an imported area comparison carries k and seed here (spec §8a, design review item 12).
      const picked = localStorage.getItem(USE_K_KEY)
      if (picked) {
        localStorage.removeItem(USE_K_KEY)
        const { k, seed } = JSON.parse(picked) as { k: number; seed: number }
        setSettings(previous => ({ ...previous, cluster_strategy: "kmeans", k, kmeans_seed: seed }))
        say(`Set to ${plural(k, "area")} (variation ${seed}). Open the scenario and run it.`)
      }
      setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone)
      const now = new Date()
      setPlanningDate(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`)
    }, 0)
    return () => window.clearTimeout(timeout)
  }, [])
  useEffect(() => {
    if (!wanted || dirty || opening.current) return
    if (saved?.scenarioId === wanted && (!wantedVersion || saved.id === wantedVersion)) return
    opening.current = true
    const run = params.get("run")
    void action(async () => {
      try {
        await load(wanted, wantedVersion ?? undefined)
      } catch (e) {
        setLinkError(e instanceof Error ? e.message : "Could not open this scenario.")
        return
      } finally {
        opening.current = false
      }
      if (!run) return
      const detail = await api<{ settings: RunSettings }>(`/api/v1/runs/${run}`)
      setSettings({ ...defaults, ...(detail.settings as Partial<ScenarioRunSettings>) })
      say("Opened with the settings of that run.")
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, wantedVersion])
  async function api<T>(path: string, body?: unknown, extraHeaders?: Record<string, string>): Promise<T> {
    const response = await fetch(path, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", ...extraHeaders },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    })
    const data = await response.json()
    if (!response.ok) {
      // The conflict notice explains itself, so the request's message is not repeated above it.
      if (data.error?.code === "version_conflict") setConflict(true)
      throw new Error(data.error?.code === "version_conflict" ? "" : (data.error?.message ?? data.message ?? JSON.stringify(data)))
    }
    return data
  }
  const saveRequest = (path: string, body: unknown) => api<{ scenarioId: string; versionId: string }>(path, body)
  async function action(fn: () => Promise<void>, at: Place = "top") {
    setBusy(true)
    say("", at)
    try {
      await fn()
    } catch (e) {
      const text = e instanceof Error ? e.message : "Request failed."
      if (hiddenSetting(text)) setMoreSettings(true)
      say(text, at)
    } finally {
      setBusy(false)
    }
  }
  async function listScenarios() {
    try {
      setList((await api<{ scenarios: Listed[] }>("/api/v1/scenarios")).scenarios)
    } catch {
      setList([])
    }
  }
  async function openExample(id: string) {
    const { scenario, settings: exampleSettings } = await api<{ scenario: ScenarioDocument; settings: Partial<ScenarioRunSettings> }>(
      `/api/v1/examples?id=${id}`,
    )
    const ids = await saveRequest("/api/v1/imports/commit", {
      format: "json",
      scenarioJson: JSON.stringify(scenario),
      name: scenario.name,
      depot: scenario.depot,
      author,
      metadata,
    })
    await load(ids.scenarioId, ids.versionId)
    setSettings({ ...defaults, ...exampleSettings })
    say("Example saved as a new scenario.")
  }
  /** `keep.job` leaves the address lookup showing; `keep.view` is for a new copy of the open scenario (a save or branch). */
  async function load(id: string, version?: string, keep: { job?: boolean; view?: boolean } = {}) {
    void listScenarios()
    const row = await api<Saved>(`/api/v1/scenarios/${id}${version ? `?version=${version}` : ""}`)
    setLinkError("")
    if (window.location.pathname === "/scenarios") {
      const url = `/scenarios?scenario=${id}&version=${row.id}`
      const current = new URLSearchParams(window.location.search)
      if (current.get("scenario") !== id) window.history.pushState(null, "", url)
      else if (current.get("version") !== row.id) window.history.replaceState(null, "", url)
    }
    if (saved?.scenarioId !== id && !keep.view) {
      setSweeping(false)
      setDetailsOpen(false)
      setAddressesOpen(false)
      setTab("orders")
      setSettings(previous => ({ ...previous, excluded_line_ids: [] })) // they name lines of the last scenario
    }
    setSaved(row)
    setDoc(row.document)
    setDirty(false)
    setConflict(false)
    setPage(0)
    setPreview(null)
    setFindings([])
    setUndo([])
    setImportOpen(false)
    if (!keep.job) setGeocodeJob(null)
  }
  /** After a delete: close the open scenario if it, or the scenario it branched from, is gone. */
  function removed(row: Listed) {
    void listScenarios()
    if (saved && [row.id, ...row.branches.map(b => b.id)].includes(saved.scenarioId)) {
      setSaved(null)
      setDoc(null)
      setDirty(false)
      setConflict(false)
      setFindings([])
      setUndo([])
      setSweeping(false)
      setGeocodeJob(null)
    }
    say(`Deleted ${row.name}.`)
  }
  const metadata = { timezone, planningDate, browserId }
  const format = input.format ?? "csv"
  const depotValid =
    input.depot.label.trim() !== "" &&
    depotRaw.lat.trim() !== "" &&
    depotRaw.lon.trim() !== "" &&
    Number.isFinite(input.depot.lat) &&
    Math.abs(input.depot.lat) <= 90 &&
    Number.isFinite(input.depot.lon) &&
    Math.abs(input.depot.lon) <= 180
  const importReady =
    (format === "json" || depotValid) &&
    (format === "json" ? !!input.scenarioJson : !!(format === "geojson" ? input.ordersGeojson : input.ordersCsv) && !!input.inventoryCsv)
  const review = useMemo(() => (doc ? reviewScenario(doc) : null), [doc])
  function changeInput(patch: Partial<CsvImportInput>) {
    setInput(previous => ({ ...previous, ...patch }))
    setPreview(null)
  }
  function changeDocument(fn: (draft: ScenarioDocument) => void, at: Place = "data") {
    if (!doc) return
    const draft = structuredClone(doc)
    try {
      fn(draft)
      setDoc(draft)
      setDirty(true)
      setFindings([])
      say("", at)
    } catch (e) {
      say((e as Error).message, at)
    }
  }
  /** Coordinate edits keep an undo stack of whole documents (at most 50 steps). */
  function editLocation(id: string, label: string, fn: (loc: Location) => void) {
    if (!doc) return
    const draft = structuredClone(doc)
    const loc = draft.locations.find(l => l.id === id)
    if (!loc) return
    fn(loc)
    setUndo(previous => [...previous.slice(-49), { label: `${label} ${loc.label}`, doc }])
    setDoc(draft)
    setDirty(true)
    setFindings([])
  }
  function undoEdit() {
    const last = undo[undo.length - 1]
    if (!last) return
    setDoc(last.doc)
    setUndo(undo.slice(0, -1))
    setDirty(true)
    setFindings([])
    say(`Undid: ${last.label}.`, "data")
  }
  async function findAddress(id: string, address: string) {
    const found = await api<Pick<Location, "lat" | "lon" | "coordinate_source" | "geocode"> & { status?: string }>("/api/v1/geocode/address", {
      address,
      fallback: capabilities?.zcta ? "zcta" : "off",
    })
    if (found.lat === null || found.lon === null) {
      say(`No match for ${address}${found.status ? ` (${found.status.replace("_", " ")})` : ""}. Place it on the map instead.`, "data")
      return
    }
    editLocation(id, "found", loc => correct(loc, found))
    say(found.coordinate_source === "zcta" ? "Placed near the middle of its ZIP code." : "Placed at the matching address.", "data")
  }
  async function startGeocode(options: GeocodeOptions) {
    if (!saved) return
    setGeocodeJob(await api<GeocodeJob>("/api/v1/geocode/jobs", { versionId: saved.id, options, author, metadata }))
  }
  async function save(branch = false) {
    if (!doc || !saved) return
    const half = doc.locations.find(l => (l.lat === null) !== (l.lon === null))
    if (half) throw new Error(`${half.label} has only one coordinate. Enter both or clear both.`)
    const ids = await saveRequest(`/api/v1/scenarios/${saved.scenarioId}`, {
      document: doc,
      author,
      metadata,
      source: saved.source,
      expectedVersionId: saved.id,
      branch,
    })
    await load(ids.scenarioId, ids.versionId, { view: true })
    say(branch ? "Copy saved." : "Version saved.")
  }
  const patchSettings = (patch: Partial<ScenarioRunSettings>) => {
    setSettings(previous => ({ ...previous, ...patch }))
    setFindings([])
    say("")
  }
  async function preflight(candidate = settings) {
    if (!saved) return []
    const result = await api<{ findings: PreflightFinding[] }>("/api/v1/scenarios/preflight", { versionId: saved.id, settings: candidate })
    setFindings(result.findings)
    return result.findings
  }
  async function submit(candidate: ScenarioRunSettings) {
    if (!saved) return
    try {
      const run = await api<{ id: string }>("/api/v1/scenarios/runs", { versionId: saved.id, settings: candidate })
      router.push(`/runs/${run.id}`)
    } catch (error) {
      await preflight(candidate)
      throw error
    }
  }
  async function reviewAndRun(candidate = settings) {
    const checked = await preflight(candidate)
    if (checked.some(finding => finding.action === "block")) {
      say("Not started. Fix the problems below, leave their lines out, or set them to warn only.")
      return
    }
    await submit(candidate)
  }

  const needs =
    settings.objective === "cost" && (settings.cost_per_truck_cents === null || settings.cost_per_mile_cents === null)
      ? "Enter both costs in Run settings to run."
      : settings.objective === "weighted_distance" && settings.weighted_truck_penalty_m === null
        ? "Enter the miles each shipment counts as in Run settings to run."
        : ""
  const blocked = busy || dirty || conflict
  const canFind = !!capabilities?.census || !!capabilities?.zcta
  function showData(next: "orders" | "locations") {
    setTab(next)
    setPage(0)
    document.getElementById("scenario-data")?.scrollIntoView({ behavior: "smooth" })
  }
  const status = (at: Place) => (
    <p role="status" aria-live="polite" className="text-muted-foreground text-sm whitespace-pre-wrap break-words empty:hidden">
      {message.at === at && (busy ? "Working…" : message.text)}
    </p>
  )

  if (!doc || !saved || (!dirty && !wanted)) {
    const empty = list?.length === 0
    const openers = examples.map(example => ({ ...example, open: () => action(() => openExample(example.id)) }))
    return (
      <>
        <div className="flex flex-col gap-3">
          <PageHeader
            title="Scenarios"
            description={empty ? "Import your orders and stock to plan a run, or try an example first." : undefined}
            actions={
              empty ? (
                openers.map(example => (
                  <Button key={example.id} variant="outline" size="sm" disabled={busy} onClick={example.open}>
                    {example.label}
                  </Button>
                ))
              ) : (
                <>
                  <Menu>
                    <MenuTrigger render={<Button variant="outline" size="sm" disabled={busy} />}>Open an example</MenuTrigger>
                    <MenuPopup align="end">
                      {openers.map(example => (
                        <MenuItem key={example.id} onClick={example.open}>
                          {example.label}
                        </MenuItem>
                      ))}
                    </MenuPopup>
                  </Menu>
                  <Button size="sm" variant={importOpen ? "outline" : "default"} aria-expanded={importOpen} onClick={() => setImportOpen(!importOpen)}>
                    {importOpen ? "Close import" : "Import orders"}
                  </Button>
                </>
              )
            }
          />
          {status("top")}
        </div>
        {linkError && (
          <Alert variant="error">
            <AlertDescription className="text-foreground">{linkError}</AlertDescription>
          </Alert>
        )}
        {(empty || importOpen) && (
          <ImportPanel
            input={input}
            depotRaw={depotRaw}
            preview={preview}
            busy={busy}
            depotValid={depotValid}
            importReady={importReady}
            status={status("import")}
            onChange={changeInput}
            onDepotRaw={patch => setDepotRaw(previous => ({ ...previous, ...patch }))}
            onPreview={() => action(async () => setPreview(await api<CsvImportPreview>("/api/v1/imports/preview", input)), "import")}
            onSave={() =>
              action(async () => {
                const ids = await saveRequest("/api/v1/imports/commit", { ...input, author, metadata })
                await load(ids.scenarioId, ids.versionId)
                say("Import saved.")
              }, "import")
            }
            onError={text => say(text, "import")}
          />
        )}
        {!!list?.length && (
          <ScenarioList list={list} disabled={busy} onOpen={row => action(() => load(row.id))} onRefresh={() => void listScenarios()} onDeleted={removed} />
        )}
      </>
    )
  }

  const toReview = review ? review.coordinates.zcta + review.coordinates.unresolved : 0
  return (
    <>
      <div className="flex flex-col gap-3">
        <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
          <div className="flex min-w-0 items-start gap-2">
            <Button
              variant="ghost"
              size="icon-sm"
              className="-ml-1.5"
              aria-label="All scenarios"
              disabled={busy || dirty}
              onClick={() => {
                say("")
                window.history.pushState(null, "", "/scenarios")
              }}
            >
              <ArrowLeft aria-hidden />
            </Button>
            <div className="flex min-w-0 flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <PageTitle className="break-words">{doc.name}</PageTitle>
                {dirty && <Badge variant="warning">Unsaved changes</Badge>}
              </div>
              <p className="text-muted-foreground flex flex-wrap items-center gap-x-1 text-sm">
                {dirty ? `Editing version ${saved.revision}` : `Saved · version ${saved.revision}`} · Ships from {doc.depot.label}
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Edit name and depot"
                  aria-expanded={detailsOpen}
                  onClick={() => setDetailsOpen(!detailsOpen)}
                >
                  <Pencil aria-hidden />
                </Button>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Menu>
              <MenuTrigger render={<Button variant="outline" size="icon-sm" aria-label="More actions" />}>
                <Ellipsis aria-hidden />
              </MenuTrigger>
              <MenuPopup align="end">
                <MenuItem
                  disabled={blocked}
                  onClick={() =>
                    action(async () => {
                      const found = await preflight()
                      say(found.some(f => f.action === "block") ? "These problems would stop a run." : found.length ? "Ready to run, with warnings." : "No problems found. Ready to run.")
                    })
                  }
                >
                  Check without running
                </MenuItem>
                <MenuItem
                  disabled={blocked}
                  onClick={() =>
                    action(async () => {
                      const ks = settings.k ? [settings.k, settings.k + 1] : [1, 2]
                      const run = await api<{ id: string }>("/api/v1/explorer", {
                        versionId: saved.id,
                        base: settings,
                        settings: { ks, selected_k: ks[0] },
                      })
                      router.push(`/explore/${run.id}`)
                    })
                  }
                >
                  Compare area counts
                </MenuItem>
                <MenuItem disabled={blocked} onClick={() => setSweeping(!sweeping)}>
                  {sweeping ? "Close settings comparison" : "Compare settings…"}
                </MenuItem>
                <MenuSeparator />
                {canFind && !review?.geocodable && (
                  <MenuItem disabled={blocked} onClick={() => setAddressesOpen(!addressesOpen)}>
                    {addressesOpen ? "Close address lookup" : "Look up addresses again…"}
                  </MenuItem>
                )}
                <MenuItem disabled={busy} onClick={() => action(() => save(true))}>
                  Save as a copy
                </MenuItem>
                <MenuItem
                  onClick={() =>
                    download(`${doc.name}.json`, JSON.stringify({ document: doc, source: saved.source, versionId: saved.id, metadata }, null, 2), "application/json")
                  }
                >
                  Export JSON
                </MenuItem>
              </MenuPopup>
            </Menu>
            {!conflict && (
              <>
                {dirty && (
                  <Button variant="outline" size="sm" disabled={busy} onClick={() => action(() => load(saved.scenarioId))}>
                    Discard
                  </Button>
                )}
                <Button variant={dirty || sweeping ? "outline" : "default"} size="sm" disabled={blocked || !!needs} onClick={() => action(() => reviewAndRun())}>
                  <Play aria-hidden /> Run
                </Button>
                {dirty && (
                  <Button size="sm" disabled={busy} onClick={() => action(() => save())}>
                    <Save aria-hidden /> Save version
                  </Button>
                )}
              </>
            )}
          </div>
        </header>
        {!conflict && !busy && (dirty || needs) && (
          <p className="text-muted-foreground text-sm">{dirty ? "Save your edits to run them." : needs}</p>
        )}
        {status("top")}
        {conflict && (
          <Alert variant="error">
            <AlertDescription className="text-foreground">
              <p>Someone saved a newer version of this scenario. Keep your edits as a copy, or discard them.</p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" disabled={busy} onClick={() => action(() => save(true))}>
                  Save my edits as a copy
                </Button>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => action(() => load(saved.scenarioId))}>
                  Discard my edits and reload
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        )}
        {findings.length > 0 && (
          <PreflightFindings
            findings={findings}
            busy={busy}
            onEdit={finding => showData(finding.check === "oversize_stop" ? "orders" : "locations")}
            onExclude={finding =>
              action(async () => {
                const candidate = { ...settings, excluded_line_ids: [...new Set([...settings.excluded_line_ids, ...finding.line_ids])] }
                setSettings(candidate)
                await reviewAndRun(candidate)
              })
            }
            onWarn={finding => {
              setSettings(previous => ({ ...previous, preflight: { ...previous.preflight, [finding.check]: "warn" } }))
              setFindings([])
              say("Set to warn only. Run again when you’re ready.")
            }}
          />
        )}
      </div>
      {sweeping && !dirty && !conflict && (
        <SweepBuilder initialK={settings.k ?? 4} limit={25} versionId={saved.id} base={settings} onCreated={id => router.push(`/experiments/${id}`)} />
      )}
      {detailsOpen && (
        <Tile title="Name and depot" bodyClassName="p-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Scenario name">
              <Input
                value={doc.name}
                onChange={e =>
                  changeDocument(d => {
                    d.name = e.target.value
                  }, "top")
                }
              />
            </Field>
            <Field label="Depot name">
              <EditCell
                label="Depot name"
                value={doc.depot.label}
                onCommit={value =>
                  changeDocument(d => {
                    if (!value.trim()) throw new Error("The depot needs a name.")
                    d.depot.label = value.trim()
                  }, "top")
                }
              />
            </Field>
            <Field label="Latitude">
              <EditCell
                label="Depot latitude (loaded)"
                value={doc.depot.lat}
                onCommit={value =>
                  changeDocument(d => {
                    const n = Number(value)
                    if (value.trim() === "" || !Number.isFinite(n) || Math.abs(n) > 90) throw new Error("Depot latitude must be between -90 and 90.")
                    d.depot.lat = round6(n)
                  }, "top")
                }
              />
            </Field>
            <Field label="Longitude">
              <EditCell
                label="Depot longitude (loaded)"
                value={doc.depot.lon}
                onCommit={value =>
                  changeDocument(d => {
                    const n = Number(value)
                    if (value.trim() === "" || !Number.isFinite(n) || Math.abs(n) > 180) throw new Error("Depot longitude must be between -180 and 180.")
                    d.depot.lon = round6(n)
                  }, "top")
                }
              />
            </Field>
          </div>
        </Tile>
      )}
      {review && <ReviewStats review={review} />}
      {review && <ReviewNotes review={review} onShowStops={() => showData("locations")} />}
      {review && canFind && (review.geocodable > 0 || addressesOpen || geocodeJob) && (
        <GeocodePanel
          capabilities={capabilities}
          review={review}
          job={geocodeJob}
          dirty={dirty}
          busy={busy || conflict}
          status={status("addresses")}
          onStart={options => action(() => startGeocode(options), "addresses")}
        />
      )}
      <RunSettingsPanel settings={settings} onChange={patchSettings} moreOpen={moreSettings} onMoreOpen={setMoreSettings} />
      <div id="scenario-data" className="scroll-mt-20">
        <Tile
          title="Data"
          actions={
            <ToggleGroup
              aria-label="Scenario data"
              variant="outline"
              size="sm"
              value={[tab]}
              onValueChange={next => {
                if (next[0]) {
                  setTab(next[0])
                  setPage(0)
                }
              }}
            >
              {(
                [
                  ["orders", "Orders"],
                  ["inventory", "Stock"],
                  ["locations", toReview ? `Stops (${toReview} to review)` : "Stops"],
                ] as const
              ).map(([value, label]) => (
                <ToggleGroupItem key={value} value={value}>
                  {label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          }
        >
          {message.at === "data" && (busy || message.text) && <div className="border-b-[0.5px] px-4 py-2.5">{status("data")}</div>}
          {tab === "locations" ? (
            <CoordinateReview
              doc={doc}
              canFind={canFind}
              busy={busy}
              undoLabel={undo.length ? undo[undo.length - 1].label : null}
              onPlace={(id, lat, lon) =>
                editLocation(id, "placed", loc => correct(loc, { lat: round6(lat), lon: round6(lon), coordinate_source: "manual", geocode: null }))
              }
              onAxis={(id, axis, value) =>
                editLocation(id, "edited", loc => {
                  const next = { lat: loc.lat, lon: loc.lon, [axis]: value }
                  correct(loc, { ...next, coordinate_source: next.lat !== null && next.lon !== null ? "manual" : "unresolved", geocode: null })
                })
              }
              onFind={(id, address) => action(() => findAddress(id, address), "data")}
              onUndo={undoEdit}
              onError={text => say(text, "data")}
            />
          ) : (
            <DataTables doc={doc} tab={tab} page={page} setPage={setPage} changeDocument={changeDocument} />
          )}
        </Tile>
      </div>
    </>
  )
}
