import Link from "next/link";
import TokenBars from "@/components/TokenBars";
import { knowledge } from "@/lib/data";
import { fmt } from "@/lib/graph";

export default function Overview() {
  const { meta, presets } = knowledge;
  const graphTotal = presets.reduce((s, p) => s + p.answerTokens, 0);
  const targetTotal = presets.reduce((s, p) => s + p.readMentionedTokens, 0);
  const scanTotal = presets.reduce((s, p) => s + p.readAllTokens, 0);

  return (
    <>
      <h1>Answer questions from the graph, not from the source</h1>
      <p className="lede">
        <a href="https://github.com/Graphify-Labs/graphify">Graphify</a> parsed the synthetic Python project{" "}
        <code>shopapi</code> into a knowledge graph of its classes, functions, imports and calls. An agent asks the graph
        instead of re-reading every file. Each answer is a small subgraph with file:line pointers, so it only opens the
        lines it needs.
      </p>

      <div className="grid cols-4 section">
        <div className="panel stat">
          <div className="value">{meta.files}</div>
          <div className="label">Python files · {fmt(meta.lines)} lines</div>
        </div>
        <div className="panel stat">
          <div className="value">{meta.rawNodes} / {meta.rawEdges}</div>
          <div className="label">nodes / edges in graph.json</div>
        </div>
        <div className="panel stat">
          <div className="value">{meta.buildLlmTokens}</div>
          <div className="label">LLM tokens to build (tree-sitter AST)</div>
        </div>
        <div className="panel stat">
          <div className="value">{fmt(meta.sourceTokens)}</div>
          <div className="label">tokens to read the whole project</div>
        </div>
      </div>

      <div className="section">
        <h2>How the token saving works</h2>
        <div className="grid cols-4" style={{ marginTop: 12 }}>
          <div className="panel">
            <h3>1. Index once</h3>
            <p className="small">
              <code>graphify update .</code> parses every file with tree-sitter. It runs locally, makes no model call and
              writes <code>graphify-out/graph.json</code>.
            </p>
          </div>
          <div className="panel">
            <h3>2. Point the agent at it</h3>
            <p className="small">
              <code>graphify claude install</code> adds rules to <code>CLAUDE.md</code> and a PreToolUse hook. Claude
              checks the graph before it greps or reads a file.
            </p>
          </div>
          <div className="panel">
            <h3>3. Ask small questions</h3>
            <p className="small">
              <code>query</code>, <code>path</code>, <code>explain</code>, <code>callers</code> and <code>importers</code>{" "}
              return a scoped subgraph with file:line pointers. The agent reads only those lines.
            </p>
          </div>
          <div className="panel">
            <h3>4. Keep it fresh</h3>
            <p className="small">
              After a code change, <code>graphify update .</code> re-extracts only the changed files from its SHA256
              cache. That also costs no LLM tokens.
            </p>
          </div>
        </div>
      </div>

      <div className="section">
        <h2>Measured on this project</h2>
        <p className="sub">
          Each row is a real Graphify command run by <code>scripts/build_knowledge.py</code>. Its output size is compared
          with reading the files an agent would need without the graph, and with reading all {meta.files} files. Token
          counts are estimates (characters ÷ 4).
        </p>
        <div className="panel" style={{ marginBottom: 16 }}>
          <div className="grid cols-4">
            <div className="stat">
              <div className="value saving">{fmt(graphTotal)}</div>
              <div className="label">tokens for all {presets.length} answers from the graph</div>
            </div>
            <div className="stat">
              <div className="value">{fmt(targetTotal)}</div>
              <div className="label">reading the needed files ({(targetTotal / graphTotal).toFixed(1)}× more)</div>
            </div>
            <div className="stat">
              <div className="value">{fmt(scanTotal)}</div>
              <div className="label">re-scanning the project each time ({Math.round(scanTotal / graphTotal)}× more)</div>
            </div>
            <div className="stat">
              <div className="value">{fmt(meta.reportTokens)}</div>
              <div className="label">tokens for GRAPH_REPORT.md (architecture overview)</div>
            </div>
          </div>
        </div>

        <div className="grid cols-2">
          {presets.map((p) => (
            <div className="panel" key={p.id}>
              <h3>{p.question}</h3>
              <p className="mono small muted">{p.command}</p>
              <TokenBars graph={p.answerTokens} targeted={p.readMentionedTokens} all={p.readAllTokens} />
              <p className="small" style={{ marginTop: 10, marginBottom: 0 }}>
                <span className="saving">{Math.round(p.readAllTokens / p.answerTokens)}× fewer</span> tokens than a
                full scan, {(p.readMentionedTokens / p.answerTokens).toFixed(1)}× fewer than opening{" "}
                {p.filesMentioned.length} file{p.filesMentioned.length === 1 ? "" : "s"}.{" "}
                <Link href={`/ask?preset=${p.id}`}>See the answer →</Link>
              </p>
            </div>
          ))}
        </div>
        <p className="small muted section" style={{ marginTop: 16 }}>
          This project is small (about {fmt(meta.sourceTokens)} tokens), so one full read is cheap. The saving grows with
          codebase size, because a graph answer stays a few hundred tokens while a full scan grows with every file. It
          also adds up over a session: re-scanning costs the whole project on every question.
        </p>
      </div>
    </>
  );
}
