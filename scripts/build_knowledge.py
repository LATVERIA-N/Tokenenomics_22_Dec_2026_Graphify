"""Build the knowledge file the Next.js app reads.

1. Runs Graphify on ../shopapi (tree-sitter AST, no LLM, 0 tokens).
2. Runs a set of real Graphify queries and records their output size.
3. Derives the five views (important symbols, file dependencies, database
   interactions, API relationships, authentication flow) from graph.json only.
4. Writes ../web/data/knowledge.json.

Usage (from Graph1/):  .venv/Scripts/python scripts/build_knowledge.py
"""
import json
import os
import re
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROJECT = ROOT / "shopapi"
GRAPH_FILE = PROJECT / "graphify-out" / "graph.json"
OUT_FILE = ROOT / "web" / "data" / "knowledge.json"
GRAPHIFY = ROOT / ".venv" / ("Scripts/graphify.exe" if os.name == "nt" else "bin/graphify")

ENV = {**os.environ, "GRAPHIFY_BACKEND": "none", "PYTHONIOENCODING": "utf-8"}

# Questions an agent might ask, with the Graphify command that answers each one.
PRESETS = [
    {
        "id": "auth-flow",
        "question": "How does login / authentication work?",
        "args": ["query", "how does login authentication work", "--budget", "800"],
        # Files an agent would have to open to answer this without the graph.
        "files": ["app/api/auth_routes.py", "app/auth/service.py", "app/auth/security.py",
                  "app/auth/dependencies.py", "app/repositories/user_repo.py", "app/db/models.py"],
    },
    {
        "id": "authservice",
        "question": "What does AuthService depend on, and who uses it?",
        "args": ["explain", "AuthService"],
        "files": ["app/auth/service.py", "app/api/auth_routes.py", "app/repositories/user_repo.py",
                  "app/notifications/email_client.py"],
    },
    {
        "id": "login-to-jwt",
        "question": "How does POST /auth/login end up creating a JWT?",
        "args": ["path", "app/api/auth_routes.py::login()", "app/auth/security.py::create_access_token()"],
        "files": ["app/api/auth_routes.py", "app/auth/service.py", "app/auth/security.py"],
    },
    {
        "id": "order-to-payment",
        "question": "How does placing an order reach the payment API?",
        "args": ["path", "app/api/order_routes.py::place_order()", "app/services/payment_gateway.py::.charge()"],
        "files": ["app/api/order_routes.py", "app/services/order_service.py", "app/services/payment_gateway.py"],
    },
    {
        "id": "db-session-importers",
        "question": "Which files depend on the database session?",
        "args": ["importers", "app/db/session.py"],
    },
    {
        "id": "verify-password-callers",
        "question": "Who calls verify_password()?",
        "args": ["callers", "verify_password", "--depth", "3"],
    },
    {
        "id": "order-service-outline",
        "question": "What is inside order_service.py?",
        "args": ["outline", "app/services/order_service.py"],
    },
]


def tokens(text: str) -> int:
    """Rough token estimate (≈4 characters per token), the same rule the web app uses."""
    return max(1, round(len(text) / 4))


def run_graphify(args):
    proc = subprocess.run(
        [str(GRAPHIFY), *args], cwd=PROJECT, env=ENV, capture_output=True, text=True, encoding="utf-8"
    )
    out = (proc.stdout or "") + (proc.stderr or "")
    # Drop Graphify's environment notes; they are not part of the answer.
    lines = [l for l in out.splitlines() if not l.startswith("note: rg cross-check")]
    return proc.returncode, "\n".join(lines).strip()


# --------------------------------------------------------------------------- #
# Node classification
# --------------------------------------------------------------------------- #
LAYERS = ["api", "auth", "services", "repositories", "db", "notifications", "utils", "config", "main"]


def layer_of(source_file: str) -> str:
    if not source_file:
        return "external"
    parts = source_file.split("/")
    if len(parts) >= 3 and parts[1] in LAYERS:
        return parts[1]
    stem = Path(source_file).stem
    return stem if stem in LAYERS else "other"


