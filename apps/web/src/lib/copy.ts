// User-facing wording (spec v1.8 §15, M2 scope items 1, 10 and 15). Code, contracts, database columns
// and exports keep the internal names (`load`, `route`, `truck`, `unplanned`); only labels map here,
// so the UI never scatters its own spelling of them.

import type { RunSummary } from "@fillrate/contracts"

import { runDefaults } from "./run-defaults"
import { METERS_PER_MILE } from "./shipment-sheet"
import { formatFeet, formatMiles, plural } from "./units"

/** One truck with its stops and order lines. The vehicle keeps its name ("trailer fill", "53 ft trailer"). */
export const SHIPMENT = "Shipment"
export const shipments = (n: number) => plural(n, "shipment")
export const shipmentLabel = (index: number) => `${SHIPMENT} ${index}`

/** Pieces that don't go out. Internal: `unplanned`. */
export const UNSHIPPED = "Unshipped"

/** PyVRP's pickup-and-delivery "shipments" (§3, M6), renamed so they never clash with ours. */
export const PICKUP_DELIVERY = "pickup-delivery pairs"

/** The maximum-leg rule, said the same way everywhere (item 15). `max` is the formatted run setting. */
export const legRule = (max: string) => `No single drive over ${max}, counting depot to first stop.`

/** Header note for exports, which keep internal names. */
export const EXPORT_NOTE = "Internal names: load/truck = Shipment in the app; unplanned = Unshipped."

/** The ★ label for non-dominated runs (round two, `r2.compare.star`). Internally still "non-dominated". */
export const BEST_TRADEOFF = "Best trade-off"
export const BEST_TRADEOFF_HINT = "Best trade-off: no other run matches it on every checked measure and beats it on one"

/** Fallback objective copy until both cost rates exist (item 14). */
export const COST_FALLBACK = "Using fewest shipments, then miles until shipment and mile costs are set."

// ---- Unshipped reason groups (item 10) -----------------------------------------------------------

export type UnshippedGroup = "no-stock" | "leg-limit" | "did-not-fit" | "address" | "other"

type Reason = RunSummary["unplanned"][number]["reason"]

export const reasonGroup: Record<Reason, UnshippedGroup> = {
  stock_shortage: "no-stock",
  unreachable: "leg-limit",
  unreachable_in_partition: "leg-limit",
  oversize_piece: "did-not-fit",
  excluded_unresolved_coordinates: "address",
  excluded_by_user: "address",
  excluded_with_order: "address",
  candidate_invalid: "other",
  no_valid_candidate: "other",
}

/** The four groups he recognised, in his order; "Other" appears only when present. */
export const unshippedGroups: { id: UnshippedGroup; label: string; hint: string }[] = [
  { id: "no-stock", label: "No stock", hint: "Other lines took the available pieces, or there were none." },
  { id: "leg-limit", label: "Beyond the drive limit", hint: "No route reaches the stop without one drive longer than the limit." },
  { id: "did-not-fit", label: "Did not fit on a trailer", hint: "A piece is longer than one trailer." },
  { id: "address", label: "Bad or missing address data", hint: "Not on the map, or left out before the run." },
  { id: "other", label: "Other", hint: "Not planned this time; it may still be possible." },
]

export const reasonLabel: Record<Reason, string> = {
  stock_shortage: "No stock",
  unreachable: "Beyond the drive limit",
  unreachable_in_partition: "Beyond the drive limit in its area",
  oversize_piece: "Piece longer than a trailer",
  excluded_unresolved_coordinates: "Not on the map",
  excluded_by_user: "Left out by you",
  excluded_with_order: "Left out with its order",
  candidate_invalid: "Failed the plan check",
  no_valid_candidate: "No valid shipment found",
}

// ---- Preflight checks (item 8) ---------------------------------------------------------------------

export type PreflightCheck = NonNullable<RunSummary["preflight"]>[number]["check"]

export const preflightChecks: Record<PreflightCheck, { title: string; blocking: boolean }> = {
  missing_coordinates: { title: "Stops not on the map", blocking: true },
  far_from_depot: { title: "Stops too far to reach", blocking: true },
  oversize_stop: { title: "Stops bigger than one trailer", blocking: false },
  far_via_stop: { title: "Far stops reached through another stop", blocking: false },
  approximate_coordinates: { title: "Stops placed by ZIP code", blocking: false },
  window_empty: { title: "Time windows that end before they open", blocking: true },
  window_unreachable: { title: "Time windows no route can meet", blocking: true },
}

