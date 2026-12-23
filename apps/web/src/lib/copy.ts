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
export const legRule = (max: string) => `No single drive over ${max}, including depot → first stop.`

/** Header note for exports, which keep internal names. */
export const EXPORT_NOTE = "Internal names: load/truck = Shipment in the app; unplanned = Unshipped."

/** The ★ label for non-dominated runs (round two, `r2.compare.star`). Internally still "non-dominated". */
export const BEST_TRADEOFF = "Best trade-off"
export const BEST_TRADEOFF_HINT = "Best trade-off: no other run is as good on all three groups and better on one"

/** Fallback objective copy until both cost rates exist (item 14). */
export const COST_FALLBACK = "Using fewest trucks, then miles until truck and mile costs are set."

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
  { id: "leg-limit", label: "Beyond the leg limit", hint: "No route reaches the stop without a single drive over the run's maximum leg." },
  { id: "did-not-fit", label: "Did not fit on a truck", hint: "A piece is longer than one trailer." },
  { id: "address", label: "Bad or missing address data", hint: "No usable coordinates, or excluded before the run." },
  { id: "other", label: "Other", hint: "Validation failure or solver budget; not proof the stop is impossible." },
]

export const reasonLabel: Record<Reason, string> = {
  stock_shortage: "No stock",
  unreachable: "Beyond the leg limit",
  unreachable_in_partition: "Beyond the leg limit in its cluster",
  oversize_piece: "Piece longer than a trailer",
  excluded_unresolved_coordinates: "No coordinates",
  excluded_by_user: "Excluded by you",
  excluded_with_order: "Order excluded as a whole",
  candidate_invalid: "Failed validation",
  no_valid_candidate: "No valid shipment found",
}

// ---- Preflight checks (item 8) ---------------------------------------------------------------------

export type PreflightCheck = NonNullable<RunSummary["preflight"]>[number]["check"]

export const preflightChecks: Record<PreflightCheck, { title: string; blocking: boolean }> = {
  missing_coordinates: { title: "Addresses with no coordinates", blocking: true },
  far_from_depot: { title: "Stops no route reaches within the leg limit", blocking: true },
  oversize_stop: { title: "A stop larger than one trailer (split across shipments)", blocking: false },
  far_via_stop: { title: "Beyond the leg limit from the depot, reached through another stop", blocking: false },
  approximate_coordinates: { title: "Placed by ZIP code only", blocking: false },
  window_empty: { title: "A time window that ends before it opens", blocking: true },
  window_unreachable: { title: "A time window or horizon no route can meet", blocking: true },
}

// ---- Allocation (spec §8, M5) -------------------------------------------------------------------------

type Allocation = NonNullable<RunSummary["allocation"]>
type AllocationSettings = Pick<RunSummary["settings"], "allocation_strategy" | "fulfillment_policy">

export const allocationStrategyLabel: Record<Allocation["strategy"], string> = {
  order_date_then_value: "Order date, then value",
  first_come: "First come",
  priority: "Priority, then order date",
  proportional: "Fair share (heuristic)",
}

export const fulfillmentPolicyLabel: Record<Allocation["fulfillment_policy"], string> = {
  piece: "Partial lines allowed",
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
    return { title: "Blocked by preflight checks", next: "Open the scenario to fix or exclude the flagged stops, or change the check to a warning, then run again. Running the same version again is blocked the same way.", fixFirst: true }
  if (code === "interrupted")
    return { title: "Interrupted by a restart", next: "The server restarted while this run was in progress. Run again to start it over.", fixFirst: false }
  if (code === "optimizer_unavailable")
    return { title: "Optimizer not running", next: "Start the optimizer service (bun run optimizer), then run again.", fixFirst: false }
  if (code === "run_wall_limit")
    return { title: "Stopped at the run time limit", next: "Lower the solve time per cluster or split the work into more clusters, then run again.", fixFirst: true }
  return { title: "Run failed", next: "Run again to retry with the same version and settings. If it fails the same way, the input or settings need to change.", fixFirst: false }
}

/** One line that tells a run from its neighbours: how stops were grouped, then only the settings changed from the defaults. */
export function runSettingsLine(s: RunSummary["settings"]) {
  const strategy = s.cluster_strategy ?? "kmeans"
  const seeds = [s.kmeans_seed ? `cluster seed ${s.kmeans_seed}` : "", s.solver_seed ? `solver seed ${s.solver_seed}` : ""]
  return [
    strategy === "h3" ? `H3 cells, resolution ${s.h3_resolution}` : strategy === "none" ? "No clusters" : s.k ? plural(s.k, "cluster") : "Automatic clusters",
    s.inventory_percent !== 100 && `${s.inventory_percent}% of stock`,
    s.trailer_capacity !== runDefaults.trailer_capacity && `${formatFeet(s.trailer_capacity, 0)} trailer`,
    s.max_leg_m !== runDefaults.max_leg_m && `${formatMiles(s.max_leg_m / METERS_PER_MILE)} per drive`,
    s.travel_circuity !== runDefaults.travel_circuity && `miles × ${s.travel_circuity}`,
    (s.allocation_strategy ?? runDefaults.allocation_strategy) !== runDefaults.allocation_strategy && allocationStrategyLabel[s.allocation_strategy!],
    s.fulfillment_policy === "whole_order" && fulfillmentPolicyLabel.whole_order,
    s.objective === "cost" ? "Lowest cost" : s.objective === "weighted_distance" ? (s.weighted_truck_penalty_m ? `Fewest miles, each truck counts as ${formatMiles(s.weighted_truck_penalty_m / METERS_PER_MILE)}` : "Fewest miles") : "",
    s.excluded_line_ids?.length ? `${plural(s.excluded_line_ids.length, "line")} excluded` : "",
    ...seeds,
  ].filter(Boolean).join(" · ")
}
