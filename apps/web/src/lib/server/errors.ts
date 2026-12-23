import "server-only";
import { scenarioMessage } from "@fillrate/db/scenarios";

import { settingsMessage } from "@/lib/run-defaults";

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly fields: string[] = [], readonly retryAfterS = 0, readonly extra: Record<string, unknown> = {}) {
    super(message);
  }
}

// Store errors that mean "not there" answer 404.
const MISSING: Record<string, string> = {
  version_not_found: "No saved scenario version with this ID.",
  scenario_not_found: "Scenario not found. It may have been deleted.",
};

export function errorResponse(error: unknown) {
  if (error instanceof Error && MISSING[error.message]) error = new ApiError(404, error.message, MISSING[error.message]);
  if (error instanceof ApiError) {
    const headers: Record<string, string> = error.retryAfterS ? { "Retry-After": String(error.retryAfterS) } : {};
    return Response.json({ error: { code: error.code, message: error.message, fields: error.fields, ...error.extra, ...(error.retryAfterS ? { retry_after_s: error.retryAfterS } : {}) } }, { status: error.status, headers });
  }
  const rejected = settingsMessage(error) ?? scenarioMessage(error);
  if (rejected) return Response.json({ error: { code: (error as Error).message.split(":")[0], message: rejected, fields: [] } }, { status: 400 });
  console.error(error);
  return Response.json({ error: { code: "server_error", message: "Something went wrong. The details are in the terminal running Fillrate.", fields: [] } }, { status: 500 });
}
