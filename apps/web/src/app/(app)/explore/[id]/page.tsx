import { notFound, redirect } from "next/navigation"

import { Page } from "@/components/app/page"
import { initializeDatabase } from "@/lib/server/database"
import { isImportedVersion } from "@/lib/server/experiments"
import { assertRunRead } from "@/lib/server/access"
import { ApiError, exampleForVersion, runDetail, runScenario } from "@/lib/server/runs"

import { ExplorerView } from "../explorer-view"

export const dynamic = "force-dynamic"

export async function generateMetadata({ params }: PageProps<"/explore/[id]">) {
  const scenario = runScenario(initializeDatabase(), (await params).id)
  return { title: `Area counts${scenario ? ` · ${scenario.name}` : ""} · Fillrate` }
}

export default async function ExplorePage({ params }: PageProps<"/explore/[id]">) {
  const { id } = await params
  const store = initializeDatabase()
  let detail
  try {
    assertRunRead(store, id)
    detail = runDetail(store, id)
  } catch (error) {
    if (error instanceof ApiError && [403, 404].includes(error.status)) notFound()
    throw error
  }
  if (detail.kind !== "explorer") redirect(`/runs/${id}`)
  const versionId = store.runView(id)!.versionId
  const imported = isImportedVersion(store, versionId)
  return (
    <Page>
      <ExplorerView initial={detail} scenario={store.versionScenario(versionId)!.name} imported={imported} example={imported ? null : exampleForVersion(store, versionId)} />
    </Page>
  )
}
