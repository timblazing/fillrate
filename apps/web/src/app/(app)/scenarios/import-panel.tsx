import type { ReactNode } from "react"
import type { CsvImportInput, CsvImportPreview, ImportFormat, InventoryColumn, OrderColumn } from "@fillrate/db/imports"
import { Tile } from "@/components/app/blocks"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsiblePanel } from "@/components/ui/collapsible"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { plural } from "@/lib/units"
import { cn } from "@/lib/utils"
import { ReviewNotes, ReviewStats } from "./data-review"
import { Field, Fold, download } from "./workbench-ui"

const orderColumns: OrderColumn[] = [
  "order_id",
  "line_id",
  "order_date",
  "customer_id",
  "location_id",
  "location_label",
  "address",
  "latitude",
  "longitude",
  "product",
  "ordered_pieces",
  "net_value_per_piece",
  "linear_feet_per_piece",
  "priority",
]
const inventoryColumns: InventoryColumn[] = ["product", "available_pieces"]
const templates = {
  orders: `${orderColumns.join(",")}\nO-1,L-1,2026-09-30,ACME,C-1,Customer 1,,35.1,-90.1,SKU-1,10,12.50,1.25,1\nO-2,L-2,2026-09-30,Beta,C-2,Beta Yard,"125 N Main St, Memphis, TN 38103",,,SKU-1,4,12.50,1.25,1\n`,
  inventory: "product,available_pieces\nSKU-1,100\n",
}
// GeoJSON points use the CSV column names as properties; geometry is [longitude, latitude] or null for address-only stops.
const geojsonTemplate = JSON.stringify(
  {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: { type: "Point", coordinates: [-90.1, 35.1] },
        properties: {
          order_id: "O-1",
          line_id: "L-1",
          order_date: "2026-09-30",
          customer_id: "ACME",
          location_id: "C-1",
          location_label: "Customer 1",
          product: "SKU-1",
          ordered_pieces: 10,
          net_value_per_piece: "12.50",
          linear_feet_per_piece: "1.25",
          priority: 1,
        },
      },
      {
        type: "Feature",
        geometry: null,
        properties: {
          order_id: "O-2",
          line_id: "L-2",
          order_date: "2026-09-30",
          customer_id: "Beta",
          location_id: "C-2",
          location_label: "Beta Yard",
          address: "125 N Main St, Memphis, TN 38103",
          product: "SKU-1",
          ordered_pieces: 4,
          net_value_per_piece: "12.50",
          linear_feet_per_piece: "1.25",
          priority: 1,
        },
      },
    ],
  },
  null,
  1,
)
const formats: [ImportFormat, string][] = [
  ["csv", "CSV"],
  ["geojson", "GeoJSON"],
  ["json", "Fillrate file"],
]

/** A file picker, with the text itself folded under it to paste or check. */
function TextSource({
  label,
  accept,
  value,
  limit,
  onRead,
  onError,
}: {
  label: string
  accept: string
  value: string
  limit: number
  onRead: (text: string) => void
  onError: (message: string) => void
}) {
  return (
    <>
      <Input
        aria-label={`${label} file`}
        type="file"
        accept={accept}
        // Choosing the same file again after fixing it must read it again.
        onClick={e => {
          e.currentTarget.value = ""
        }}
        onChange={async e => {
          const file = e.target.files?.[0]
          if (!file) return
          if (file.size > limit) {
            onError(`${label} exceeds ${limit / 1_000_000} MB.`)
            return
          }
          onRead(await file.text())
        }}
      />
      <Collapsible>
        <Fold>Paste or view the text</Fold>
        <CollapsiblePanel className="-mx-1">
          <div className="p-1 pt-3">
            <Textarea
              aria-label={`${label} content`}
              className="[&_textarea]:field-sizing-fixed [&_textarea]:min-h-32 [&_textarea]:font-mono [&_textarea]:text-xs"
              placeholder={`Paste ${label} here`}
              value={value}
              onChange={e => onRead(e.target.value)}
            />
          </div>
        </CollapsiblePanel>
      </Collapsible>
    </>
  )
}

