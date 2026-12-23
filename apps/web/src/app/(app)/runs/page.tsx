import Link from "next/link"

import { Tile } from "@/components/app/blocks"
import { Page, PageHeader } from "@/components/app/page"
import { ExampleSwitch } from "@/components/lab/example-switch"
import { Button } from "@/components/ui/button"
import { initializeDatabase } from "@/lib/server/database"
import { runList } from "@/lib/server/run-list"
import { EXAMPLES, exampleInfo, pageExample } from "@/lib/server/runs"

import { NewExplorer, NewRun } from "./new-run"
import { RunList } from "./run-list"

export const dynamic = "force-dynamic"
export const metadata = { title: "Runs · Fillrate" }

export default async function RunsPage({ searchParams }: PageProps<"/runs">) {
  const { example: exampleParam } = await searchParams
  const runs = runList(initializeDatabase())
  const example = exampleInfo(pageExample(exampleParam))
  // Starting an example stays out of the way: `?example=` opens it.
  const open = exampleParam !== undefined

  return (
    <Page>
      <PageHeader
        title="Runs"
        actions={
          <Button variant="outline" size="sm" aria-expanded={open} render={<Link href={open ? "/runs" : `/runs?example=${example.id}`} scroll={false} />}>
            {open ? "Close" : "Run an example"}
          </Button>
        }
      />

      {open && (
        <Tile title="Run an example">
          <div className="flex flex-col gap-4 p-4">
            <ExampleSwitch examples={Object.values(EXAMPLES).map(exampleInfo)} current={example.id} href={(id) => `/runs?example=${id}`} />
            <NewRun key={example.id} example={example.id} defaultK={example.k ?? 4} />
          </div>
          <div className="flex flex-col gap-3 border-t-[0.5px] p-4">
            <h3 className="text-sm font-medium">k explorer</h3>
            <p className="text-muted-foreground max-w-2xl text-sm text-pretty">Compares ways to group the stops, without building shipments, so you can pick a k that holds up.</p>
            <NewExplorer key={example.id} example={example.id} defaultK={example.k ?? 4} />
          </div>
        </Tile>
      )}

      <RunList key={runs[0]?.id} initial={runs} />
    </Page>
  )
}
