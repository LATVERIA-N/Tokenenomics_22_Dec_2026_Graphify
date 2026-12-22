import GraphExplorer from "@/components/GraphExplorer";
import { knowledge } from "@/lib/data";

export const metadata = { title: "Graph · Graphify knowledge graph explorer" };

export default function GraphPage() {
  const { graph, meta } = knowledge;
  return (
    <>
      <h1>Knowledge graph</h1>
      <p className="lede">
        {meta.nodes} code nodes and {meta.edges} edges from Graphify {meta.graphifyVersion}. Docstring nodes are folded
        into the symbols they describe. Colour shows the layer. Dashed edges were inferred by Graphify, for example a
        method call resolved through <code>self.repo</code>.
      </p>
      <div className="section" style={{ marginTop: 16 }}>
        <GraphExplorer nodes={graph.nodes} edges={graph.edges} />
      </div>
    </>
  );
}
