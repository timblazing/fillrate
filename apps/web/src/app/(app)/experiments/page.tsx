import Link from "next/link"

import { EmptyNote, Tile } from "@/components/app/blocks"
import { Page, PageHeader } from "@/components/app/page"
import { ExampleSwitch } from "@/components/lab/example-switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { initializeDatabase } from "@/lib/server/database"
import { visibleExperiments } from "@/lib/server/experiments"
import { EXAMPLES, exampleInfo, maxSweepRuns, pageExample } from "@/lib/server/runs"

import { SweepBuilder } from "./sweep-builder"

export const dynamic = "force-dynamic"
export const metadata = { title: "Sweeps · Fillrate" }

export default async function ExperimentsPage({ searchParams }: PageProps<"/experiments">) {
  const { k, example: exampleParam } = await searchParams
  const experiments = visibleExperiments(initializeDatabase())
  // Sweeps default to the 2,000-order example: the small example always has an unreachable stop, so it never ranks.
  const example = pageExample(exampleParam)
  const startK = typeof k === "string" && /^\d+$/.test(k) ? Number(k) : (example.settings.k ?? 4)
  return (
    <Page>
      <PageHeader
        title="Sweeps"
        description={
          <>
            A sweep runs the full pipeline once per combination of the values below, up to {maxSweepRuns()} runs, on a bundled synthetic
            scenario. Each run is solved anew, so repeated seeds are independent. Results are ranked only among valid, complete plans made
            under the same assumptions.
          </>
        }
      >
        <ExampleSwitch examples={Object.values(EXAMPLES).map(exampleInfo)} current={example.id} href={(id) => `/experiments?example=${id}`} />
        {example.id === "m1" && <p className="text-warning-foreground text-sm">The small example always leaves one stop unreachable, so its plans are partial and never ranked. Use the 2,000-order example to see Best option, 2nd best and 3rd.</p>}
      </PageHeader>
      <SweepBuilder key={example.id} example={example.id} initialK={startK} limit={maxSweepRuns()} />
      <Tile title="Recent sweeps">
        {experiments.length === 0 ? (
          <EmptyNote>No sweeps yet.</EmptyNote>
        ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sweep</TableHead>
                  <TableHead className="text-right">Runs finished</TableHead>
                  <TableHead className="text-right">Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {experiments.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>
                      <Link href={`/experiments/${e.id}`} className="underline-offset-4 hover:underline">{e.name}</Link>
                      <span className="text-muted-foreground ml-2 font-mono text-xs">{e.id.slice(0, 8)}</span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{e.finished} / {e.runs}</TableCell>
                    <TableCell className="text-muted-foreground text-right text-xs tabular-nums">{new Date(e.createdAt).toISOString().replace("T", " ").slice(0, 19)} UTC</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
        )}
      </Tile>
    </Page>
  )
}
