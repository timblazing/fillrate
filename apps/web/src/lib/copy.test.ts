import { expect, test } from "vitest"
import { failureMessage } from "./copy"

// These are the optimizer's own messages (clustering.py, explorer.py).
test("too many areas names the most that fit", () => {
  expect(failureMessage("invalid_k", "k=9 exceeds the 5 distinct locations; choose k ≤ 5")).toBe("These stops can be split into at most 5 areas.")
  expect(failureMessage("bad_k", "k must be between 1 and the 1 distinct locations; got [2, 3].")).toBe("These stops can be split into at most 1 area.")
  expect(failureMessage("bad_k", "No valid k candidates.")).toBe("That number of areas doesn't work for these stops.")
})
