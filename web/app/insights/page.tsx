import CallTree from "@/components/CallTree";
import { knowledge } from "@/lib/data";
import { layerColor } from "@/lib/graph";

export const metadata = { title: "Analysis · Graphify knowledge graph explorer" };

const short = (f: string) => f.replace(/^app\//, "");

export default function Insights() {
  const { important, fileDeps, database, api, auth } = knowledge;

  // File-dependency matrix: only files that import or are imported.
  const involved = [...new Set(fileDeps.deps.flatMap((d) => [d.from, d.to]))].sort();
  const importers = involved.filter((f) => fileDeps.deps.some((d) => d.from === f));
  const imported = involved.filter((f) => fileDeps.deps.some((d) => d.to === f));
  const depMap = new Map(fileDeps.deps.map((d) => [`${d.from}|${d.to}`, d.symbols]));

  return (
    <>
      <h1>Project analysis</h1>
      <p className="lede">
        Everything on this page comes from <code>graph.json</code>: nodes, edges, and the docstrings Graphify stores as
        rationale nodes. The source files were not read to build it.
      </p>
      <nav className="presets section" style={{ marginTop: 16 }}>
        <a className="chip" href="#important">1 · Classes &amp; functions</a>
        <a className="chip" href="#deps">2 · File dependencies</a>
        <a className="chip" href="#db">3 · Database</a>
        <a className="chip" href="#api">4 · APIs</a>
        <a className="chip" href="#auth">5 · Authentication flow</a>
      </nav>

      {/* 1 ------------------------------------------------------------ */}
      <section className="section" id="important">
        <h2>1. Important classes and functions</h2>
        <p className="sub">Ranked by number of connections in the graph. Graphify calls the top ones god nodes.</p>
        <div className="panel">
          <table>
            <thead>
              <tr><th>#</th><th>Symbol</th><th>Kind</th><th>Where</th><th>Edges</th><th>Docstring</th></tr>
            </thead>
            <tbody>
              {important.top.map((n, i) => (
                <tr key={n.id}>
                  <td className="muted">{i + 1}</td>
                  <td className="mono"><span className="dot" style={{ background: layerColor(n.layer) }} />{n.label}</td>
                  <td className="small">{n.kind}</td>
                  <td className="mono small muted">{short(n.file)}:{n.line}</td>
                  <td className="num">{n.degree}</td>
                  <td className="small muted">{n.doc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2 ------------------------------------------------------------ */}
      <section className="section" id="deps">
        <h2>2. Dependencies between files</h2>
        <p className="sub">
          A filled cell means the row file imports from the column file. These are the {fileDeps.deps.length} import
          edges between files in the graph.
        </p>
        <div className="grid cols-2">
          <div className="panel" style={{ overflowX: "auto" }}>
            <table className="matrix">
              <thead>
                <tr>
                  <th />
                  {imported.map((f) => (
                    <th key={f} className="col"><div>{short(f)}</div></th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {importers.map((from) => (
                  <tr key={from}>
                    <th className="row">{short(from)}</th>
                    {imported.map((to) => {
                      const syms = depMap.get(`${from}|${to}`);
                      return (
                        <td
                          key={to}
                          className={`cell${syms ? " on" : ""}`}
                          title={syms ? `${short(from)} → ${short(to)}: ${syms.join(", ") || "(module)"}` : ""}
                        />
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="panel" style={{ maxHeight: 560, overflow: "auto" }}>
            <table>
              <thead><tr><th>File</th><th>Imports</th></tr></thead>
              <tbody>
                {fileDeps.deps.map((d) => (
                  <tr key={`${d.from}|${d.to}`}>
                    <td className="mono small">{short(d.from)} → {short(d.to)}</td>
                    <td className="mono small muted">{d.symbols.join(", ") || "module"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 3 ------------------------------------------------------------ */}
      <section className="section" id="db">
        <h2>3. Database interactions</h2>
        <p className="sub">
          The tables are ORM classes whose docstring names a table. The queries are repository methods, each with its SQL
          operation, the model it touches, and the code that calls it.
        </p>
        <div className="grid cols-2">
          <div className="panel">
            <h3>Tables (app/db/models.py)</h3>
            <table>
              <tbody>
                {database.models.map((m) => (
                  <tr key={m.id}>
                    <td className="mono">{m.table}</td>
                    <td className="mono small">{m.label}</td>
                    <td className="small muted">{m.doc.replace(/^Table `[a-z_]+`: /, "")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="panel">
            <h3>Session lifecycle (app/db/session.py)</h3>
            <table>
              <tbody>
                {database.session.map((s) => (
                  <tr key={s.id}>
                    <td className="mono small">{s.label}</td>
                    <td className="small muted">{s.doc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="panel" style={{ marginTop: 16 }}>
          <table>
            <thead><tr><th>Op</th><th>Repository method</th><th>Model</th><th>SQL (from docstring)</th><th>Called by</th></tr></thead>
            <tbody>
              {database.queries.map((q) => (
                <tr key={q.id}>
                  <td><span className={`badge ${q.op}`}>{q.op}</span></td>
                  <td className="mono small">{q.label}</td>
                  <td className="mono small">{q.models.join(", ") || <span className="muted">generic</span>}</td>
                  <td className="mono small muted">{q.sql}</td>
                  <td className="mono small">{q.calledBy.join(", ") || <span className="muted">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4 ------------------------------------------------------------ */}
      <section className="section" id="api">
        <h2>4. API relationships</h2>
        <p className="sub">
          Inbound HTTP routes with the guard on each and the first call it makes into the service layer. Below them, the
          external HTTP APIs the app calls.
        </p>
        <div className="panel">
          <table>
            <thead><tr><th>Route</th><th>Guard</th><th>Handler</th><th>Calls into</th></tr></thead>
            <tbody>
              {api.routes.map((r) => (
                <tr key={r.id}>
                  <td className="mono"><span className={`badge ${r.method}`}>{r.method}</span> {r.path}</td>
                  <td><span className={`badge ${r.guard}`}>{r.guard}</span></td>
                  <td className="mono small">{short(r.file)}::{r.label}</td>
                  <td className="mono small">
                    {r.calls.map((c) => c.label).join(" → ") || <span className="muted">returns current user</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="panel" style={{ marginTop: 16 }}>
          <h3>Outbound: external services</h3>
          <table>
            <thead><tr><th>Call</th><th>Client method</th><th>Used by</th></tr></thead>
            <tbody>
              {api.external.map((x) => (
                <tr key={x.id}>
                  <td className="mono"><span className={`badge ${x.method}`}>{x.method}</span> {"{"}{x.base}{"}"}{x.path}</td>
                  <td className="mono small">{x.label}</td>
                  <td className="mono small">{x.calledBy.join(", ") || <span className="muted">not called yet</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 5 ------------------------------------------------------------ */}
      <section className="section" id="auth">
        <h2>5. Authentication flow</h2>
        <p className="sub">
          Call chains found by walking <code>calls</code> edges from each <code>/auth</code> endpoint and from the route
          guards. A purple badge marks a hop Graphify inferred, such as <code>self.users.get_by_email()</code>, where the
          receiver type had to be resolved.
        </p>
        <div className="callout small" style={{ marginBottom: 16 }}>
          <strong>Summary:</strong> <code>POST /auth/login</code> → <code>AuthService.login()</code> loads the user with{" "}
          <code>UserRepository.get_by_email()</code>, checks the bcrypt hash with <code>verify_password()</code>, then{" "}
          <code>_issue_tokens()</code> signs a JWT with <code>create_access_token()</code> and stores a hashed refresh token
          in <code>refresh_tokens</code>. Protected routes use <code>get_current_user()</code>, which runs{" "}
          <code>decode_access_token()</code> and loads the user. <code>POST /auth/refresh</code> revokes the old refresh
          token and issues a new pair.
        </div>
        <div className="grid cols-2">
          {auth.entrypoints.map((r) => (
            <div className="panel" key={r.id}>
              <h3 className="mono">
                <span className={`badge ${r.method}`}>{r.method}</span> {r.path}{" "}
                <span className={`badge ${r.guard}`}>{r.guard}</span>
              </h3>
              <p className="small muted">{r.doc}</p>
              <CallTree calls={r.calls} />
            </div>
          ))}
          {auth.guards.map((g) => (
            <div className="panel" key={g.id}>
              <h3 className="mono">guard · {g.label}</h3>
              <p className="small muted">{g.doc}</p>
              <CallTree calls={g.calls} />
              {g.label === "require_admin()" && (
                <p className="small muted" style={{ marginTop: 8 }}>
                  It wraps <code>get_current_user()</code> through <code>Depends()</code>. That is a default argument,
                  not a call, so the AST graph has no edge for it.
                </p>
              )}
            </div>
          ))}
          <div className="panel">
            <h3>Which routes need a token</h3>
            {(["public", "user", "admin"] as const).map((g) => (
              <p key={g} className="small">
                <span className={`badge ${g}`}>{g}</span>{" "}
                <span className="mono">{(auth.guardedRoutes[g] ?? []).join(" · ")}</span>
              </p>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
