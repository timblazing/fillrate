import type { ReactNode } from "react"
import { Tile } from "@/components/app/blocks"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsiblePanel } from "@/components/ui/collapsible"
import { Input } from "@/components/ui/input"
import { changedHiddenSettings, clusterSettings, costSettings, mainSettings, penaltySettings, type ScenarioRunSettings, solverSettings } from "@/lib/run-defaults"
import { plural } from "@/lib/units"
import { Field, Fold, Pick } from "./workbench-ui"

const shown = (value: unknown, scale = 1) => (value == null ? "" : String(scale === 1 ? value : Math.round(((value as number) / scale) * 100) / 100))

const preflightItems = [
  { value: "block" as const, label: "Stop the run" },
  { value: "warn" as const, label: "Warn only" },
]
const strategyItems = [
  { value: "kmeans" as const, label: "By distance, k-means (default)" },
  { value: "h3" as const, label: "Fixed map cells, H3" },
  { value: "none" as const, label: "No clusters (small scenarios only)" },
]
const objectiveItems = [
  { value: "trucks_then_distance" as const, label: "Fewest trucks, then miles" },
  { value: "weighted_distance" as const, label: "Fewest miles" },
  { value: "cost" as const, label: "Lowest cost" },
]
const allocationItems = [
  { value: "order_date_then_value" as const, label: "Oldest order, then value (default)" },
  { value: "first_come" as const, label: "First come" },
  { value: "priority" as const, label: "Priority, then order date" },
  { value: "proportional" as const, label: "Fair share" },
]
const fulfillmentItems = [
  { value: "piece" as const, label: "Allowed (default)" },
  { value: "whole_order" as const, label: "Whole orders only" },
]
const preflightChecks = [
  ["missing_coordinates", "Stops not on the map"],
  ["far_from_depot", "Stops too far to reach"],
  ["oversize_stop", "Stops bigger than one trailer"],
  ["approximate_coordinates", "Stops placed by ZIP code"],
] as const

/** The settings a planner changes, with the rest folded under "More settings". */
export function RunSettingsPanel({
  settings,
  onChange,
  moreOpen,
  onMoreOpen,
}: {
  settings: ScenarioRunSettings
  onChange: (patch: Partial<ScenarioRunSettings>) => void
  moreOpen: boolean
  onMoreOpen: (open: boolean) => void
}) {
  const numbers = (list: typeof mainSettings) =>
    list.map(({ name, label, scale = 1 }) => (
      <Field key={name} label={label}>
        <Input
          type="number"
          min="0"
          step={scale !== 1 || name.includes("circuity") || name === "solver_time_limit_s" ? "any" : "1"}
          value={shown(settings[name], scale)}
          onChange={e => onChange({ [name]: e.target.value === "" ? null : scale === 1 ? Number(e.target.value) : Math.round(Number(e.target.value) * scale) })}
        />
      </Field>
    ))
  const changed = changedHiddenSettings(settings)
  const excluded = settings.excluded_line_ids.length
  return (
    <Tile title="Run settings" bodyClassName="gap-5 p-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {numbers(mainSettings)}
        <Pick label="Aim for" value={settings.objective} items={objectiveItems} onChange={objective => onChange({ objective })} />
        {settings.objective === "cost" && numbers(costSettings)}
        {settings.objective === "weighted_distance" && numbers(penaltySettings)}
      </div>
      <Collapsible open={moreOpen} onOpenChange={onMoreOpen}>
        <Fold>
          More settings
          {changed > 0 && (
            <Badge variant="outline" size="sm">
              {changed} changed
            </Badge>
          )}
        </Fold>
        <CollapsiblePanel className="-mx-1">
          <div className="flex flex-col gap-6 px-1 pt-4 pb-1">
            <Group title="Grouping stops">
              <Pick label="Method" value={settings.cluster_strategy} items={strategyItems} onChange={cluster_strategy => onChange({ cluster_strategy })} />
              {numbers(clusterSettings)}
            </Group>
            <Group title="Building shipments">{numbers(solverSettings)}</Group>
            <Group title="Sharing out stock">
              <Pick label="Who gets it first" value={settings.allocation_strategy} items={allocationItems} onChange={allocation_strategy => onChange({ allocation_strategy })} />
              <Pick label="Partly filled orders" value={settings.fulfillment_policy} items={fulfillmentItems} onChange={fulfillment_policy => onChange({ fulfillment_policy })} />
            </Group>
            <Group title="Checks before a run">
              {preflightChecks.map(([check, label]) => (
                <Pick
                  key={check}
                  label={label}
                  value={settings.preflight[check]}
                  items={preflightItems}
                  onChange={value => onChange({ preflight: { ...settings.preflight, [check]: value } })}
                />
              ))}
            </Group>
            {excluded > 0 && (
              <p className="flex flex-wrap items-center gap-2 text-sm">
                {plural(excluded, "order line")} left out of runs.
                <Button size="xs" variant="outline" onClick={() => onChange({ excluded_line_ids: [] })}>
                  Include again
                </Button>
              </p>
            )}
          </div>
        </CollapsiblePanel>
      </Collapsible>
    </Tile>
  )
}

const grid = "grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-muted-foreground mb-3 text-sm">{title}</legend>
      <div className={grid}>{children}</div>
    </fieldset>
  )
}