/** Drops the `snake_case: ` codes the optimizer puts in front of some messages. */
export const plainMessage = (message: string) => message.replace(/\b[a-z]+(?:_[a-z]+)+: /gi, "")

/** A check's result in words. Time-window findings keep their detail; the rest are counts. */
export function preflightMessage(f: NonNullable<RunSummary["preflight"]>[number]) {
  if (f.check === "window_empty" || f.check === "window_unreachable") return plainMessage(f.message)
  return `${plural(f.line_ids.length, "line")} at ${plural(f.location_ids.length, "stop")}.`
}

/** Why a line did not ship, without the optimizer's vocabulary. Stored and exported text is unchanged. */
export function plainEvidence(evidence: string) {
  return plainMessage(evidence)
    .replace(/^Whole-order policy: another line of this order was excluded, so the order is excluded as a whole\.$/, "Whole orders only: another line of this order was left out.")
    .replace(/^Whole-order policy:/, "Whole orders only:")
    .replace("Excluded by the user before this run.", "You left this line out of the run.")
    .replace(/^Location (.*) has no resolved coordinates\.$/, "Stop $1 is not on the map.")
    .replace("No chain of legs ≤ the leg limit reaches this location from the depot", "No route reaches this stop within the drive limit")
    .replace(" inside its cluster; try a different k.", " inside its area; try a different number of areas.")
    .replace("Run budget exhausted before this cluster was solved; not proof of infeasibility.", "The run ran out of time before planning this area. It may still be possible.")
    .replace("The solver raised an error for this cluster:", "Planning this area failed:")
    .replace("PyVRP returned no feasible candidate within its budget", "No plan found in the time allowed")
    .replace("; not proof of infeasibility.", ". It may still be possible.")
    .replace("Validator rejected the candidate:", "The plan check rejected this area:")
}

/** A run's notes, by code. An unknown one shows its message. */
export function diagnosticMessage(d: { code: string; message: string }) {
  const count = /^\d+/.exec(d.message)?.[0]
  if (d.code === "greedy_split" && count) return `${plural(Number(count), "stop")} bigger than one trailer, split across shipments.`
  if (d.code === "auto_limit_reached") return "No automatic number of areas fit the limits, so some areas were split."
  if (d.code === "clustering_ignores_windows") return "Areas ignore time windows, so a window can leave a stop unshipped."
  if (d.code === "lineage_mismatch") return "Shipped pieces don't match allocated pieces."
  if (d.code === "partial_plan") return "At least one area has no checked shipments, so the whole plan is invalid."
  return plainMessage(d.message)
}

// ---- Allocation (spec §8, M5) -------------------------------------------------------------------------

type Allocation = NonNullable<RunSummary["allocation"]>
type AllocationSettings = Pick<RunSummary["settings"], "allocation_strategy" | "fulfillment_policy">

export const allocationStrategyLabel: Record<Allocation["strategy"], string> = {
  order_date_then_value: "Oldest order, then value",
  first_come: "First come",
  priority: "Priority, then order date",
  proportional: "Fair share",
}

export const fulfillmentPolicyLabel: Record<Allocation["fulfillment_policy"], string> = {
  piece: "Partly filled orders allowed",
  whole_order: "Whole orders only",
}

/** One line for a run's allocation settings, e.g. "Priority, then order date · Whole orders only". Runs stored with a removed strategy show its raw name. */
export function allocationSettingsLabel(s: AllocationSettings) {
  const strategy = s.allocation_strategy ?? "order_date_then_value"
  const label = (allocationStrategyLabel as Record<string, string>)[strategy] ?? `${strategy} (no longer supported)`
  return `${label} · ${fulfillmentPolicyLabel[s.fulfillment_policy ?? "piece"]}`
}

// ---- Runs ----------------------------------------------------------------------------------------------

