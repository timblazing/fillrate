import "server-only"
import type { RunSettings } from "@fillrate/contracts"
import type { Store } from "@fillrate/db"

import { failureCopy, runSettingsLine } from "@/lib/copy"

import { OWNER } from "./access"

const kList = (settings: Record<string, unknown>) => (Array.isArray(settings.ks) && settings.ks.length ? ` · ${settings.ks.join(" or ")}` : "")

/** The latest runs on bundled examples and saved scenarios, as the Runs page and `GET /api/v1/runs` show them. */
export function runList(store: Store) {
  // Matrix-build jobs from older versions are not runs anymore.
  return store.listRuns(50, OWNER).filter((run) => (run.kind as string) !== "travel_snapshot").map(({ id, kind, status, createdAt, scenario, settings, failure, outcome }) => {
    const explorer = kind === "explorer"
    return {
      id,
      href: `/${explorer ? "explore" : "runs"}/${id}`,
      status,
      created_at: createdAt,
      scenario: scenario.name,
      revision: scenario.revision,
      detail: explorer ? `Area counts${kList(settings)}` : runSettingsLine(settings as unknown as RunSettings),
      failure: status === "failed" ? failureCopy(failure ?? "").title : null,
      outcome: outcome && {
        validity: outcome.validity,
        coverage: outcome.coverage,
        planned_cents: outcome.totals.planned_cents,
        trucks: outcome.totals.trucks,
        fill: outcome.totals.avg_fill ?? null,
        distance_m: outcome.totals.loaded_distance_m,
      },
    }
  })
}

export type RunRow = ReturnType<typeof runList>[number]