const formatHelp: Record<ImportFormat, string> = {
  csv: "One row per order line, and one per product in stock. Addresses without coordinates can be looked up after saving.",
  geojson: "One point per order line, with the CSV column names as its properties. Leave the geometry empty to use an address. Stock is a CSV.",
  json: "A file saved with Export JSON. It opens exactly as it was.",
}

/** Choose a format, supply the data, check it, then save it as a new scenario. */
export function ImportPanel({
  input,
  depotRaw,
  preview,
  busy,
  depotValid,
  importReady,
  status,
  onChange,
  onDepotRaw,
  onPreview,
  onSave,
  onError,
}: {
  input: CsvImportInput
  depotRaw: { lat: string; lon: string }
  preview: CsvImportPreview | null
  busy: boolean
  depotValid: boolean
  importReady: boolean
  status: ReactNode
  onChange: (patch: Partial<CsvImportInput>) => void
  onDepotRaw: (patch: Partial<{ lat: string; lon: string }>) => void
  onPreview: () => void
  onSave: () => void
  onError: (message: string) => void
}) {
  const format = input.format ?? "csv"
  return (
    <>
    <Tile title="Import orders and stock" actions={
        <ToggleGroup
          aria-label="Import format"
          variant="outline"
          size="sm"
          className="flex-wrap"
          value={[format]}
          onValueChange={next => {
            if (next[0]) onChange({ format: next[0] as ImportFormat })
          }}
        >
          {formats.map(([value, label]) => (
            <ToggleGroupItem key={value} value={value}>
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      } bodyClassName="gap-6 p-4">
      <p className="text-muted-foreground max-w-3xl text-sm text-pretty">{formatHelp[format]}</p>
      {format !== "json" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Scenario name">
            <Input value={input.name} onChange={e => onChange({ name: e.target.value })} />
          </Field>
          <Field label="Depot name">
            <Input
              placeholder="Memphis DC"
              value={input.depot.label}
              onChange={e => onChange({ depot: { ...input.depot, label: e.target.value } })}
            />
          </Field>
          <Field label="Depot latitude">
            <Input
              type="number"
              step="any"
              placeholder="35.1495"
              value={depotRaw.lat}
              onChange={e => {
                onDepotRaw({ lat: e.target.value })
                onChange({ depot: { ...input.depot, lat: e.target.value.trim() === "" ? Number.NaN : Number(e.target.value) } })
              }}
            />
          </Field>
          <Field label="Depot longitude">
            <Input
              type="number"
              step="any"
              placeholder="-90.049"
              value={depotRaw.lon}
              onChange={e => {
                onDepotRaw({ lon: e.target.value })
                onChange({ depot: { ...input.depot, lon: e.target.value.trim() === "" ? Number.NaN : Number(e.target.value) } })
              }}
            />
          </Field>
        </div>
      )}
      {format === "json" ? (
        <TextSource
          label="Scenario JSON"
          accept=".json,application/json"
          value={input.scenarioJson ?? ""}
          limit={10_000_000}
          onRead={text => onChange({ scenarioJson: text })}
          onError={onError}
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {(["orders", "inventory"] as const).map(kind => {
            const geo = kind === "orders" && format === "geojson"
            const field = geo ? "ordersGeojson" : kind === "orders" ? "ordersCsv" : "inventoryCsv"
            return (
              <div className="min-w-0 space-y-3" key={kind}>
                <div className="flex h-8 items-center justify-between">
                  <h3 className="text-sm font-medium">{kind === "orders" ? "Orders" : "Stock"}</h3>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      geo ? download("orders-template.geojson", geojsonTemplate, "application/geo+json") : download(`${kind}-template.csv`, templates[kind])
                    }
                  >
                    Download template
                  </Button>
                </div>
                <TextSource
                  label={geo ? "orders GeoJSON" : `${kind} CSV`}
                  accept={geo ? ".geojson,.json,application/geo+json,application/json" : ".csv,text/csv"}
                  value={input[field] ?? ""}
                  limit={5_000_000}
                  onRead={text => onChange({ [field]: text })}
                  onError={onError}
                />
                {!geo && (
                  <Collapsible>
                    <Fold>My columns have other names</Fold>
                    <CollapsiblePanel className="-mx-1">
                      <div className="grid gap-3 p-1 pt-3 sm:grid-cols-2">
                        {(kind === "orders" ? orderColumns : inventoryColumns).map(column => (
                          <Field key={column} label={column.replaceAll("_", " ")}>
                            <Input
                              placeholder={column}
                              value={(kind === "orders" ? input.orderMapping : input.inventoryMapping)?.[column as never] ?? ""}
                              onChange={e =>
                                onChange(
                                  kind === "orders"
                                    ? { orderMapping: { ...input.orderMapping, [column]: e.target.value || undefined } }
                                    : { inventoryMapping: { ...input.inventoryMapping, [column]: e.target.value || undefined } },
                                )
                              }
                            />
                          </Field>
                        ))}
                      </div>
                    </CollapsiblePanel>
                  </Collapsible>
                )}
              </div>
            )
          })}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" variant={preview?.valid ? "outline" : "default"} disabled={busy || !importReady} onClick={onPreview}>
          Check the data
        </Button>
        {!importReady && (
          <span className="text-muted-foreground text-sm">
            {format === "json" ? "Choose a file first." : depotValid ? "Add the orders and the stock first." : "Enter the depot name, latitude and longitude first."}
          </span>
        )}
      </div>
      {status}
    </Tile>
    {preview && <PreviewResult preview={preview} busy={busy} onSave={onSave} />}
    </>
  )
}

function PreviewResult({ preview, busy, onSave }: { preview: CsvImportPreview; busy: boolean; onSave: () => void }) {
  const issues = [...preview.errors.map(item => ({ item, error: true })), ...preview.warnings.map(item => ({ item, error: false }))]
  const samples = Object.entries(preview.samples).filter(([, rows]) => rows.length > 0)
  return (
    <>
      <Tile
        title={preview.valid ? `${preview.document?.name} is ready to save` : `${plural(preview.errors.length, "problem")} to fix, then check again`}
        actions={
          preview.valid && (
            <Button size="sm" disabled={busy} onClick={onSave}>
              Save scenario
            </Button>
          )
        }
        bodyClassName={cn(!issues.length && "hidden")}
      >
        <ul className="divide-y-[0.5px]">
          {issues.slice(0, 50).map(({ item, error }, i) => (
            <li className="flex items-baseline gap-3 px-4 py-2.5 text-sm" key={i}>
              <Badge variant={error ? "error" : "info"} size="sm">
                {error ? "Fix" : "Note"}
              </Badge>
              <span className="min-w-0 break-words">
                {item.file === "scenario" ? "Scenario" : `${item.file} ${preview.format === "geojson" && item.file === "orders" ? "feature" : "row"} ${item.row}`}
                {item.column ? `, ${item.column}` : ""}: {item.message}
              </span>
            </li>
          ))}
        </ul>
        {issues.length > 50 && <p className="text-muted-foreground border-t-[0.5px] px-4 py-2.5 text-sm">Showing the first 50 of {issues.length}.</p>}
      </Tile>
      {preview.review && <ReviewStats review={preview.review} />}
      {preview.review && <ReviewNotes review={preview.review} />}
      {samples.map(([kind, rows]) => (
        <Tile key={kind} title={`First rows of ${kind === "inventory" ? "stock" : kind}`}>
          <Table>
            <TableHeader>
              <TableRow>
                {Object.keys(rows[0] ?? {}).map(h => (
                  <TableHead key={h}>{h}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, i) => (
                <TableRow key={i}>
                  {Object.entries(row).map(([h, value]) => (
                    <TableCell key={h}>{value}</TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Tile>
      ))}
    </>
  )
}
