import { expect, test } from "vitest"

import { parseContract } from "@fillrate/contracts"

import { runDefaults, settingsMessage } from "./run-defaults"

const rejection = (settings: object) => {
  try {
    parseContract("RunSettings", { ...runDefaults, ...settings })
  } catch (error) {
    return settingsMessage(error)
  }
  return undefined
}

test("rejected run settings are named by their form labels", () => {
  expect(rejection({})).toBeUndefined()
  expect(rejection({ kmeans_seed: null })).toBe("Enter an allowed value for: Cluster seed.")
  expect(rejection({ max_leg_m: null, k: 0 })).toBe("Enter an allowed value for: Clusters, Maximum leg.")
  expect(settingsMessage(new Error("disk full"))).toBeNull()
})
