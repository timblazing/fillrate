/** One CSV cell. Text a spreadsheet would run as a formula gets a leading apostrophe, so it stays text. */
export function csvCell(value: string | number | boolean | null | undefined) {
  let text = value == null ? "" : String(value)
  if (/^[=+\-@\t\r]/.test(text) && Number.isNaN(Number(text))) text = `'${text}`
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}
