import { randomUUID } from "node:crypto";
import { parseContract, type ScenarioDocument, type Snapshot } from "@fillrate/contracts";
import { canonical, OPERATOR, type Store } from "./index";

const MAX_ORDERS = 5000;
/** What each check in this file tells the user. Contract errors list the fields that failed. */
const MESSAGES: Record<string, string> = {
  too_many_orders: `A scenario can hold up to ${MAX_ORDERS.toLocaleString("en-US")} orders. Split this one into smaller scenarios.`,
  invalid_scenario_limits: "A scenario needs a name of 1–200 characters and at most 10,000 locations.",
  duplicate_id: "Order, line, location and product IDs must be unique.",
  invalid_order_reference_or_date: "Every order needs a listed location and a valid YYYY-MM-DD date.",
  invalid_product_reference: "An order line names a product that is not in the scenario.",
  invalid_inventory_reference: "The inventory names a product that is not in the scenario.",
  incomplete_coordinate: "A location needs both a latitude and a longitude, or neither.",
  invalid_metadata: "Check the planning date.",
  invalid_author: "Enter a display name (1–100 characters).",
  scenario_too_large: "This scenario is larger than the 8 MB limit.",
};
/** A readable message for a rejected scenario, or null when the error is something else. */
export function scenarioMessage(error: unknown): string | null {
  if (!(error instanceof Error)) return null;
  const contract = "invalid_ScenarioDocument: ";
  if (error.message.startsWith(contract)) return `Some scenario values are missing or not allowed: ${error.message.slice(contract.length, contract.length + 300)}`;
  return Object.hasOwn(MESSAGES, error.message) ? MESSAGES[error.message] : null;
}

