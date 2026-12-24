import { ChevronRight } from "lucide-react"
import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { CollapsibleTrigger } from "@/components/ui/collapsible"
import { Field as FieldRoot, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "@/components/ui/select"
import { formatCount } from "@/lib/units"

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <FieldRoot className="min-w-0 items-stretch gap-1.5">
      <FieldLabel>{label}</FieldLabel>
      {children}
    </FieldRoot>
  )
}

/** A labelled coss Select over a fixed list of options. */
export function Pick<T extends string>({
  label,
  value,
  items,
  onChange,
}: {
  label: string
  value: T
  items: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <Field label={label}>
      <Select
        value={value}
        items={items}
        onValueChange={next => {
          if (next !== null) onChange(next as T)
        }}
      >
        <SelectTrigger className="w-full min-w-0">
          <SelectValue />
        </SelectTrigger>
        <SelectPopup>
          {items.map(item => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectPopup>
      </Select>
    </Field>
  )
}

/** Previous and next under a paged table. */
export function Pager({ page, size, count, setPage }: { page: number; size: number; count: number; setPage: (page: number) => void }) {
  if (count <= size) return null
  return (
    <div className="flex items-center gap-3 border-t-[0.5px] px-4 py-2.5">
      <Button variant="outline" size="sm" disabled={!page} onClick={() => setPage(page - 1)}>
        Previous
      </Button>
      <Button variant="outline" size="sm" disabled={(page + 1) * size >= count} onClick={() => setPage(page + 1)}>
        Next
      </Button>
      <span className="text-muted-foreground text-sm tabular-nums">
        {formatCount(page * size + 1)}–{formatCount(Math.min((page + 1) * size, count))} of {formatCount(count)}
      </span>
    </div>
  )
}

/** The trigger of a folded group of controls. */
export function Fold({ children }: { children: ReactNode }) {
  return (
    <CollapsibleTrigger className="group focus-visible:ring-ring flex w-fit cursor-pointer items-center gap-1.5 rounded-md text-sm font-medium outline-none focus-visible:ring-2">
      <ChevronRight className="text-muted-foreground size-4 transition-transform group-data-[panel-open]:rotate-90" aria-hidden />
      {children}
    </CollapsibleTrigger>
  )
}

/** An input that commits on blur or Enter. */
export function EditCell({ label, value, onCommit }: { label: string; value: string | number; onCommit: (value: string) => void }) {
  return (
    <Input
      key={String(value)}
      aria-label={label}
      className="min-w-24"
      defaultValue={value}
      // Leaving a cell untouched is not an edit.
      onBlur={e => {
        if (e.target.value !== String(value)) onCommit(e.target.value)
      }}
      onKeyDown={e => {
        if (e.key === "Enter") e.currentTarget.blur()
      }}
    />
  )
}

export function download(name: string, content: string, type = "text/csv") {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement("a")
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}
