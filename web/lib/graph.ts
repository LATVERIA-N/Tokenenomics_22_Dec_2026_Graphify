import type { GEdge, GNode } from "./types";

/** ≈4 characters per token: the same estimate the Python indexer uses. */
export const tokens = (text: string) => Math.max(1, Math.round(text.length / 4));

export const fmt = (n: number) => n.toLocaleString("en-US");

export const LAYER_COLORS: Record<string, string> = {
  api: "#2563eb",
  auth: "#dc2626",
  services: "#9333ea",
  repositories: "#ea580c",
  db: "#16a34a",
  notifications: "#0891b2",
  utils: "#64748b",
  config: "#ca8a04",
  main: "#db2777",
  external: "#a1a1aa",
  other: "#a1a1aa",
};

export const layerColor = (layer: string) => LAYER_COLORS[layer] ?? "#a1a1aa";

const STOP = new Set(
  "the a an and or of to in on for is are how does do what which who where why with from by into this that it its work works use uses used".split(" "),
);

export interface QueryResult {
  start: GNode[];
  nodes: GNode[];
  edges: GEdge[];
  text: string;
  truncated: number;
  files: string[];
}

/**
 * A small re-implementation of `graphify query`: pick start nodes that match the
 * question, walk the graph breadth-first, and print nodes + edges until the
 * token budget is spent. Only the graph is read — never the source files.
 */
export function queryGraph(
  question: string,
  nodes: GNode[],
  edges: GEdge[],
  opts: { depth?: number; budget?: number } = {},
): QueryResult {
  const depth = opts.depth ?? 2;
  const budget = opts.budget ?? 600;
  const terms = question
    .toLowerCase()
    .split(/[^a-z0-9_]+/)
    .filter((t) => t.length > 2 && !STOP.has(t));
  const byId = new Map(nodes.map((n) => [n.id, n]));

  // File and external nodes link almost everything to everything, so they are not walked.
  const walkable = (n: GNode) => n.kind !== "external" && n.kind !== "file";
  const scored = nodes
    .filter(walkable)
    .map((n) => {
      const label = n.label.toLowerCase();
      const doc = n.doc.toLowerCase();
      let s = 0;
      for (const t of terms) {
        if (label.includes(t)) s += 3;
        if (n.file.toLowerCase().includes(t)) s += 1;
        if (doc.includes(t)) s += 1;
      }
      return { n, s: s + (s > 0 ? n.degree / 100 : 0) };
    })
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s);
  const start = scored.slice(0, 3).map((x) => x.n);

  const adj = new Map<string, GEdge[]>();
  for (const e of edges) {
    if (!adj.has(e.source)) adj.set(e.source, []);
    if (!adj.has(e.target)) adj.set(e.target, []);
    adj.get(e.source)!.push(e);
    adj.get(e.target)!.push(e);
  }

  const level = new Map<string, number>(start.map((n) => [n.id, 0]));
  let frontier = start.map((n) => n.id);
  for (let d = 1; d <= depth; d++) {
    const next: string[] = [];
    for (const id of frontier) {
      for (const e of adj.get(id) ?? []) {
        const other = e.source === id ? e.target : e.source;
        const o = byId.get(other);
        if (!o || !walkable(o) || level.has(other)) continue;
        level.set(other, d);
        next.push(other);
      }
    }
    frontier = next;
  }

  const ordered = [...level.keys()]
    .map((id) => byId.get(id)!)
    .sort((a, b) => level.get(a.id)! - level.get(b.id)! || b.degree - a.degree);

  const header = `Start: ${start.map((n) => n.label).join(", ") || "(no match)"} | BFS depth=${depth} | ${ordered.length} nodes found`;
  const lines: string[] = [header];
  let used = tokens(header);
  const kept: GNode[] = [];
  const nodeBudget = Math.round(budget * 0.6); // keep the rest for the edges between them
  for (const n of ordered) {
    const line = `NODE ${n.label} [src=${n.file} loc=${n.line}]`;
    if (used + tokens(line) > nodeBudget) break;
    lines.push(line);
    used += tokens(line);
    kept.push(n);
  }
  const keptIds = new Set(kept.map((n) => n.id));
  const keptEdges: GEdge[] = [];
  const PRIORITY = ["calls", "uses", "inherits", "method", "references"];
  const rank = (r: string) => (PRIORITY.indexOf(r) + 1 || 99);
  for (const e of [...edges].sort((a, b) => rank(a.relation) - rank(b.relation))) {
    if (!keptIds.has(e.source) || !keptIds.has(e.target) || e.relation === "contains") continue;
    const line = `EDGE ${byId.get(e.source)!.label} --${e.relation} [${e.confidence}]--> ${byId.get(e.target)!.label}`;
    if (used + tokens(line) > budget) break;
    lines.push(line);
    used += tokens(line);
    keptEdges.push(e);
  }
  const truncated = ordered.length - kept.length;
  if (truncated > 0) lines.push(`... (${truncated} more nodes cut by ~${budget}-token budget)`);

  return {
    start,
    nodes: kept,
    edges: keptEdges,
    text: lines.join("\n"),
    truncated,
    files: [...new Set(kept.map((n) => n.file).filter(Boolean))].sort(),
  };
}
