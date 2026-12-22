import type { CallNode } from "@/lib/types";

/** Renders a call chain that the indexer walked along `calls` edges in the graph. */
export default function CallTree({ calls, root = true }: { calls: CallNode[]; root?: boolean }) {
  if (!calls.length) return root ? <p className="muted small">No outgoing calls in the graph.</p> : null;
  return (
    <ul className={`tree${root ? " root" : ""}`}>
      {calls.map((c) => (
        <li key={c.id}>
          <span className="node">{c.label}</span>{" "}
          {c.confidence === "INFERRED" && <span className="badge INFERRED">inferred</span>}{" "}
          <span className="muted small">
            {c.file}:{c.line}
          </span>
          {c.doc && <div className="muted small">{c.doc}</div>}
          <CallTree calls={c.children} root={false} />
        </li>
      ))}
    </ul>
  );
}
