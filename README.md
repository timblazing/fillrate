<h1 align="center">Fillrate</h1>

<p align="center">Allocate scarce inventory to open orders and build full truckloads.</p>

<p align="center">
  <a href="https://fillrate.blasingame.dev">Website</a> ·
  <a href="#run-it-locally">Run locally</a> ·
  <a href="https://github.com/timblazing/fillrate/issues">Report an issue</a> ·
  <a href="LICENSE">MIT license</a>
</p>

<p align="center"><img src="docs/screenshots/map.png" alt="The playground map for the 2,000-order example: eight delivery clusters around a Memphis depot, with revenue, shipment count and trailer fill per cluster" width="900"></p>

When stock is short and trucks are finite, Fillrate answers three questions for a single depot shipping on 53 ft trailers: **which order lines get the stock, how stops group into delivery areas, and how many full trucks it takes.** Every plan is checked by an independent validator and explains why each line did or didn't ship.

## How a run works

1. **Allocate** available inventory to order lines piece by piece: earliest order date first, then highest value per piece. Lines can be partly filled.
2. **Group** the stops into areas with k-means. Comparing area counts shows whether a grouping holds up from one try to the next.
3. **Build loads** in each area with [PyVRP](https://pyvrp.org/): linear feet as capacity, open routes (no return leg), at most 500 miles per drive, optional delivery time windows. Fewest trucks first, then fewest miles.
4. **Validate and compare.** Revenue, trailer fill, truck count and miles per run, area and shipment, with stops counted once even when an oversize stop is split across trucks; side-by-side comparison across runs.

Distances are straight-line miles × a road-mile factor (default 1.2). Roads never feed the optimizer; opening a shipment draws its road path from the public Valhalla server for display (routing © Valhalla / FOSSGIS, data © OpenStreetMap contributors).

## Screenshots

| | |
|---|---|
| ![Input inspection: stop distribution, available stock against demand, and open orders](docs/screenshots/inputs.png) | ![Shipments with trailer fill, stops, linear feet, loaded miles and value](docs/screenshots/shipments.png) |
| **Inputs.** Where the stops are, how much stock covers demand, and the open orders. | **Shipments.** Every truck with its trailer fill, stops, miles and value. |
| ![Timeline of one shipment along its road path, stop by stop](docs/screenshots/timeline.png) | ![Unshipped lines grouped by reason, with evidence for each](docs/screenshots/unshipped.png) |
| **Timeline.** Step through a shipment's drive, stop by stop, on its road path. | **Unshipped.** Every line that didn't ship, why, and the evidence. |

## Features

- **Import** orders and stock as CSV, GeoJSON points or scenario JSON, or open a bundled example in one click. Once a scenario is open, the import form folds away until you need it. Addresses geocode with the free US Census geocoder, with a labeled ZIP fallback; fix coordinates by hand on a map.
- **Versioned scenarios.** Edit quantities, dates and coordinates in place; each save is a new version, and you can save a copy. Delete the scenarios you no longer need.
- **Checks before a run** flag stops that are not on the map, too far to reach or bigger than one trailer, each set to stop the run or warn.
- **Run inspection.** Area map, per-shipment list and timeline, unshipped lines with reasons, stock use and the exact settings behind the plan.
- **Comparisons.** Run many combinations of area count, variation and settings, and rank the results.
- **Exports.** Printable shipment sheets, JSON, CSV, GeoJSON, and a Python bundle that replays a run with PyVRP.

## Run it locally

Local Fillrate is the full tool: single user, no account, scenarios and runs saved in SQLite. It has no login, so it answers only on the computer running it. Keep real data here.

Requires Node 24, [Bun](https://bun.sh), and [uv](https://docs.astral.sh/uv/) with Python 3.13:

```sh
bun install
(cd services/optimizer && uv sync)
bun run dev                       # terminal 1: http://localhost:3000
bun run optimizer                 # terminal 2: the Python solver service (127.0.0.1:8000)
```

Open http://localhost:3000/scenarios and click **Open lesson, 2,000 orders** to try it.

## Static public site

`bun run build:static` exports the landing page, privacy page and `/playground` as static files in `apps/web/out`, for any static host. [fillrate.blasingame.dev](https://fillrate.blasingame.dev) is this export, built and deployed by Cloudflare Pages on every push to `main`. The playground shows the bundled sample plan only; nothing runs on a server.

The playground sample is a bundled solver result, so viewing it does not run the optimizer. After changing the example, optimizer, or its dependency lock, regenerate it with `cd services/optimizer && uv run python ../../examples/generate-playground.py`. Tests reject stale sample results.

## Limits

Fillrate is a planning and comparison tool, not dispatch, tracking or navigation. Linear feet are a one-dimensional capacity model, not a packing or compliance check. Allocation is an experiment against an inventory snapshot, not a reservation. Shipment counts and miles are the solver's best found values, not proven optimal.

Built with Next.js, SQLite, Python and PyVRP. Contributors and coding agents, see [`AGENTS.md`](AGENTS.md).

## License

[MIT](LICENSE)
