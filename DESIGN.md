---
version: alpha
name: fillrate
description: Truckload planning workbench. Near-black (or near-white) neutral surfaces, hairline edges, small type, one blue accent.
colors:
  # dark / light. The source is apps/web/src/app/globals.css.
  background: "#0c0c0c / #fcfcfc"
  sidebar: "#080808 / #f6f6f6"
  tray: "#151515 / #f3f3f3"
  card: "#0f0f0f / #ffffff"
  field: "#080808 / #ffffff"
  popover: "#151515 / #ffffff"
  muted: "#1e1e1e / #f0f0f0"
  row-hover: "#161616 / #f6f6f6"
  border: "#1c1c1c / #e6e6e6"
  tray-border: "#252525 / #e0e0e0"
  input: "#252525 / #d9d9d9"
  foreground: "#ededed / #171717"
  muted-foreground: "#a4a4a4 / #5f5f5f"
  subtle-foreground: "#8a8a8a / #6b6b6b"
  primary: "#3361ff"
  ring: "#6a9bff / #3361ff"
typography:
  page-title: Mona Sans 21/28, 600
  stat-value: Mona Sans 24/32, 400
  label: Mona Sans 13/20, 400 (`text-sm`)
  detail: Mona Sans 12/16, 400 (`text-xs`)
  code: Geist Mono
rounded:
  control: 8px
  tile: 14px
  tile-body: 10px
---

## Colors

- Use the role tokens; hex values belong only in `globals.css`. Both themes are supported, so a new token needs a dark and a light value with AA text contrast.
- Text steps down by role: `foreground` for titles and values, `muted-foreground` for labels and supporting text, `subtle-foreground` for footnotes and table headers.
- Blue (`primary`) is the only accent: the filled button, checked controls, focus and the one lead bar. One filled button per view.
- Status uses `success`, `warning`, `info` and `destructive`, as text or over a faint tint of the same color. Trailer fill is `warning` under 80%, neutral to 90%, `success` above.
- `route-1` to `route-8` identify clusters on maps, swatches and timelines, and mean nothing else.

## Typography

- 13px is the working size. Weight carries hierarchy: 600 for the page title, 500 for tile titles, buttons and the current nav item, 400 for the rest, stats included.
- Figures that line up in a column use `tabular-nums`; headline numbers don't. Mono is for IDs and code.

## Layout

- A flat sidebar (Scenarios, Runs, Experiments) beside the content. Don't add header buttons that repeat it.
- Every page is one `Page`. Content sits in a `Tile` (a tray around an inset body), headline numbers in a `StatStrip`, maps in a `MapTile`, all from `components/app/blocks.tsx`. Don't nest tiles; inside one, separate groups with a hairline or a `rounded-lg border`.
- Tables run edge to edge in a tile body: a quiet header with no fill, hairline row rules, a row hover, no column dividers.
- The page itself never scrolls sideways on a phone.

## Components

- Primitives in `components/ui` are vendored. Restyle them with tokens first, then with the `data-slot` rules in `globals.css`; never by editing them.
- Printed shipment sheets are black on white in both themes.

## Copy

- Say less: one sentence under a heading at most, each fact once.
