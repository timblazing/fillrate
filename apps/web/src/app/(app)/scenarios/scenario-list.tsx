import { Tile } from "@/components/app/blocks"
import { formatWhen, plural } from "@/lib/units"
import { DeleteScenario } from "./delete-scenario"
import type { Listed } from "./scenario-workbench"

/** Saved scenarios, newest first: the row opens one, the button at its end deletes it. */
export function ScenarioList({
  list,
  disabled,
  onOpen,
  onRefresh,
  onDeleted,
}: {
  list: Listed[]
  disabled: boolean
  onOpen: (row: Listed) => void
  onRefresh: () => void
  onDeleted: (row: Listed) => void
}) {
  return (
    <Tile label="Saved scenarios">
      <ul className="divide-y-[0.5px]">
        {list.map(row => (
          <li key={row.id} className="hover:bg-(--row-hover) flex items-center pr-2">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onOpen(row)}
              className="focus-visible:ring-ring flex min-w-0 flex-1 cursor-pointer flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 rounded-lg px-4 py-3 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset disabled:cursor-default"
            >
              <span className="min-w-0 max-w-full truncate font-medium">
                {row.name}
                {row.revision > 1 && <span className="text-subtle-foreground font-normal"> v{row.revision}</span>}
                {row.branchedFrom && <span className="text-subtle-foreground font-normal"> · branch</span>}
              </span>
              <span className="text-subtle-foreground text-xs">
                {plural(row.orderCount ?? 0, "order")} · {row.depotLabel ?? "Depot"} · {formatWhen(row.createdAt)}
              </span>
            </button>
            <DeleteScenario row={row} disabled={disabled} onRefresh={onRefresh} onDeleted={() => onDeleted(row)} />
          </li>
        ))}
      </ul>
    </Tile>
  )
}