export type ScenarioMetadata = { timezone: string; planningDate: string; browserId: string };
export function validateScenario(input: unknown): ScenarioDocument {
  const doc = parseContract("ScenarioDocument", input);
  if (doc.orders.length > MAX_ORDERS) throw new Error("too_many_orders");
  if (!doc.name.trim() || doc.name.length > 200 || doc.locations.length > 10000) throw new Error("invalid_scenario_limits");
  const unique = (ids: string[]) => { if (new Set(ids).size !== ids.length) throw new Error("duplicate_id"); };
  unique(doc.orders.map(x => x.id)); unique(doc.locations.map(x => x.id)); unique(doc.products.map(x => x.id));
  unique(doc.orders.flatMap(x => x.lines.map(l => l.id))); unique(doc.inventory.map(x => x.product_id));
  const products = new Set(doc.products.map(x => x.id)), locations = new Set(doc.locations.map(x => x.id));
  for (const order of doc.orders) {
    if (!locations.has(order.location_id) || !/^\d{4}-\d{2}-\d{2}$/.test(order.order_date) || new Date(order.order_date).toISOString().slice(0, 10) !== order.order_date) throw new Error("invalid_order_reference_or_date");
    for (const line of order.lines) if (!products.has(line.product_id)) throw new Error("invalid_product_reference");
  }
  for (const item of doc.inventory) if (!products.has(item.product_id)) throw new Error("invalid_inventory_reference");
  for (const location of doc.locations) if ((location.lat === null) !== (location.lon === null)) throw new Error("incomplete_coordinate");
  canonical(doc);
  return doc;
}
export function validateMetadata(input: ScenarioMetadata) {
  new Intl.DateTimeFormat("en", { timeZone: input.timezone });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.planningDate) || new Date(input.planningDate).toISOString().slice(0, 10) !== input.planningDate || !input.browserId || input.browserId.length > 200) throw new Error("invalid_metadata");
  return input;
}
/** One owner's scenarios at their latest revision (bundled examples are never listed), with the branches deleting it would also remove. */
export function scenarioList(store: Store, ownerId = OPERATOR) {
  const rows = store.sqlite.prepare(`SELECT s.id, s.name, v.id AS versionId, v.revision, v.author, v.createdAt, json_extract(v.document,'$.document.depot.label') AS depotLabel, (SELECT COUNT(*) FROM json_each(v.document,'$.document.orders')) AS orderCount, (SELECT parentVersionId FROM scenario_versions WHERE scenarioId=s.id AND revision=1) AS branchedFrom FROM scenarios s JOIN scenario_versions v ON v.scenarioId=s.id WHERE s.ownerId=? AND v.revision=(SELECT MAX(revision) FROM scenario_versions WHERE scenarioId=s.id) ORDER BY v.createdAt DESC LIMIT 100`).all(ownerId) as { id: string; name: string; versionId: string; revision: number; author: string; createdAt: number; depotLabel: string | null; branchedFrom: string | null; orderCount: number }[];
  return rows.map(row => ({ ...row, branches: store.withBranches([row.id]).filter(b => b.id !== row.id) }));
}
/** A version of one owner's scenario; another owner's scenario reads as missing. */
export function scenarioVersion(store: Store, scenarioId: string, versionId?: string, ownerId = OPERATOR) {
  if (store.scenarioOwner(scenarioId) !== ownerId) throw new Error("scenario_not_found");
  const row = store.sqlite.prepare(`SELECT * FROM scenario_versions v WHERE scenarioId=? ${versionId ? "AND id=?" : "ORDER BY revision DESC LIMIT 1"}`).get(...(versionId ? [scenarioId, versionId] : [scenarioId])) as { id: string; scenarioId: string; revision: number; parentVersionId: string | null; document: string; author: string; createdAt: number } | undefined;
  if (!row) throw new Error("scenario_not_found");
  const source = store.sqlite.prepare("SELECT source, metadata FROM scenario_sources WHERE versionId=?").get(row.id) as { source: string; metadata: string } | undefined;
  return { ...row, document: JSON.parse(row.document).document as ScenarioDocument, source: source ? JSON.parse(source.source) : null, metadata: source ? JSON.parse(source.metadata) as ScenarioMetadata : null };
}
export function saveScenario(store: Store, input: { document: unknown; author: string; metadata: ScenarioMetadata; source?: unknown; scenarioId?: string; expectedVersionId?: string; branch?: boolean; ownerId?: string }) {
  const ownerId = input.ownerId ?? OPERATOR;
  if (ownerId === "examples" || ownerId === "public") throw new Error("invalid_owner");
  const doc = validateScenario(input.document), metadata = validateMetadata(input.metadata);
  if (!input.author?.trim() || input.author.length > 100) throw new Error("invalid_author");
  const source = canonical(input.source ?? null);
  if (Buffer.byteLength(source) > 8 * 1024 * 1024 || Buffer.byteLength(canonical(doc)) > 8 * 1024 * 1024) throw new Error("scenario_too_large");
  const snapshot = { schema_version: 1, document: doc } as unknown as Snapshot;
  return store.sqlite.transaction(() => {
    let scenarioId = input.scenarioId, versionId: string;
    if (scenarioId && store.scenarioOwner(scenarioId) !== ownerId) throw new Error("scenario_not_found");
    if (scenarioId && input.branch) {
      if (!input.expectedVersionId) throw new Error("version_required");
      scenarioVersion(store, scenarioId, input.expectedVersionId, ownerId);
      scenarioId = randomUUID(); versionId = randomUUID();
      store.sqlite.prepare("INSERT INTO scenarios (id,name,createdAt,ownerId) VALUES (?,?,?,?)").run(scenarioId, doc.name, Date.now(), ownerId);
      store.sqlite.prepare("INSERT INTO scenario_versions (id,scenarioId,revision,schemaVersion,parentVersionId,document,author,createdAt) VALUES (?,?,1,1,?,?,?,?)").run(versionId, scenarioId, input.expectedVersionId, canonical(snapshot), input.author.trim(), Date.now());
    } else if (scenarioId) {
      if (!input.expectedVersionId) throw new Error("version_required");
      versionId = store.saveVersion(scenarioId, input.expectedVersionId, snapshot, input.author.trim());
    } else {
      const created = store.createScenario(doc.name, snapshot, input.author.trim(), Date.now(), ownerId);
      scenarioId = created.scenarioId; versionId = created.versionId;
    }
    store.sqlite.prepare("INSERT INTO scenario_sources (versionId,source,metadata) VALUES (?,?,?)").run(versionId, source, canonical(metadata));
    return { scenarioId, versionId };
  }).immediate();
}
