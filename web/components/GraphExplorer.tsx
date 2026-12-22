"use client";

import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from "d3-force";
import type { SimulationLinkDatum, SimulationNodeDatum } from "d3-force";
import { useMemo, useRef, useState } from "react";
import { LAYER_COLORS, fmt, layerColor, tokens } from "@/lib/graph";
import type { GEdge, GNode, Kind } from "@/lib/types";

type SimNode = GNode & SimulationNodeDatum;
type SimLink = SimulationLinkDatum<SimNode> & { edge: GEdge };

const KINDS: Kind[] = ["class", "function", "method", "file", "external"];
const W = 1000;
const H = 700;

export default function GraphExplorer({ nodes, edges }: { nodes: GNode[]; edges: GEdge[] }) {
  const relations = useMemo(() => [...new Set(edges.map((e) => e.relation))].sort(), [edges]);
  const [kinds, setKinds] = useState<Set<Kind>>(new Set(["class", "function", "method"]));
  const [rels, setRels] = useState<Set<string>>(new Set(relations.filter((r) => r !== "contains")));
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string | null>("app_auth_service_authservice");
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // Run the force layout once per filter change, synchronously, then draw a still picture.
  const layout = useMemo(() => {
    const vis = nodes.filter((n) => kinds.has(n.kind)).map((n) => ({ ...n })) as SimNode[];
    const ids = new Set(vis.map((n) => n.id));
    const links: SimLink[] = edges
      .filter((e) => rels.has(e.relation) && ids.has(e.source) && ids.has(e.target))
      .map((e) => ({ source: e.source, target: e.target, edge: e }));
    const layers = Object.keys(LAYER_COLORS);
    const anchor = (n: SimNode) => {
      const i = Math.max(0, layers.indexOf(n.layer));
      const a = (i / layers.length) * Math.PI * 2;
      return { x: W / 2 + Math.cos(a) * 260, y: H / 2 + Math.sin(a) * 200 };
    };
    const sim = forceSimulation<SimNode>(vis)
      .force("link", forceLink<SimNode, SimLink>(links).id((d) => d.id).distance(45).strength(0.4))
      .force("charge", forceManyBody().strength(-140))
      .force("center", forceCenter(W / 2, H / 2))
      .force("x", forceX<SimNode>((d) => anchor(d).x).strength(0.08))
      .force("y", forceY<SimNode>((d) => anchor(d).y).strength(0.08))
      .force("collide", forceCollide<SimNode>((d) => radius(d) + 4))
      .stop();
    for (let i = 0; i < 320; i++) sim.tick();
    return { vis, links };
  }, [nodes, edges, kinds, rels]);

  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const sel = selected ? byId.get(selected) : undefined;
  const neighbours = useMemo(() => {
    const s = new Set<string>();
    if (!selected) return s;
    for (const l of layout.links) {
      const a = (l.source as SimNode).id;
      const b = (l.target as SimNode).id;
      if (a === selected) s.add(b);
      if (b === selected) s.add(a);
    }
    return s;
  }, [layout, selected]);

  const q = search.trim().toLowerCase();
  const matches = (n: GNode) => q && (n.label.toLowerCase().includes(q) || n.file.toLowerCase().includes(q));

  const connections = useMemo(() => {
    if (!sel) return [];
    return edges
      .filter((e) => e.source === sel.id || e.target === sel.id)
      .map((e) => {
        const out = e.source === sel.id;
        const other = byId.get(out ? e.target : e.source)!;
        return { e, out, other };
      })
      .sort((a, b) => a.e.relation.localeCompare(b.e.relation));
  }, [sel, edges, byId]);

  const explainText = sel
    ? [
        `Node: ${sel.label}  (${sel.kind}, ${sel.file}:${sel.line}, degree ${sel.degree})`,
        sel.doc,
        ...connections.map(
          ({ e, out, other }) => `${out ? "-->" : "<--"} ${other.label} [${e.relation}] [${e.confidence}] ${e.at}`,
        ),
      ].join("\n")
    : "";

  const toggle = <T,>(set: Set<T>, v: T, fn: (s: Set<T>) => void) => {
    const s = new Set(set);
    if (s.has(v)) s.delete(v);
    else s.add(v);
    fn(s);
  };

  const onWheel = (ev: React.WheelEvent) => {
    const rect = svgRef.current!.getBoundingClientRect();
    const mx = ((ev.clientX - rect.left) / rect.width) * W;
    const my = ((ev.clientY - rect.top) / rect.height) * H;
    const k = Math.min(4, Math.max(0.4, view.k * (ev.deltaY < 0 ? 1.12 : 1 / 1.12)));
    setView({ k, x: mx - ((mx - view.x) * k) / view.k, y: my - ((my - view.y) * k) / view.k });
  };

  return (
    <>
      <div className="toolbar">
        <input
          type="search"
          placeholder="Find a symbol or file…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: 240 }}
        />
        <span className="small muted">Show:</span>
        {KINDS.map((k) => (
          <label key={k}>
            <input type="checkbox" checked={kinds.has(k)} onChange={() => toggle(kinds, k, setKinds)} /> {k}
          </label>
        ))}
        <span className="small muted">Edges:</span>
        {relations.map((r) => (
          <label key={r}>
            <input type="checkbox" checked={rels.has(r)} onChange={() => toggle(rels, r, setRels)} /> {r}
          </label>
        ))}
        <button className="ghost" onClick={() => setView({ x: 0, y: 0, k: 1 })}>Reset view</button>
      </div>

      <div className="explorer">
        <div className="panel canvas">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            onWheel={onWheel}
            onPointerDown={(e) => {
              if ((e.target as Element).tagName === "svg") {
                drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
                (e.target as Element).setPointerCapture(e.pointerId);
              }
            }}
            onPointerMove={(e) => {
              if (!drag.current) return;
              const rect = svgRef.current!.getBoundingClientRect();
              const s = W / rect.width;
              setView((v) => ({ ...v, x: drag.current!.vx + (e.clientX - drag.current!.x) * s, y: drag.current!.vy + (e.clientY - drag.current!.y) * s }));
            }}
            onPointerUp={() => (drag.current = null)}
          >
            <defs>
              <marker id="arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="5" markerHeight="5" orient="auto">
                <path d="M0,0 L10,5 L0,10 z" fill="#9ca3af" />
              </marker>
            </defs>
            <g transform={`translate(${view.x},${view.y}) scale(${view.k})`}>
              {layout.links.map((l, i) => {
                const s = l.source as SimNode;
                const t = l.target as SimNode;
                const hot = selected && (s.id === selected || t.id === selected);
                const dim = selected && !hot;
                const r = radius(t) + 2;
                const dx = t.x! - s.x!;
                const dy = t.y! - s.y!;
                const len = Math.hypot(dx, dy) || 1;
                return (
                  <line
                    key={i}
                    x1={s.x}
                    y1={s.y}
                    x2={t.x! - (dx / len) * r}
                    y2={t.y! - (dy / len) * r}
                    stroke={hot ? "#1c1c1a" : "#c7c7c0"}
                    strokeOpacity={dim ? 0.25 : 0.9}
                    strokeWidth={hot ? 1.6 : 1}
                    strokeDasharray={l.edge.confidence === "INFERRED" ? "4 3" : undefined}
                    markerEnd="url(#arrow)"
                  />
                );
              })}
              {layout.vis.map((n) => {
                const isSel = n.id === selected;
                const near = neighbours.has(n.id);
                const dim = (selected && !isSel && !near) || (q && !matches(n));
                const showLabel = isSel || near || matches(n) || n.degree >= 9;
                return (
                  <g
                    key={n.id}
                    transform={`translate(${n.x},${n.y})`}
                    opacity={dim ? 0.25 : 1}
                    style={{ cursor: "pointer" }}
                    onClick={() => setSelected(isSel ? null : n.id)}
                  >
                    <circle
                      r={radius(n)}
                      fill={layerColor(n.layer)}
                      stroke={isSel ? "#1c1c1a" : "#fff"}
                      strokeWidth={isSel ? 3 : 1.5}
                    />
                    {showLabel && (
                      <text x={radius(n) + 3} y={4} fontSize={11} fill="#1c1c1a" stroke="#fff" strokeWidth={3} paintOrder="stroke">
                        {n.label}
                      </text>
                    )}
                    <title>{`${n.label}\n${n.file}:${n.line}\n${n.doc}`}</title>
                  </g>
                );
              })}
            </g>
          </svg>
          <div className="legend">
            {Object.entries(LAYER_COLORS)
              .filter(([k]) => k !== "other")
              .map(([k, c]) => (
                <span key={k}><span className="dot" style={{ background: c }} />{k}</span>
              ))}
            <span className="muted">— extracted</span>
            <span className="muted">- - inferred</span>
          </div>
        </div>

        <aside className="panel" style={{ maxHeight: 640, overflow: "auto" }}>
          {sel ? (
            <>
              <h3 className="mono">{sel.label}</h3>
              <p className="small">
                <span className="dot" style={{ background: layerColor(sel.layer) }} />
                {sel.kind} · {sel.layer} · <span className="mono">{sel.file}:{sel.line}</span>
              </p>
              {sel.doc && <p className="small muted">{sel.doc}</p>}
              <p className="small callout">
                This node card is about <strong>{fmt(tokens(explainText))} tokens</strong>. Opening{" "}
                <span className="mono">{sel.file.split("/").pop()}</span> plus the files it connects to would cost far
                more. This is what <code>graphify explain</code> gives an agent.
              </p>
              <h3 style={{ marginTop: 14 }}>Connections ({connections.length})</h3>
              {connections.map(({ e, out, other }, i) => (
                <div key={i} className="conn" onClick={() => setSelected(other.id)}>
                  <span className="muted">{out ? "→" : "←"}</span> <span className="mono">{other.label}</span>{" "}
                  <span className="badge">{e.relation}</span>{" "}
                  {e.confidence === "INFERRED" && <span className="badge INFERRED">inferred {e.score}</span>}
                  <div className="muted small mono">{e.at}</div>
                </div>
              ))}
            </>
          ) : (
            <p className="muted">Click a node to see its connections. Scroll to zoom and drag the background to pan.</p>
          )}
        </aside>
      </div>
    </>
  );
}

function radius(n: GNode) {
  return 5 + Math.min(10, Math.sqrt(n.degree) * 1.8);
}
