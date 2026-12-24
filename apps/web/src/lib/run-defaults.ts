import type { RunSettings } from "@fillrate/contracts"

import { METERS_PER_MILE } from "./shipment-sheet"

// Default run settings for a scenario that did not come with its own (imports in the workbench and the playground).
export type ScenarioRunSettings = Omit<RunSettings, "objective"> & { objective: "trucks_then_distance" | "weighted_distance" | "cost"; preflight: { missing_coordinates: "block" | "warn"; far_from_depot: "block" | "warn"; oversize_stop: "block" | "warn"; approximate_coordinates: "block" | "warn" }; excluded_line_ids: string[]; cost_per_truck_cents: number | null; cost_per_mile_cents: number | null }
export const runDefaults: ScenarioRunSettings = { schema_version: 1, trailer_capacity: 5300, travel_circuity: 1.2, cluster_circuity: 1.2, max_leg_m: 804672, max_cluster_diameter_m: null, cluster_strategy: "kmeans", h3_resolution: 2, inventory_percent: 100, k: null, auto_k_cap: 25, kmeans_seed: 0, kmeans_n_init: 10, max_stops: 500, solver_seed: 0, solver_max_iterations: null, solver_time_limit_s: 10, objective: "trucks_then_distance", weighted_truck_penalty_m: null, preflight: { missing_coordinates: "block", far_from_depot: "block", oversize_stop: "warn", approximate_coordinates: "warn" }, excluded_line_ids: [], cost_per_truck_cents: null, cost_per_mile_cents: null, allocation_strategy: "order_date_then_value", fulfillment_policy: "piece" }

// Number settings, shown in feet, miles and dollars; `scale` converts to the stored integer unit.
type NumberSetting = { name: keyof ScenarioRunSettings; label: string; scale?: number }
export const mainSettings: NumberSetting[] = [
  { name: "trailer_capacity", label: "Trailer length (ft)", scale: 100 },
  { name: "max_leg_m", label: "Longest single drive (miles)", scale: METERS_PER_MILE },
  { name: "k", label: "Areas (blank = automatic)" },
  { name: "inventory_percent", label: "Stock available (%)" },
  { name: "solver_time_limit_s", label: "Time per area (seconds)" },
]
export const costSettings: NumberSetting[] = [
  { name: "cost_per_truck_cents", label: "Cost per shipment ($)", scale: 100 },
  { name: "cost_per_mile_cents", label: "Cost per mile ($)", scale: 100 },
]
export const penaltySettings: NumberSetting[] = [{ name: "weighted_truck_penalty_m", label: "Each shipment counts as (miles)", scale: METERS_PER_MILE }]
// Under "More settings".
export const clusterSettings: NumberSetting[] = [
  { name: "kmeans_seed", label: "Area variation" },
  { name: "h3_resolution", label: "Grid detail (map grid only)" },
  { name: "max_cluster_diameter_m", label: "Widest area (miles; blank = no limit)", scale: METERS_PER_MILE },
  { name: "cluster_circuity", label: "Road-mile factor for area width" },
]
export const solverSettings: NumberSetting[] = [
  { name: "travel_circuity", label: "Road-mile factor" },
  { name: "solver_seed", label: "Route variation" },
  { name: "solver_max_iterations", label: "Search rounds (blank = use the time)" },
]
const hiddenSettings = [...clusterSettings, ...solverSettings]
const numberSettings = [...mainSettings, ...costSettings, ...penaltySettings, ...hiddenSettings]
const shortLabel = (label: string) => label.replace(/ \(.*\)$/, "")

/** How many settings under "More settings" differ from the defaults. */
export const changedHiddenSettings = (s: ScenarioRunSettings) =>
  (["cluster_strategy", "allocation_strategy", "fulfillment_policy", ...hiddenSettings.map(x => x.name)] as const).filter(name => s[name] !== runDefaults[name]).length +
  (Object.keys(runDefaults.preflight) as (keyof ScenarioRunSettings["preflight"])[]).filter(check => s.preflight[check] !== runDefaults.preflight[check]).length +
  (s.excluded_line_ids.length ? 1 : 0)

const REJECTED = "Enter an allowed value for: "
/** Whether a rejected-settings message names something under "More settings". */
export const hiddenSetting = (message: string) =>
  message.startsWith(REJECTED) && message.slice(REJECTED.length, -1).split(", ").some(label => !numberSettings.some(x => !hiddenSettings.includes(x) && shortLabel(x.label) === label))

/** Names the settings a contract error rejects, by their labels in the form; null for any other error. */
export function settingsMessage(error: unknown): string | null {
  if (!(error instanceof Error) || !error.message.startsWith("invalid_RunSettings: ")) return null
  const names = [...new Set([...error.message.matchAll(/data\/(\w+)/g)].map(match => match[1]))]
  const labels = names.map(name => shortLabel(numberSettings.find(setting => setting.name === name)?.label ?? name.replaceAll("_", " ")))
  return labels.length ? `${REJECTED}${labels.join(", ")}.` : "These run settings are not valid."
}
