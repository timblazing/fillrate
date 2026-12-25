import Link from "next/link"

import { EmptyNote, Tile } from "@/components/app/blocks"
import { Page, PageHeader } from "@/components/app/page"
import { ExampleSwitch } from "@/components/lab/example-switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { initializeDatabase } from "@/lib/server/database"
import { visibleExperiments } from "@/lib/server/experiments"
import { EXAMPLES, exampleInfo, maxSweepRuns, pageExample } from "@/lib/server/runs"
import { formatWhen } from "@/lib/units"

import { SweepBuilder } from "./sweep-builder"

export const dynamic = "force-dynamic"
export const metadata = { title: "Comparisons · Fillrate" }

export default async function ExperimentsPage({ searchParams }: PageProps<"/experiments">) {
  const { k, example: exampleParam } = await searchParams
  const experiments = visibleExperiments(initializeDatabase())
  // Comparisons default to the 2,000-order example: the small example always has an unreachable stop, so it never ranks.
  const example = pageExample(exampleParam)
  const startK = typeof k === "string" && /^\d+$/.test(k) ? Number(k) : (example.settings.k ?? 4)
  return (
    <Page>
      <PageHeader
        title="Comparisons"
        description={`Plans a bundled example once for each combination of settings, up to ${maxSweepRuns()} runs.`}
      >
        <ExampleSwitch examples={Object.values(EXAMPLES).map(exampleInfo)} current={example.id} href={(id) => `/experiments?example=${id}`} />
        {example.id === "m1" && <p className="text-warning-foreground text-sm">The small example is never ranked, because one stop is too far to reach.</p>}
      </PageHeader>
      <SweepBuilder key={example.id} example={example.id} initialK={startK} limit={maxSweepRuns()} />
      <Tile title="Recent comparisons">
        {experiments.length === 0 ? (
          <EmptyNote>No comparisons yet.</EmptyNote>
        ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Comparison</TableHead>
                  <TableHead className="text-right">Runs finished</TableHead>
                  <TableHead className="text-right">Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {experiments.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>
                      <Link href={`/experiments/${e.id}`} className="underline-offset-4 hover:underline">{e.name}</Link>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{e.finished} / {e.runs}</TableCell>
                    <TableCell className="text-muted-foreground text-right tabular-nums" suppressHydrationWarning>{formatWhen(e.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
        )}
      </Tile>
    </Page>
  )
}
