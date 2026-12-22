import "server-only";
import raw from "@/data/knowledge.json";
import type { Knowledge } from "./types";

/** Built by scripts/build_knowledge.py from graphify-out/graph.json. Read on the server only. */
export const knowledge = raw as unknown as Knowledge;
