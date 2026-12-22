import { knowledge } from "@/lib/data";
import { fmt } from "@/lib/graph";

export const metadata = { title: "Graph report · Graphify knowledge graph explorer" };

export default function Report() {
  return (
    <>
      <h1>GRAPH_REPORT.md</h1>
      <p className="lede">
        Graphify wrote this report next to <code>graph.json</code>: god nodes, communities, surprising connections and
        import cycles. It is about {fmt(knowledge.meta.reportTokens)} tokens, compared with{" "}
        {fmt(knowledge.meta.sourceTokens)} for the source. The generated <code>CLAUDE.md</code> tells Claude to read it
        only for broad architecture questions.
      </p>
      <pre className="out section" style={{ maxHeight: "none" }}>{knowledge.report}</pre>
    </>
  );
}
