import AskGraph from "@/components/AskGraph";
import { knowledge } from "@/lib/data";

export const metadata = { title: "Ask the graph · Graphify knowledge graph explorer" };

export default function AskPage() {
  const { graph, presets, meta } = knowledge;
  return (
    <>
      <h1>Ask the graph</h1>
      <p className="lede">
        This is what an agent does under the generated <code>CLAUDE.md</code> rules. It asks Graphify first and reads
        source lines only where the answer points.
      </p>
      <AskGraph
        nodes={graph.nodes}
        edges={graph.edges}
        presets={presets}
        fileTokens={meta.fileTokens}
        sourceTokens={meta.sourceTokens}
      />
    </>
  );
}
