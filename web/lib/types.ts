export type Kind = "class" | "function" | "method" | "file" | "external" | "symbol";

export interface GNode {
  id: string;
  label: string;
  short: string;
  kind: Kind;
  layer: string;
  file: string;
  line: string;
  community: number | null;
  communityName: string | null;
  doc: string;
  degree: number;
}

export interface GEdge {
  source: string;
  target: string;
  relation: string;
  confidence: "EXTRACTED" | "INFERRED" | "AMBIGUOUS";
  score: number;
  at: string;
}

export interface NodeRef {
  id: string;
  label: string;
  file: string;
  line: string;
  kind: Kind;
}

export interface CallNode extends NodeRef {
  confidence: string;
  doc: string;
  children: CallNode[];
}

export interface Route extends NodeRef {
  method: string;
  path: string;
  guard: "public" | "user" | "admin";
  doc: string;
  calls: CallNode[];
}

export interface Preset {
  id: string;
  question: string;
  command: string;
  exitCode: number;
  answer: string;
  answerTokens: number;
  filesMentioned: string[];
  readMentionedTokens: number;
  readAllTokens: number;
}

export interface Knowledge {
  meta: {
    project: string;
    graphifyVersion: string;
    builtWith: string;
    buildLlmTokens: number;
    files: number;
    lines: number;
    rawNodes: number;
    rawEdges: number;
    nodes: number;
    edges: number;
    communities: number;
    relations: Record<string, number>;
    confidence: Record<string, number>;
    sourceTokens: number;
    fileTokens: Record<string, number>;
    reportTokens: number;
    graphJsonTokens: number;
  };
  graph: { nodes: GNode[]; edges: GEdge[] };
  important: {
    top: (NodeRef & { degree: number; doc: string; layer: string })[];
    byFile: Record<string, { id: string; label: string; kind: Kind; line: string; doc: string }[]>;
  };
  fileDeps: { files: string[]; deps: { from: string; to: string; symbols: string[] }[] };
  database: {
    models: (NodeRef & { table: string; doc: string })[];
    queries: (NodeRef & { op: string; sql: string; models: string[]; calledBy: string[] })[];
    session: (NodeRef & { doc: string })[];
  };
  api: {
    routes: Route[];
    external: (NodeRef & { method: string; base: string; path: string; calledBy: string[] })[];
  };
  auth: {
    entrypoints: Route[];
    guards: (NodeRef & { doc: string; calls: CallNode[] })[];
    guardedRoutes: Record<string, string[]>;
  };
  presets: Preset[];
  report: string;
  sources: Record<string, string>;
}