def kind_of(n: dict) -> str:
    label = n.get("label", "")
    if n.get("file_type") == "rationale":
        return "doc"
    if not n.get("source_file"):
        return "external"
    if label.endswith(".py"):
        return "file"
    if n.get("_callable_class"):
        return "class"
    if label.startswith("."):
        return "method"
    if label.endswith("()"):
        return "function"
    return "symbol"


def main():
    if not GRAPHIFY.exists():
        sys.exit(f"Graphify not found at {GRAPHIFY}. Create the venv and `pip install graphifyy` first.")

    print("1/4  graphify update shopapi  (AST only, no LLM)")
    code, out = run_graphify(["update", "."])
    print("     " + out.splitlines()[-3] if out else "")
    if code != 0:
        sys.exit(out)

    g = json.loads(GRAPH_FILE.read_text(encoding="utf-8"))
    raw_nodes = {n["id"]: n for n in g["nodes"]}
    raw_edges = g["links"]

    # Docstrings live in the graph as `rationale` nodes linked by `rationale_for`.
    docs = {}
    for e in raw_edges:
        if e["relation"] == "rationale_for":
            src, tgt = raw_nodes[e["source"]], raw_nodes[e["target"]]
            if src.get("file_type") == "rationale":
                docs.setdefault(tgt["id"], src["label"])
            elif tgt.get("file_type") == "rationale":
                docs.setdefault(src["id"], tgt["label"])

    # Map method -> owning class ("method" edges: class -> method).
    owner = {}
    for e in raw_edges:
        if e["relation"] == "method":
            owner[e["target"]] = e["source"]

    nodes = {}
    for nid, n in raw_nodes.items():
        kind = kind_of(n)
        if kind == "doc":
            continue
        label = n["label"]
        if kind == "method" and nid in owner:
            label = raw_nodes[owner[nid]]["label"] + label
        nodes[nid] = {
            "id": nid,
            "label": label,
            "short": n["label"],
            "kind": kind,
            "layer": layer_of(n.get("source_file", "")),
            "file": n.get("source_file", ""),
            "line": n.get("source_location", ""),
            "community": n.get("community"),
            "communityName": n.get("community_name"),
            "doc": docs.get(nid, ""),
        }

    edges = []
    for e in raw_edges:
        if e["relation"] == "rationale_for" or e["source"] not in nodes or e["target"] not in nodes:
            continue
        edges.append({
            "source": e["source"],
            "target": e["target"],
            "relation": e["relation"],
            "confidence": e.get("confidence", "EXTRACTED"),
            "score": e.get("confidence_score", 1.0),
            "at": f'{e.get("source_file", "")}:{e.get("source_location", "")}',
        })

    semantic = [e for e in edges if e["relation"] not in ("contains", "method")]
    degree = Counter()
    for e in edges:
        degree[e["source"]] += 1
        degree[e["target"]] += 1
    for nid in nodes:
        nodes[nid]["degree"] = degree[nid]

    out_edges = defaultdict(list)
    for e in semantic:
        out_edges[e["source"]].append(e)

    def node_ref(nid):
        n = nodes[nid]
        return {"id": nid, "label": n["label"], "file": n["file"], "line": n["line"], "kind": n["kind"]}

    # ------------------------------------------------------------------ #
    # 1. Important classes and functions (degree centrality = god nodes)
    # ------------------------------------------------------------------ #
    symbols = [n for n in nodes.values() if n["kind"] in ("class", "function", "method")]
    important = sorted(symbols, key=lambda n: -n["degree"])[:15]
    important = [{**node_ref(n["id"]), "degree": n["degree"], "doc": n["doc"], "layer": n["layer"]} for n in important]

    by_file = defaultdict(list)
    for n in sorted(symbols, key=lambda n: (n["file"], int(n["line"][1:] or 0) if n["line"][1:].isdigit() else 0)):
        by_file[n["file"]].append({"id": n["id"], "label": n["label"], "kind": n["kind"], "line": n["line"], "doc": n["doc"]})

    # ------------------------------------------------------------------ #
    # 2. Dependencies between files (aggregate import edges file -> file)
    # ------------------------------------------------------------------ #
    deps = defaultdict(set)
    for e in semantic:
        if e["relation"] not in ("imports", "imports_from"):
            continue
        a, b = nodes[e["source"]]["file"], nodes[e["target"]]["file"]
        if a and b and a != b:
            deps[(a, b)]  # the file-level import itself counts, even with no symbol
            if nodes[e["target"]]["kind"] != "file":
                deps[(a, b)].add(nodes[e["target"]]["short"])
    file_deps = [
        {"from": a, "to": b, "symbols": sorted(s)} for (a, b), s in sorted(deps.items())
    ]
    files = sorted({n["file"] for n in nodes.values() if n["file"]})

    # ------------------------------------------------------------------ #
    # 3. Database interactions
    # ------------------------------------------------------------------ #
    sql_re = re.compile(r"\b(SELECT|INSERT|UPDATE|DELETE)\b", re.I)
    table_re = re.compile(r"Table `([a-z_]+)`")
    models = []
    for n in nodes.values():
        m = table_re.search(n["doc"])
        if n["kind"] == "class" and m:
            models.append({**node_ref(n["id"]), "table": m.group(1), "doc": n["doc"]})
    model_ids = {m["id"] for m in models}

    callers_of = defaultdict(list)
    for e in semantic:
        if e["relation"] == "calls":
            callers_of[e["target"]].append(e["source"])

    queries = []
    for n in nodes.values():
        if n["layer"] != "repositories" or n["kind"] != "method":
            continue
        m = sql_re.search(n["doc"])
        if not m:
            continue
        cls = owner.get(n["id"])
        touched = sorted({nodes[e["target"]]["label"] for e in out_edges[n["id"]] if e["target"] in model_ids})
        if not touched and cls:
            touched = sorted({nodes[e["target"]]["label"] for e in out_edges[cls] if e["target"] in model_ids})
        queries.append({
            **node_ref(n["id"]),
            "op": m.group(1).upper(),
            "sql": n["doc"],
            "models": touched,
            "calledBy": sorted({nodes[c]["label"] for c in callers_of[n["id"]]}),
        })
    queries.sort(key=lambda q: (q["file"], q["label"]))

    session_fns = [node_ref(n["id"]) | {"doc": n["doc"]} for n in nodes.values()
                   if n["file"] == "app/db/session.py" and n["kind"] == "function"]

    # ------------------------------------------------------------------ #
    # 4. API relationships (inbound routes + outbound external APIs)
    # ------------------------------------------------------------------ #
    route_re = re.compile(r"^(GET|POST|PUT|PATCH|DELETE) (\S+)")
    ext_re = re.compile(r"(GET|POST|PUT|PATCH|DELETE) \{(\w+)\}(\S*)")

    def call_tree(nid, depth, seen):
        """Follow `calls` edges, the way an agent would walk the graph."""
        children = []
        if depth == 0:
            return children

        def call_line(e):
            loc = e["at"].rsplit(":", 1)[-1]
            return int(loc[1:]) if loc[1:].isdigit() else 0

        for e in sorted(out_edges[nid], key=call_line):
            if e["relation"] != "calls" or e["target"] in seen:
                continue
            t = nodes[e["target"]]
            if t["kind"] == "external" or t["label"] in ("get_logger()",):
                continue
            seen.add(e["target"])
            children.append({
                **node_ref(e["target"]),
                "confidence": e["confidence"],
                "doc": t["doc"],
                "children": call_tree(e["target"], depth - 1, seen) if t["kind"] != "class" else [],
            })
        return children

    routes = []
    for n in nodes.values():
        m = route_re.match(n["doc"])
        if n["layer"] == "api" and n["kind"] == "function" and m:
            guard = "admin" if "admin only" in n["doc"] else "user" if "Bearer" in n["doc"] else "public"
            routes.append({
                **node_ref(n["id"]),
                "method": m.group(1),
                "path": m.group(2),
                "guard": guard,
                "doc": n["doc"],
                "calls": call_tree(n["id"], 4, {n["id"]}),
            })
    routes.sort(key=lambda r: (r["path"], r["method"]))

    external = []
    for n in nodes.values():
        m = ext_re.search(n["doc"])
        if n["kind"] == "method" and m:
            external.append({
                **node_ref(n["id"]),
                "method": m.group(1),
                "base": m.group(2),
                "path": m.group(3) or "/",
                "calledBy": sorted({nodes[c]["label"] for c in callers_of[n["id"]]}),
            })

    # ------------------------------------------------------------------ #
    # 5. Authentication flow
    # ------------------------------------------------------------------ #
    auth_entry = [r for r in routes if r["path"].startswith("/auth")]
    guards = []
    for n in nodes.values():
        if n["file"] == "app/auth/dependencies.py" and n["kind"] == "function":
            guards.append({**node_ref(n["id"]), "doc": n["doc"], "calls": call_tree(n["id"], 3, {n["id"]})})
    guarded = defaultdict(list)
    for r in routes:
        guarded[r["guard"]].append(f'{r["method"]} {r["path"]}')

    # ------------------------------------------------------------------ #
    # Token comparison: real Graphify answers vs reading source files
    # ------------------------------------------------------------------ #
    print("2/4  measuring source size")
    sources = {}
    for p in sorted(PROJECT.rglob("*.py")):
        rel = p.relative_to(PROJECT).as_posix()
        sources[rel] = p.read_text(encoding="utf-8")
    file_tokens = {f: tokens(t) for f, t in sources.items()}
    total_tokens = sum(file_tokens.values())

    print("3/4  running preset Graphify queries")
    presets = []
    for p in PRESETS:
        code, answer = run_graphify(p["args"])
        mentioned = sorted(p.get("files") or {f for f in sources if f in answer})
        targeted = sum(file_tokens[f] for f in mentioned)
        presets.append({
            "id": p["id"],
            "question": p["question"],
            "command": "graphify " + " ".join(f'"{a}"' if " " in a or "::" in a else a for a in p["args"]),
            "exitCode": code,
            "answer": answer,
            "answerTokens": tokens(answer),
            "filesMentioned": mentioned,
            "readMentionedTokens": targeted,
            "readAllTokens": total_tokens,
        })
        print(f"     {p['id']:<26} exit={code}  {tokens(answer):>5} tokens  vs {total_tokens} (all files)")

    report = (PROJECT / "graphify-out" / "GRAPH_REPORT.md").read_text(encoding="utf-8")

    knowledge = {
        "meta": {
            "project": "shopapi",
            "graphifyVersion": g.get("graph", {}).get("graphify_version"),
            "builtWith": "graphify update . (tree-sitter AST, GRAPHIFY_BACKEND=none)",
            "buildLlmTokens": 0,
            "files": len(sources),
            "lines": sum(t.count("\n") + 1 for t in sources.values()),
            "rawNodes": len(raw_nodes),
            "rawEdges": len(raw_edges),
            "nodes": len(nodes),
            "edges": len(edges),
            "communities": len({n.get("community") for n in raw_nodes.values()}),
            "relations": dict(Counter(e["relation"] for e in edges)),
            "confidence": dict(Counter(e["confidence"] for e in edges)),
            "sourceTokens": total_tokens,
            "fileTokens": file_tokens,
            "reportTokens": tokens(report),
            "graphJsonTokens": tokens(GRAPH_FILE.read_text(encoding="utf-8")),
        },
        "graph": {"nodes": list(nodes.values()), "edges": edges},
        "important": {"top": important, "byFile": by_file},
        "fileDeps": {"files": files, "deps": file_deps},
        "database": {"models": models, "queries": queries, "session": session_fns},
        "api": {"routes": routes, "external": external},
        "auth": {"entrypoints": auth_entry, "guards": guards, "guardedRoutes": guarded},
        "presets": presets,
        "report": report,
        "sources": sources,
    }

    print("4/4  writing", OUT_FILE.relative_to(ROOT))
    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    OUT_FILE.write_text(json.dumps(knowledge, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
