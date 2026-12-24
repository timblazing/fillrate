import { expect, test } from "vitest"

import { parseContract } from "@fillrate/contracts"

import { changedHiddenSettings, hiddenSetting, runDefaults, settingsMessage } from "./run-defaults"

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
  expect(rejection({ kmeans_seed: null })).toBe("Enter an allowed value for: Area variation.")
  expect(rejection({ max_leg_m: null, k: 0 })).toBe("Enter an allowed value for: Areas, Longest single drive.")
  expect(settingsMessage(new Error("disk full"))).toBeNull()
})

test("a rejected or changed setting under More settings is noticed", () => {
  expect(hiddenSetting(rejection({ kmeans_seed: null })!)).toBe(true)
  expect(hiddenSetting(rejection({ k: 0 })!)).toBe(false)
  expect(hiddenSetting("Something else, Area variation.")).toBe(false)
  expect(changedHiddenSettings(runDefaults)).toBe(0)
  expect(changedHiddenSettings({ ...runDefaults, k: 8, solver_seed: 1, preflight: { ...runDefaults.preflight, oversize_stop: "block" } })).toBe(2)
})
