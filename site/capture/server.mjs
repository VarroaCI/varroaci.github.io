// The mock API of the brochure pictures. It serves demo-data.mjs on a free port of the loopback host.
// It calls no Varroa server. It answers 501 to a request that has no handler, and it keeps the route in `unserved`.
import http from "node:http";
import * as d from "./demo-data.mjs";

const FAILED_BUILD = 214;
const RUNNING_BUILD = 388;

/** Starts the mock API. `unserved` holds each route that it does not serve. */
export async function startMockApi() {
  const unserved = new Set();
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://mock");
    if (!handle(req, res, url)) {
      unserved.add(`${req.method} ${url.pathname}`);
      send(res, 501, { error: "the mock API does not serve this route" });
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    unserved,
    close() {
      server.closeAllConnections();
      return new Promise((resolve) => server.close(resolve));
    },
  };
}

function send(res, status, body) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

/** Opens an event stream, which stays open. It returns the function that writes one event. */
function stream(res) {
  res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
  res.write(":\n\n");
  return (event, data, id) =>
    res.write(`${id === undefined ? "" : `id: ${id}\n`}event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

/** Answers one request. It returns false when no handler matches. */
function handle(req, res, url) {
  if (req.method !== "GET" && url.pathname !== "/api/v1/stream/ticket") return false;
  const parts = url.pathname.replace(/^\/api\/v1/, "").split("/").filter(Boolean).map(decodeURIComponent);
  const path = `/${parts.join("/")}`;
  const query = url.searchParams;
  const json = (body) => {
    send(res, 200, body);
    return true;
  };
  const items = (list) => json({ items: list });
  const quiet = () => {
    stream(res);
    return true;
  };

  switch (path) {
    case "/auth-config":
      return json({ mode: "oidc", localAccounts: false, cookieDomain: "" });
    case "/me":
      return json(d.ME);
    case "/me/permissions":
      return json(d.PERMISSIONS);
    case "/features":
      return json({ agentTasks: true });
    case "/stream/ticket":
      return json({ ticket: "demo", expiresInSeconds: 60 });
    case "/me/assistant":
      return json(d.ASSISTANT);
    case "/assistant/settings":
      return json({ paused: false, tenantDataSharing: {} });
    case "/assistant/providers":
      return items([]);
    case "/assistant/sessions":
      return json({ items: [d.SESSION], nextCursor: null });
    case "/assistant/approvals":
      return json({ items: approvals(query), nextCursor: null });
    case "/clusters":
      return items(d.CLUSTERS);
    case "/controllers":
      return json({ items: d.CONTROLLERS, clusters: d.CLUSTERS.map((c) => ({ name: c.name, ok: true })) });
    case "/activity":
      return json({ items: d.CONTROLLER_ACTIVITY, hasMore: false });
    case "/activity/stream":
      return quiet();
    case "/pipelines":
      return items(d.TENANTS.map((name) => ({ name })));
    case "/pipelines/overview":
      return json(d.OVERVIEW);
    case "/pipelines/runs":
      return items(d.RUNS);
    case "/pipelines/runs/stream":
      return quiet();
  }
  switch (parts[0]) {
    case "assistant":
      return assistantSession(res, parts, query, json);
    case "clusters":
      return cluster(parts, json, items);
    case "pipelines":
      return tenant(parts, json, items, quiet, query);
    case "runs":
      return run(res, parts, json, items);
  }
  return false;
}

function approvals(query) {
  const matches = (key, value) => !query.get(key) || query.get(key) === value;
  return [d.APPROVAL, d.TASK_APPROVAL, d.BUILD_APPROVAL].filter((a) => matches("session", a.sessionId) && matches("target_ref", a.targetRef));
}

function assistantSession(res, parts, query, json) {
  if (parts[1] === "sessions" && d.TASK_RUNS.some((r) => r.id === parts[2])) {
    const run = d.TASK_RUNS.find((r) => r.id === parts[2]);
    if (!parts[3]) return json({ session: d.taskSession(run), approvals: [] });
    if (parts[3] !== "events") return false;
    stream(res);
    return true;
  }
  if (parts[1] !== "sessions" || parts[2] !== d.SESSION_ID) return false;
  if (!parts[3]) return json({ session: d.SESSION, approvals: [d.APPROVAL] });
  if (parts[3] !== "events") return false;
  const write = stream(res);
  for (const frame of d.ASSISTANT_FRAMES) if (frame.seq > Number(query.get("after") ?? 0)) write(frame.type, frame.data, frame.seq);
  return true;
}

function cluster(parts, json, items) {
  if (parts[2] === "provisioning" && parts[3] === "config") return json(d.PROVISIONING);
  if (parts[2] === "composedbundles") return items(d.BUNDLES);
  if (parts[2] === "controllers" && parts[4] === d.CONTROLLER_DETAIL.name && !parts[5]) return json(d.CONTROLLER_DETAIL);
  return false;
}

function tenant(parts, json, items, quiet, query) {
  if (parts[2] === "stream") return quiet();
  if (parts[2] === "jobs" && parts[4] === "runs") return items(d.RUNS.filter((r) => r.jobPath === parts[3]));
  if (parts[2] !== "tasks") return false;
  if (!parts[3]) return items(d.TASKS);
  const task = d.TASKS.find((t) => t.name === parts[3]);
  if (!task) return false;
  if (!parts[4]) return json(task);
  if (parts[4] !== "runs") return false;
  const rows = task.name === d.TASKS[0].name ? d.TASK_RUNS : [];
  if (parts[5]) {
    const run = rows.find((r) => r.id === parts[5]);
    if (!run) return false;
    return json(run.pullRequestNumber ? { ...run, pullRequest: d.TASK_PULL_REQUEST } : run);
  }
  const pr = query.get("pullRequest");
  return json({ items: pr ? rows.filter((r) => String(r.pullRequestNumber) === pr) : rows, nextCursor: "" });
}

function run(res, parts, json, items) {
  const row = d.byId(parts[1]);
  if (!row) return false;
  const failed = row.buildNumber === FAILED_BUILD;
  switch (parts[2]) {
    case undefined:
      return json(runDetail(row));
    case "log":
      return runLog(res, row);
    case "artifacts":
      return items(failed ? [{ path: "target/surefire-reports.zip", sizeBytes: 182_311, downloadable: true }] : []);
    case "tests":
      return json({ items: [], totals: failed ? { total: 412, failed: 1, skipped: 3 } : undefined, cases: [] });
    case "changes":
      return items(row.changeSummary ? [{ commit: row.scmRevision, message: row.changeSummary }] : []);
    case "notes":
      return items([d.RUN_NOTE, d.RUNNING_NOTE].filter((note) => note.runId === row.runId));
    case "script":
      return json({ script: "", loadedScripts: {}, definitionKind: "script", replayable: true, reason: "" });
    case "restart":
      return json({ restartable: true, stages: d.FAILED_STAGES.slice(0, 4).map((s) => s.name) });
  }
  return false;
}

function runDetail(row) {
  const base = { ...row, trigger: undefined, logFinalized: row.status === "COMPLETED", logComplete: true, stages: [] };
  if (row.buildNumber === RUNNING_BUILD) return { ...base, stages: d.RUNNING_STAGES, agentTasks: d.RUNNING_TASKS };
  if (row.buildNumber !== FAILED_BUILD) return base;
  return {
    ...base,
    stages: d.FAILED_STAGES,
    testsTotal: 412,
    testsFailed: 1,
    testsSkipped: 3,
    testReport: { sizeBytes: 48213, caseCount: 412 },
    digest: {
      stage: "Integration tests",
      error: "RefundServiceTest.retriesOnTimeout: webhook delivery attempts ==> expected: <2> but was: <1>",
      failedTests: { failed: 1, skipped: 3, total: 412 },
    },
  };
}

function runLog(res, row) {
  const failed = row.buildNumber === FAILED_BUILD;
  if (!failed && row.buildNumber !== RUNNING_BUILD) return false;
  const lines = failed ? d.FAILED_LOG : d.RUNNING_LOG;
  const firstErrorLine = failed ? d.FIRST_ERROR_LINE : undefined;
  const write = stream(res);
  write("meta", { runId: row.runId, chunkCount: 1, byteCount: 4096, droppedBytes: 0, complete: failed, status: row.status, firstErrorLine });
  for (const stage of failed ? d.FAILED_STAGES : d.RUNNING_STAGES) {
    const first = lines.find((l) => l.stageId === stage.stageId);
    if (first) write("stage", { stageId: stage.stageId, name: stage.name, status: stage.status, startLine: first.n, startOffset: first.off });
  }
  for (const line of lines) write("line", line);
  if (failed) write("end", { result: row.result, logComplete: true, firstErrorLine });
  else write("live", { active: true });
  return true;
}
