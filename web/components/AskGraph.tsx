"use client";

import { useEffect, useMemo, useState } from "react";
import TokenBars from "@/components/TokenBars";
import { fmt, queryGraph, tokens } from "@/lib/graph";
import type { GEdge, GNode, Preset } from "@/lib/types";

const EXAMPLES = [
  "how are refresh tokens stored and rotated",
  "which code touches the products table stock",
  "what happens when payment fails",
  "how is the welcome email sent",
];

export default function AskGraph({
  nodes,
  edges,
  presets,
  fileTokens,
  sourceTokens,
}: {
  nodes: GNode[];
  edges: GEdge[];
  presets: Preset[];
  fileTokens: Record<string, number>;
  sourceTokens: number;
}) {
  const [presetId, setPresetId] = useState(presets[0].id);
  // The page is static HTML, so ?preset=… is read in the browser.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("preset");
    if (wanted && presets.some((p) => p.id === wanted)) setPresetId(wanted);
  }, [presets]);
  const preset = presets.find((p) => p.id === presetId)!;

  const [question, setQuestion] = useState(EXAMPLES[0]);
  const [asked, setAsked] = useState(EXAMPLES[0]);
  const [budget, setBudget] = useState(500);
  const [depth, setDepth] = useState(2);
  const result = useMemo(() => queryGraph(asked, nodes, edges, { budget, depth }), [asked, nodes, edges, budget, depth]);
  const answerTokens = tokens(result.text);
  const readTokens = result.files.reduce((s, f) => s + (fileTokens[f] ?? 0), 0);

  return (
    <>
      <section className="section" style={{ marginTop: 20 }}>
        <h2>Real Graphify CLI answers</h2>
        <p className="sub">
          The build script ran these commands against <code>graphify-out/graph.json</code> and saved their exact output.
        </p>
        <div className="presets" style={{ marginBottom: 14 }}>
          {presets.map((p) => (
            <button key={p.id} className={`chip${p.id === presetId ? " active" : ""}`} onClick={() => setPresetId(p.id)}>
              {p.question}
            </button>
          ))}
        </div>
        <div className="grid cols-2">
          <div>
            <p className="mono small" style={{ marginBottom: 6 }}>$ {preset.command}</p>
            <pre className="out">{preset.answer}</pre>
          </div>
          <div className="panel">
            <h3>Cost of this answer</h3>
            <TokenBars graph={preset.answerTokens} targeted={preset.readMentionedTokens} all={preset.readAllTokens} />
            <p className="small" style={{ marginTop: 12 }}>
              Without the graph, an agent would open {preset.filesMentioned.length} file
              {preset.filesMentioned.length === 1 ? "" : "s"}:
            </p>
            <ul className="small mono" style={{ margin: 0, paddingLeft: 18 }}>
              {preset.filesMentioned.map((f) => (
                <li key={f}>{f} <span className="muted">≈{fmt(fileTokens[f] ?? 0)} tok</span></li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="section">
        <h2>Ask your own question</h2>
        <p className="sub">
          This runs in your browser and works like <code>graphify query</code>. It picks start nodes that match your
          words, walks the graph breadth-first, and stops when the token budget is used up. It reads only the graph.
        </p>
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setAsked(question);
          }}
        >
          <input type="text" value={question} onChange={(e) => setQuestion(e.target.value)} style={{ flex: 1, minWidth: 280 }} />
          <label>
            depth
            <select value={depth} onChange={(e) => setDepth(Number(e.target.value))}>
              {[1, 2, 3].map((d) => <option key={d}>{d}</option>)}
            </select>
          </label>
          <label>
            budget
            <select value={budget} onChange={(e) => setBudget(Number(e.target.value))}>
              {[200, 500, 1000, 2000].map((b) => <option key={b}>{b}</option>)}
            </select>
          </label>
          <button type="submit">Ask the graph</button>
        </form>
        <div className="presets" style={{ marginBottom: 14 }}>
          {EXAMPLES.map((ex) => (
            <button key={ex} className="chip" onClick={() => { setQuestion(ex); setAsked(ex); }}>{ex}</button>
          ))}
        </div>
        <div className="grid cols-2">
          <pre className="out">{result.text}</pre>
          <div className="panel">
            <h3>Cost of this answer</h3>
            <TokenBars graph={answerTokens} targeted={readTokens} all={sourceTokens} />
            <p className="small" style={{ marginTop: 12 }}>
              {result.nodes.length} nodes and {result.edges.length} edges returned
              {result.truncated > 0 && <> ({result.truncated} cut by the budget)</>}. They point into{" "}
              {result.files.length} files. The agent reads only the lines it still needs.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