/** Actionable copy for a failed run's code; `fixFirst` means rerunning the same input fails the same way. */
export function failureCopy(code: string): { title: string; next: string; fixFirst: boolean } {
  if (code === "preflight_blocked")
    return { title: "Stopped by the checks before a run", next: "Open the scenario to fix or leave out those stops, or set the check to warn only, then run again.", fixFirst: true }
  if (code === "interrupted")
    return { title: "Interrupted by a restart", next: "The server restarted during this run. Run again to start over.", fixFirst: false }
  if (code === "optimizer_unavailable")
    return { title: "Planning service not running", next: "Start it with `bun run optimizer`, then run again.", fixFirst: false }
  if (code === "run_wall_limit")
    return { title: "Stopped at the run time limit", next: "Lower the time per area or use more areas, then run again.", fixFirst: true }
  if (code === "baseline_ineligible")
    return { title: "Too big to plan without areas", next: "Group the stops into areas, then run again.", fixFirst: true }
  return { title: "Run failed", next: "Run again. If it fails the same way, change the data or settings.", fixFirst: false }
}

/** What went wrong, for the codes whose own message is written for developers. */
export function failureMessage(code: string, message?: unknown) {
  if (code === "optimizer_unavailable" || code === "interrupted") return ""
  if (code === "baseline_ineligible") return "The stops don't fit in one go."
  if (code === "invalid_k" || code === "bad_k") return "That number of areas doesn't work for these stops."
  if (code === "too_many_lines" || code === "too_many_visits") return "This scenario is too large to plan in one run. Split it into smaller ones."
  return plainMessage(String(message ?? "The run could not be planned."))
}

/** One line that tells a run from its neighbours: how stops were grouped, then only the settings changed from the defaults. */
export function runSettingsLine(s: RunSummary["settings"]) {
  const strategy = s.cluster_strategy ?? "kmeans"
  const seeds = [s.kmeans_seed ? variedLabel("kmeans_seed", s.kmeans_seed) : "", s.solver_seed ? variedLabel("solver_seed", s.solver_seed) : ""]
  return [
    strategy === "h3" ? `Fixed map grid, detail ${s.h3_resolution}` : strategy === "none" ? clusterStrategyLabel.none : s.k ? plural(s.k, "area") : "Automatic areas",
    s.inventory_percent !== 100 && `${s.inventory_percent}% of stock`,
    s.trailer_capacity !== runDefaults.trailer_capacity && `${formatFeet(s.trailer_capacity, 0)} trailer`,
    s.max_leg_m !== runDefaults.max_leg_m && `drives up to ${formatMiles(s.max_leg_m / METERS_PER_MILE)}`,
    s.travel_circuity !== runDefaults.travel_circuity && variedLabel("travel_circuity", s.travel_circuity),
    (s.allocation_strategy ?? runDefaults.allocation_strategy) !== runDefaults.allocation_strategy && allocationStrategyLabel[s.allocation_strategy!],
    s.fulfillment_policy === "whole_order" && fulfillmentPolicyLabel.whole_order,
    s.objective === "cost" ? "Lowest cost" : s.objective === "weighted_distance" ? (s.weighted_truck_penalty_m ? `Fewest miles, each shipment counts as ${formatMiles(s.weighted_truck_penalty_m / METERS_PER_MILE)}` : "Fewest miles") : "",
    s.excluded_line_ids?.length ? `${plural(s.excluded_line_ids.length, "line")} left out` : "",
    ...seeds,
  ].filter(Boolean).join(" · ")
}

// ---- Comparisons ---------------------------------------------------------------------------------------

export const clusterStrategyLabel = { kmeans: "By distance", h3: "Fixed map grid", none: "No areas" } as const

/** One setting a comparison varies, in words. */
export function variedLabel(setting: string, value: unknown): string {
  const n = Number(value)
  if (setting === "k") return value == null ? "Automatic areas" : plural(n, "area")
  if (setting === "kmeans_seed") return `area variation ${value}`
  if (setting === "solver_seed") return `route variation ${value}`
  if (setting === "inventory_percent") return `${value}% of stock`
  if (setting === "travel_circuity") return `road-mile factor ${value}`
  if (setting === "max_leg_m") return `drives up to ${formatMiles(n / METERS_PER_MILE)}`
  if (setting === "h3_resolution") return `grid detail ${value}`
  const labels: Record<string, string> = { ...clusterStrategyLabel, ...allocationStrategyLabel, ...fulfillmentPolicyLabel }
  return labels[String(value)] ?? String(value)
}
