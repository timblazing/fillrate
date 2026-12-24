import { useMemo } from "react"
import type { ScenarioDocument } from "@fillrate/contracts"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { EditCell, Pager } from "./workbench-ui"

const PAGE_SIZE = 25
// On a phone each row becomes a small form: two columns of labelled inputs under the order and product.
const rowClass = "max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-3 max-sm:gap-y-2.5 max-sm:px-4 max-sm:py-3"
const cellClass = "max-sm:p-0! max-sm:before:text-subtle-foreground max-sm:before:mb-1 max-sm:before:block max-sm:before:text-xs max-sm:before:content-[attr(data-label)]"
const headCellClass = "max-sm:p-0! font-medium"

/** Parse a nonnegative amount with at most two decimals into integer hundredths. */
function decimal(raw: string) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) throw new Error("Use at most two decimal places.")
  const [whole, fraction = ""] = raw.split(".")
  const n = BigInt(whole) * BigInt(100) + BigInt(fraction.padEnd(2, "0"))
  if (n > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Value is too large.")
  return Number(n)
}

/** The editable order-line and inventory tables, with paging. */
export function DataTables({
  doc,
  tab,
  page,
  setPage,
  changeDocument,
}: {
  doc: ScenarioDocument
  tab: string
  page: number
  setPage: (page: number) => void
  changeDocument: (fn: (draft: ScenarioDocument) => void) => void
}) {
  const lines = useMemo(() => doc.orders.flatMap((order, oi) => order.lines.map((line, li) => ({ order, line, oi, li }))), [doc])
  const count = tab === "orders" ? lines.length : tab === "inventory" ? doc.inventory.length : doc.locations.length
  const headers = tab === "orders" ? ["Order", "Product", "Date", "Pieces", "Value per piece ($)", "Feet per piece"] : ["Product", "Pieces in stock"]
  return (
    <>
      <Table className="max-sm:block">
          <TableHeader className="max-sm:hidden">
            <TableRow>
              {headers.map(h => (
                <TableHead key={h}>{h}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody className="max-sm:block">
            {tab === "orders" &&
              lines.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map(({ order, line, oi, li }) => (
                <TableRow key={line.id} className={rowClass}>
                  <TableCell className={headCellClass}>{order.id}</TableCell>
                  <TableCell className="max-sm:p-0! max-sm:text-right">{line.product_id}</TableCell>
                  <TableCell className={cellClass} data-label={headers[2]}>
                    <EditCell
                      label={`Date ${order.id}`}
                      value={order.order_date}
                      onCommit={value =>
                        changeDocument(d => {
                          d.orders[oi].order_date = value
                        })
                      }
                    />
                  </TableCell>
                  <TableCell className={cellClass} data-label={headers[3]}>
                    <EditCell
                      label={`Pieces ${line.id}`}
                      value={line.ordered_pieces}
                      onCommit={value =>
                        changeDocument(d => {
                          if (!/^\d+$/.test(value)) throw new Error("Pieces must be a nonnegative whole number.")
                          d.orders[oi].lines[li].ordered_pieces = Number(value)
                        })
                      }
                    />
                  </TableCell>
                  <TableCell className={cellClass} data-label={headers[4]}>
                    <EditCell
                      label={`Value ${line.id}`}
                      value={(line.net_value_per_piece_cents / 100).toFixed(2)}
                      onCommit={value =>
                        changeDocument(d => {
                          d.orders[oi].lines[li].net_value_per_piece_cents = decimal(value)
                        })
                      }
                    />
                  </TableCell>
                  <TableCell className={cellClass} data-label={headers[5]}>
                    <EditCell
                      label={`Feet ${line.id}`}
                      value={((line.linear_feet_per_piece ?? doc.products.find(p => p.id === line.product_id)!.linear_feet_per_piece) / 100).toFixed(2)}
                      onCommit={value =>
                        changeDocument(d => {
                          d.orders[oi].lines[li].linear_feet_per_piece = decimal(value)
                        })
                      }
                    />
                  </TableCell>
                </TableRow>
              ))}
            {tab === "inventory" &&
              doc.inventory.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((item, index) => (
                <TableRow key={item.product_id} className="max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-3 max-sm:px-4 max-sm:py-3">
                  <TableCell className={headCellClass}>{item.product_id}</TableCell>
                  <TableCell className="max-sm:w-32 max-sm:p-0!">
                    <EditCell
                      label={`Available ${item.product_id}`}
                      value={item.available_pieces}
                      onCommit={value =>
                        changeDocument(d => {
                          if (!/^\d+$/.test(value)) throw new Error("Stock must be a nonnegative whole number.")
                          d.inventory[page * PAGE_SIZE + index].available_pieces = Number(value)
                        })
                      }
                    />
                  </TableCell>
                </TableRow>
              ))}
          </TableBody>
      </Table>
      <Pager page={page} size={PAGE_SIZE} count={count} setPage={setPage} />
    </>
  )
}
