import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { preflightChecks } from "@/lib/copy"
import { plural } from "@/lib/units"

export type PreflightFinding = {
  check: "missing_coordinates" | "far_from_depot" | "oversize_stop" | "far_via_stop" | "approximate_coordinates"
  action: "block" | "warn"
  location_ids: string[]
  line_ids: string[]
  message: string
}

/** What the checks before a run found, each with the ways to deal with it. */
export function PreflightFindings({
  findings,
  busy,
  onEdit,
  onExclude,
  onWarn,
}: {
  findings: PreflightFinding[]
  busy: boolean
  onEdit: (finding: PreflightFinding) => void
  onExclude: (finding: PreflightFinding) => void
  onWarn: (finding: PreflightFinding) => void
}) {
  return (
    <div className="flex flex-col gap-3" aria-label="Problems found before running">
      {findings.map(finding => (
        <Alert role="group" variant={finding.action === "block" ? "error" : "warning"} key={finding.check}>
          <AlertTitle>{preflightChecks[finding.check].title}</AlertTitle>
          <AlertDescription>
            <p>
              {plural(finding.line_ids.length, "line")} at {plural(finding.location_ids.length, "stop")}.{" "}
              {finding.action === "block" ? "Fix this before running." : "This won’t stop the run."}
            </p>
            {finding.line_ids.length > 0 && (
              <details className="text-xs">
                <summary className="w-fit cursor-pointer">Show lines</summary>
                <p className="mt-1 break-words">
                  {finding.line_ids.slice(0, 30).join(", ")}
                  {finding.line_ids.length > 30 ? "…" : ""}
                </p>
              </details>
            )}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => onEdit(finding)}>
                Edit data
              </Button>
              {finding.action === "block" && finding.line_ids.length > 0 && (
                <Button size="sm" variant="outline" disabled={busy} onClick={() => onExclude(finding)}>
                  Leave these lines out and run
                </Button>
              )}
              {finding.action === "block" && finding.check !== "far_via_stop" && (
                <Button size="sm" variant="outline" onClick={() => onWarn(finding)}>
                  Warn only
                </Button>
              )}
            </div>
          </AlertDescription>
        </Alert>
      ))}
    </div>
  )
}
