import { fmt } from "@/lib/graph";

/** Three bars on one shared linear scale: graph answer vs reading the files vs reading everything. */
export default function TokenBars({
  graph,
  targeted,
  all,
}: {
  graph: number;
  targeted: number;
  all: number;
}) {
  const pct = (n: number) => `${Math.max(0.4, (n / all) * 100)}%`;
  return (
    <div className="bars">
      <div className="bar-row">
        <span>Graphify answer</span>
        <div className="bar-track"><div className="bar graph" style={{ width: pct(graph) }} /></div>
        <span className="num">{fmt(graph)}</span>
      </div>
      <div className="bar-row">
        <span>Read the files it needs</span>
        <div className="bar-track"><div className="bar target" style={{ width: pct(targeted) }} /></div>
        <span className="num">{fmt(targeted)}</span>
      </div>
      <div className="bar-row">
        <span>Scan whole project</span>
        <div className="bar-track"><div className="bar all" style={{ width: "100%" }} /></div>
        <span className="num">{fmt(all)}</span>
      </div>
    </div>
  );
}
