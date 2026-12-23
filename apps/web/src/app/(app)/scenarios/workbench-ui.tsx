import type { ReactNode } from "react"
import { Tile } from "@/components/app/blocks"
import { Field as FieldRoot, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "@/components/ui/select"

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

/** A titled tile whose description opens its body. */
export function Section({
  title,
  description,
  action,
  children,
  className,
}: {
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <Tile title={title} actions={action} className={className} bodyClassName="items-start gap-4 p-4 [&>*:not(button)]:self-stretch">
      {description && <div className="text-muted-foreground text-sm text-pretty">{description}</div>}
      {children}
    </Tile>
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
      onBlur={e => onCommit(e.target.value)}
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
