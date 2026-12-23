import type { RunSettings } from "@fillrate/contracts"

import { METERS_PER_MILE } from "./shipment-sheet"

// Default run settings for a scenario that did not come with its own (imports in the workbench and the playground).
export type ScenarioRunSettings = Omit<RunSettings, "objective"> & { objective: "trucks_then_distance" | "weighted_distance" | "cost"; preflight: { missing_coordinates: "block" | "warn"; far_from_depot: "block" | "warn"; oversize_stop: "block" | "warn"; approximate_coordinates: "block" | "warn" }; excluded_line_ids: string[]; cost_per_truck_cents: number | null; cost_per_mile_cents: number | null }
export const runDefaults: ScenarioRunSettings = { schema_version: 1, trailer_capacity: 5300, travel_circuity: 1.2, cluster_circuity: 1.2, max_leg_m: 804672, max_cluster_diameter_m: null, cluster_strategy: "kmeans", h3_resolution: 2, inventory_percent: 100, k: null, auto_k_cap: 25, kmeans_seed: 0, kmeans_n_init: 10, max_stops: 500, solver_seed: 0, solver_max_iterations: null, solver_time_limit_s: 10, objective: "trucks_then_distance", weighted_truck_penalty_m: null, preflight: { missing_coordinates: "block", far_from_depot: "block", oversize_stop: "warn", approximate_coordinates: "warn" }, excluded_line_ids: [], cost_per_truck_cents: null, cost_per_mile_cents: null, allocation_strategy: "order_date_then_value", fulfillment_policy: "piece" }

// Number settings, shown in feet, miles and dollars; `scale` converts to the stored integer unit.
export const numberSettings: [keyof ScenarioRunSettings, string, number?][] = [
  ["trailer_capacity", "Trailer capacity (ft)", 100],
  ["max_leg_m", "Maximum leg (miles)", METERS_PER_MILE],
  ["k", "Clusters (blank = auto)"],
  ["kmeans_seed", "Cluster seed"],
  ["solver_seed", "Solver seed"],
  ["solver_time_limit_s", "Time per cluster (seconds)"],
  ["inventory_percent", "Inventory available (%)"],
  ["h3_resolution", "H3 resolution (H3 method)"],
  ["solver_max_iterations", "Iterations (blank = time limit)"],
  ["max_cluster_diameter_m", "Cluster diameter (miles; blank = off)", METERS_PER_MILE],
  ["travel_circuity", "Travel circuity"],
  ["cluster_circuity", "Cluster circuity"],
  ["cost_per_truck_cents", "Cost per truck ($)", 100],
  ["cost_per_mile_cents", "Cost per mile ($)", 100],
]

/** Names the settings a contract error rejects, by their labels in the form; null for any other error. */
export function settingsMessage(error: unknown): string | null {
  if (!(error instanceof Error) || !error.message.startsWith("invalid_RunSettings: ")) return null
  const names = [...new Set([...error.message.matchAll(/data\/(\w+)/g)].map(match => match[1]))]
  const labels = names.map(name => numberSettings.find(([key]) => key === name)?.[1].replace(/ \(.*\)$/, "") ?? name.replaceAll("_", " "))
  return labels.length ? `Enter an allowed value for: ${labels.join(", ")}.` : "These run settings are not valid."
}
