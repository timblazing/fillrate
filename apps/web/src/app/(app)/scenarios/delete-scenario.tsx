import { useState } from "react"
import { Trash2 } from "lucide-react"
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import type { Listed } from "./scenario-workbench"

/** The delete button on a saved scenario, with a confirmation that names everything that goes with it. */
export function DeleteScenario({ row, disabled, onRefresh, onDeleted }: { row: Listed; disabled: boolean; onRefresh: () => void; onDeleted: () => void }) {
  const [open, setOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState("")
  async function remove() {
    setDeleting(true)
    setError("")
    try {
      const response = await fetch(`/api/v1/scenarios/${row.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ branches: row.branches.map(b => b.id) }),
      })
      // Already gone (deleted in another tab) is what was asked for.
      if (!response.ok && response.status !== 404) {
        onRefresh()
        throw new Error((await response.json()).error?.message)
      }
      setOpen(false)
      onDeleted()
    } catch (e) {
      setError((e instanceof Error && e.message) || "Could not delete this scenario.")
    } finally {
      setDeleting(false)
    }
  }
  return (
    <AlertDialog
      open={open}
      onOpenChange={next => {
        if (deleting) return
        setOpen(next)
        setError("")
        if (next) onRefresh() // name branches saved in another tab too
      }}
    >
      <AlertDialogTrigger disabled={disabled} render={<Button variant="ghost" size="icon-sm" aria-label={`Delete ${row.name}`} />}>
        <Trash2 aria-hidden />
      </AlertDialogTrigger>
      <AlertDialogPopup>
        <AlertDialogHeader>
          <AlertDialogTitle className="break-words leading-tight">Delete {row.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            Saved {new Date(row.createdAt).toLocaleString()}. Its versions, runs and comparisons are deleted too. This can’t be undone.
          </AlertDialogDescription>
          {row.branches.length > 0 && (
            <div className="text-sm">
              <p>Copies made from it are also deleted:</p>
              <ul className="mt-1 max-h-40 list-inside list-disc overflow-y-auto break-words">
                {row.branches.map(branch => (
                  <li key={branch.id}>{branch.name}</li>
                ))}
              </ul>
            </div>
          )}
          {error && (
            <p role="alert" className="text-destructive-foreground text-sm">
              {error}
            </p>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose disabled={deleting} render={<Button variant="outline" />}>
            Cancel
          </AlertDialogClose>
          <Button variant="destructive" disabled={deleting} onClick={remove}>
            {deleting ? "Deleting…" : "Delete"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  )
}
