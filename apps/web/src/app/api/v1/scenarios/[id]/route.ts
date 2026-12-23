import { saveScenario, scenarioVersion } from "@fillrate/db/scenarios"
import { OWNER } from "@/lib/server/access"
import { initializeDatabase } from "@/lib/server/database"
import { errorResponse, ApiError } from "@/lib/server/runs"
import { boundedJson } from "@/lib/server/scenarios"
export const dynamic = "force-dynamic"
export async function GET(request: Request, context: RouteContext<"/api/v1/scenarios/[id]">) {
  try { const {id} = await context.params; return Response.json(scenarioVersion(initializeDatabase(), id, new URL(request.url).searchParams.get("version") ?? undefined, OWNER), {headers: {"Cache-Control":"private, no-store"}}) }
  catch (error) { return errorResponse(error) }
}
export async function POST(request: Request, context: RouteContext<"/api/v1/scenarios/[id]">) {
  try {
    const {id} = await context.params; const body = await boundedJson(request); const store = initializeDatabase()
    return Response.json(saveScenario(store, {...body, scenarioId:id, ownerId: OWNER}), {status:201, headers: {"Cache-Control":"private, no-store"}})
  }
  catch (error) { if (error instanceof Error && error.message === "version_conflict") return errorResponse(new ApiError(409, "version_conflict", "This scenario changed. Save your edits as a new branch, or discard them and reload.")); return errorResponse(error) }
}
/** Deletes the scenario with every version, branch, run, sweep and geocoding job made from it. The body lists the `branches` the user confirmed. */
export async function DELETE(request: Request, context: RouteContext<"/api/v1/scenarios/[id]">) {
  try {
    const {id} = await context.params; const body = await boundedJson(request); const store = initializeDatabase()
    const branches: unknown[] = Array.isArray(body?.branches) ? body.branches : []
    if (store.scenarioOwner(id) !== OWNER) throw new ApiError(404, "scenario_not_found", "Scenario not found. It may have been deleted.")
    try { return Response.json({ deleted: store.deleteScenarios([id], [id, ...branches.map(String)]) }, {headers: {"Cache-Control":"private, no-store"}}) }
    catch (error) { if (error instanceof Error && error.message === "active_work") throw new ApiError(409, "active_work", "Cancel this scenario's unfinished runs and geocoding jobs before deleting it."); if (error instanceof Error && error.message === "branches_changed") throw new ApiError(409, "branches_changed", "A new branch was saved from this scenario. Check the branches listed here, then delete again."); throw error }
  } catch (error) { return errorResponse(error) }
}
