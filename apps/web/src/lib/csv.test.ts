import { expect, test } from "vitest"

import { csvCell } from "./csv"

test("cells are quoted when needed and never start a formula", () => {
  expect([null, 12, -3.5, "-3.5", "O-1", 'a "b", c'].map(csvCell)).toEqual(["", "12", "-3.5", "-3.5", "O-1", '"a ""b"", c"'])
  expect(["=1+1", "@SUM(A1)", "-2+3", "+x", '=HYPERLINK("a","b")'].map(csvCell)).toEqual(["'=1+1", "'@SUM(A1)", "'-2+3", "'+x", `"'=HYPERLINK(""a"",""b"")"`])
})
