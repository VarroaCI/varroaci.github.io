// The demo data of the brochure pictures. Every name is invented, and each host is example.com.
// The response shapes are the shapes of the dashboard types in frontend/src/types and frontend/src/hooks.
// All times are relative to NOW. The command freezes the clock of the browser at NOW.
//
// The story: build 214 of payments/checkout-api fails, because its change makes a webhook asynchronous and
// one test does not wait for it. The assistant explains the failure, and the task fix-flaky-tests has a fix.

export const NOW = Date.parse("2026-12-22T10:05:00Z");
const MIN = 60_000;
export const ago = (min) => new Date(NOW - min * MIN).toISOString();
export const ahead = (min) => new Date(NOW + min * MIN).toISOString();
/** A fixed time of the story day. */
const at = (time, day = 22) => `2026-12-${day}T${time}Z`;
/** The minutes from a time of the story day to NOW. */
const since = (time) => (NOW - Date.parse(at(time))) / MIN;
/** Build #214 starts at this time. */
const START_214 = since("09:26:00");
const secs = (m, s = 0) => (m * 60 + s) * 1000;

/** A stable UUIDv7-shaped id. */
export const uid = (n) => {
  const h = (n * 2654435761 % 4294967296).toString(16).padStart(8, "0");
  return `0193e${h.slice(0, 3)}-${h.slice(3, 7)}-7${h.slice(1, 4)}-8${h.slice(4, 7)}-${h}${h.slice(0, 4)}`;
};

const sha = (n) => Array.from({ length: 5 }, (_, i) => ((n * 7919 + i * 104729 + 911) * 2654435761 % 4294967296).toString(16).padStart(8, "0")).join("");

export const TENANTS = ["payments", "storefront", "mobile", "platform", "identity", "analytics"];
export const CLUSTER_OF = { payments: "us-east", storefront: "us-east", mobile: "eu-west", platform: "us-east", identity: "us-east", analytics: "eu-west" };

export const ME = {
  subject: "sam.taylor",
  preferredUsername: "sam.taylor",
  email: "sam.taylor@example.com",
  name: "Sam Taylor",
  displayName: "Sam Taylor",
  groups: ["platform-admins"],
  authMode: "oidc",
};

// The viewer has three grants: a role for the whole installation with no right on a pipeline, a role that writes the
// pipelines of five tenants, and a role that reads the pipelines of storefront. So the page of the running build in
// storefront has no form for a note above the graph.
const READ_ONLY = "storefront";
const all = (...resources) => Object.fromEntries(resources.map((name) => [name, { "*": true }]));
const WRITE = { pipelines: { read: true, write: true } };
const READ = { pipelines: { read: true } };
const tenantScope = (names, capabilities) => ({
  namespaces: [],
  hasControllerSelector: false,
  tenants: names.map((name) => ({ name })),
  capabilities,
});
export const PERMISSIONS = {
  global: all(
    "agentsessions", "assistant", "catalogitems", "catalogsources", "cellpools", "composedbundles", "controllers", "fleetlocks",
    "jenkinsrolebindings", "jenkinsroles", "provisioningdefaults", "rolebindings", "roles", "runners", "tenantagents", "updatecenter",
  ),
  scopes: [tenantScope(TENANTS.filter((name) => name !== READ_ONLY).sort(), WRITE), tenantScope([READ_ONLY], READ)],
  tenants: [...TENANTS].sort().map((tenant) => ({ tenant, jobs: [], capabilities: tenant === READ_ONLY ? READ : WRITE })),
};

export const ASSISTANT = {
  available: true,
  enabled: true,
  provider: "demo",
  model: "demo-model",
  dataSharing: "logs",
  sessionKey: null,
  effectiveLevels: { "us-east": "logs", "eu-west": "logs" },
  dayTokens: 18230,
  dayBudget: 200000,
};

export const PROVISIONING = {
  rootDomain: "example.com",
  dashboardHost: "varroa.example.com",
  defaultNamespace: "ci",
  namespaces: ["ci"],
  defaultVersion: "2.541.3",
  versions: [
    { version: "2.541.3", channel: "lts", recommended: true, name: "lts-2-541", pluginSetReady: true },
    { version: "2.528.3", channel: "lts", recommended: false, name: "lts-2-528", pluginSetReady: true },
  ],
  sizePresets: [],
  injectedVariables: [],
};

// ---- Runs ----

const T = {
  push: { kind: "push", label: "Push" },
  pr: { kind: "pullRequest", label: "Pull request" },
  cron: { kind: "cron", label: "Cron" },
  manual: { kind: "manual", label: "Manual" },
  up: { kind: "upstream", label: "Upstream" },
  hook: { kind: "webhook", label: "Webhook" },
};

// [key, job, build, minutes since the start, seconds, result (null = running), trigger, commit subject, branch]
// A run names no person: the pictures show no user name.
const rows = [
  [1, "storefront/web-store", 388, 3, null, null, T.push, "Show delivery estimates on the cart page", "main"],
  [2, "mobile/android-app", 1207, 6, null, null, T.pr, "Add biometric unlock to the wallet screen", "PR-812"],
  [4, "payments/fraud-rules", 531, 9, 214, "SUCCESS", T.pr, "Score repeat card testing attempts higher", "PR-319"],
  [6, "storefront/search-index", 977, 44, 168, "SUCCESS", T.hook, "Rebuild synonyms for the winter catalog", "main"],
  [214, "payments/checkout-api", 214, START_214, 492, "FAILURE", T.push, "Send the refund webhook asynchronously", "main"],
  [7, "platform/terraform-live", 1854, 52, 356, "SUCCESS", T.push, "Raise the eu-west node pool to twelve nodes", "main"],
  [3, "platform/base-images", 642, 65, 263, "SUCCESS", T.cron, "", "main"],
  [8, "mobile/ios-app", 884, 81, 731, "FAILURE", T.push, "Move checkout sheet to the new navigation stack", "main"],
  [9, "identity/login-service", 731, 92, 344, "SUCCESS", T.push, "Limit password resets to five each hour", "main"],
  [10, "payments/checkout-api", 213, 108, 481, "SUCCESS", T.push, "Validate the currency on partial refunds", "main"],
  [11, "mobile/android-app", 1206, 123, 598, "SUCCESS", T.push, "Retry image uploads on flaky networks", "main"],
  [14, "analytics/event-pipeline", 1290, 141, 171, "SUCCESS", T.up, "Drop duplicate checkout events", "main"],
  [15, "payments/fraud-rules", 530, 162, 207, "SUCCESS", T.push, "Add a rule for mismatched billing country", "main"],
  [16, "mobile/ios-app", 883, 187, 702, "SUCCESS", T.pr, "Fix dark mode contrast in order history", "fix/contrast"],
  [17, "platform/terraform-live", 1853, 214, 338, "SUCCESS", T.pr, "Add a read replica for the orders database", "orders-replica"],
  [18, "storefront/web-store", 386, 236, 411, "SUCCESS", T.pr, "Keep the cart after a session refresh", "cart-session"],
  [19, "payments/checkout-api", 212, 268, 476, "SUCCESS", T.push, "Log the request id on every payment error", "main"],
  [20, "mobile/android-app", 1205, 302, 611, "SUCCESS", T.manual, "Prepare the 8.4 release build", "release/8.4"],
  [12, "platform/base-images", 641, 365, 261, "SUCCESS", T.cron, "", "main"],
  [13, "payments/settlement-nightly", 402, 485, 1488, "SUCCESS", T.cron, "", "main"],
];

export const RUNS = rows.map(([key, job, build, started, dur, result, trigger, subject, branch]) => {
  const tenant = job.split("/")[0];
  const running = result === null;
  return {
    runId: uid(key),
    cluster: CLUSTER_OF[tenant],
    tenant,
    tenantFolder: tenant,
    jobPath: job,
    buildNumber: build,
    status: running ? "RUNNING" : "COMPLETED",
    ...(result ? { result } : {}),
    branch,
    scmRevision: sha(key),
    scmUrl: `https://git.example.com/${job}.git`,
    scmForge: "gitea",
    actor: trigger === T.cron ? "timer" : "unknown",
    trigger,
    ...(subject ? { changeSummary: subject } : {}),
    pendingInput: false,
    canWrite: tenant !== READ_ONLY,
    queueWaitMs: 4000,
    createdAt: ago(started + 0.1),
    queuedAt: ago(started + 0.1),
    startedAt: ago(started),
    ...(running ? {} : { durationMs: dur * 1000, endedAt: ago(started - dur / 60) }),
  };
}).sort((a, b) => b.startedAt.localeCompare(a.startedAt));

export const byId = (id) => RUNS.find((r) => r.runId === id);

// ---- Overview ----

const HOURLY = [3, 2, 1, 1, 2, 1, 1, 9, 6, 4, 3, 5, 7, 6, 8, 11, 10, 9, 12, 13, 9, 8, 10, 7];

const recentOf = (tenant, results) => results.map((r, i) => ({ runId: uid(5000 + i + tenant.length * 100), status: r ? "COMPLETED" : "RUNNING", ...(r ? { result: r } : {}) }));
const S = "SUCCESS", F = "FAILURE";

export const OVERVIEW = {
  windowStart: ago(24 * 60),
  localCluster: "us-east",
  clusters: 2,
  canReadFleetLocks: true,
  totals: {
    runs24h: HOURLY.reduce((a, b) => a + b, 0),
    runsPrior24h: 131,
    passed: 144,
    failed: 2,
    interrupted: 0,
    finished: 146,
    running: 2,
    queued: 0,
    passRate: 144 / 146,
    medianQueueWaitMs: 4000,
    medianDurationMs: secs(5, 56),
    p90DurationMs: secs(12, 11),
  },
  attention: { failed24h: 2, waitingInput: 0, awaitingCell: 0, locksHeld: 1 },
  hourly: HOURLY.map((runs, i) => ({ start: ago((23 - i) * 60 + 24), runs, failed: i === 22 || i === 23 ? 1 : 0 })),
  tenants: [
    ["payments", 34, [S, F, S, S, S, S, S, S, S, S]],
    ["storefront", 41, [null, S, S, S, S, S, S, S, S, S]],
    ["mobile", 27, [null, F, S, S, S, S, S, S, S, S]],
    ["platform", 19, [S, S, S, S, S, S, S, S, S, S]],
    ["identity", 15, [S, S, S, S, S, S, S, S, S, S]],
    ["analytics", 12, [S, S, S, S, S, S, S, S, S, S]],
  ].map(([name, runs24h, results]) => ({
    name,
    clusters: [CLUSTER_OF[name]],
    placement: "placed",
    runs24h,
    failed24h: results.filter((x) => x === F).length,
    running: results.filter((x) => x === null).length,
    waitingInput: 0,
    locksHeld: name === "platform" ? 1 : 0,
    recent: recentOf(name, results),
  })),
};

// ---- Build #214 (failed) and the running build ----

const stage = (id, name, status, startMin, durSec, extra = {}) => ({
  stageId: id,
  name,
  status,
  nodeType: "stage",
  ...(startMin === null ? {} : { startedAt: ago(startMin), ...(status === "IN_PROGRESS" ? {} : { durationMs: durSec * 1000, endedAt: ago(startMin - durSec / 60) }) }),
  ...extra,
});

export const FAILED_STAGES = [
  stage("10", "Checkout", "SUCCESS", START_214, 9),
  stage("20", "Build", "SUCCESS", START_214 - 0.2, 104),
  stage("30", "Unit tests", "SUCCESS", START_214 - 1.9, 131),
  stage("40", "Integration tests", "FAILURE", START_214 - 4.1, 241, { error: "1 test failed" }),
  stage("50", "Package image", "NOT_EXECUTED", null, 0),
  stage("60", "Deploy to staging", "NOT_EXECUTED", null, 0),
];

/** Makes log lines. Each block is [stageId, [text, ...]]. The lines come after the lines of `before`. */
function logOf(blocks, startMin, before = []) {
  const out = [...before];
  const last = out.at(-1);
  let off = last ? last.off + last.text.length + 1 : 0;
  let ts = NOW - startMin * MIN;
  for (const [stageId, texts] of blocks) {
    for (const text of texts) {
      out.push({ n: out.length + 1, off, ts, text, stageId });
      off += text.length + 1;
      ts += 2300;
    }
  }
  return out;
}

const G = "\u001b[32m", R = "\u001b[31m", Y = "\u001b[33m", O = "\u001b[0m";
const cls = (name, n) => [`[INFO] Running ${name}`, `[INFO] ${G}Tests run: ${n}, Failures: 0${O}`];
const ERROR = `[${R}ERROR${O}]`;

export const FAILED_LOG = logOf([
  ["10", [
    "[Pipeline] checkout",
    "Fetching changes from https://git.example.com/payments/checkout-api.git",
    `Checking out Revision ${byId(uid(214)).scmRevision} (main)`,
    "Commit message: \"Send the refund webhook asynchronously\"",
  ]],
  ["20", [
    "[Pipeline] sh",
    "+ ./mvnw -B -ntp -DskipTests package",
    "[INFO] Scanning for projects...",
    "[INFO] Building checkout-api 4.12.0",
    "[INFO] Compiling 187 source files with javac [debug release 21]",
    "[INFO] Building jar: target/checkout-api-4.12.0.jar",
    `[INFO] ${G}BUILD SUCCESS${O}`,
    "[INFO] Total time:  01:39 min",
  ]],
  ["30", [
    "[Pipeline] sh",
    "+ ./mvnw -B -ntp test",
    "[INFO]  T E S T S",
    ...cls("CartTotalsTest", 38),
    ...cls("CurrencyTest", 24),
    ...cls("PaymentIntentTest", 51),
    ...cls("IdempotencyKeyTest", 17),
    `[INFO] ${G}Tests run: 356, Failures: 0${O}`,
    `[INFO] ${G}BUILD SUCCESS${O}`,
  ]],
  ["40", [
    "[Pipeline] sh",
    "+ ./mvnw -B -ntp verify -Pintegration",
    "[INFO] Starting PostgreSQL 17 container",
    "[INFO] Container postgres:17 started",
    "[INFO] Starting payment stub on 8089",
    ...cls("OrderFlowIT", 22),
    ...cls("CaptureIT", 14),
    "[INFO] Running RefundServiceTest",
    "09:33:41.118 INFO  refund accepted",
    "09:33:41.121 INFO  webhook queued",
    `09:33:41.162 ${Y}WARN${O}  no answer in 30 ms`,
    `${ERROR} Tests run: 9, Failures: 1`,
    `${ERROR} retriesOnTimeout <<< FAILURE!`,
    "AssertionFailedError: webhook attempts",
    "    expected: <2> but was: <1>",
    "    at RefundServiceTest.java:88",
    "09:33:41.214 INFO  attempt 2: delivered",
    "[INFO] Results:",
    `${ERROR} RefundServiceTest.java:88`,
    `${ERROR} Tests run: 45, Failures: 1`,
    `[INFO] ${R}BUILD FAILURE${O}`,
    "[Pipeline] junit",
    "Recording test results",
    "ERROR: script returned exit code 1",
  ]],
], START_214);

export const FIRST_ERROR_LINE = FAILED_LOG.find((l) => l.text.includes("Failures: 1")).n;

const REVIEW_RUN_ID = uid(9600);
const BUILD_TASK_RUN_ID = uid(9601);

// The running build: three checks run side by side, and one of them is an agent task. The next stage starts a second
// task, and that task run waits for approval. The graph has three columns, so the picture shows it whole.
export const RUNNING_STAGES = [
  stage("10", "Checks", "SUCCESS", 2.95, 105),
  stage("20", "Lint", "SUCCESS", 2.9, 24, { parentId: "10", nodeType: "parallel" }),
  stage("30", "Unit tests", "SUCCESS", 2.9, 71, { parentId: "10", nodeType: "parallel" }),
  stage("50", "Review the change", "SUCCESS", 2.9, 98, { parentId: "10", nodeType: "parallel" }),
  stage("60", "Add missing tests", "IN_PROGRESS", 1.2),
];

const vt = (file, tests) => ` ${G}✓${O} ${file} (${tests})`;
const taskUrl = (name, runId) => `https://varroa.example.com/pipelines/platform/tasks/${name}?namespace=platform-agents&run=${runId}`;
/** The line that the step writes for each new state of a task run that did not end. */
const taskLine = (name, runId, state) =>
  `varroaAgentTask: the task run ${runId} of the task platform/${name} is ${state}. ${taskUrl(name, runId)}`;
// The blocks are in the order of their time, because the three checks write at the same time.
export const RUNNING_LOG = [
  ["20", 2.9, ["[Pipeline] sh", "+ npm run lint"]],
  ["30", 2.8, ["[Pipeline] sh", "+ npm test -- --run"]],
  ["50", 2.7, ["[Pipeline] varroaAgentTask", taskLine("review-change", REVIEW_RUN_ID, "running")]],
  ["20", 2.6, ["> eslint . --max-warnings 0"]],
  ["30", 1.9, [
    vt("cart/totals.test.ts", 31),
    vt("cart/promo.test.ts", 18),
    vt("cart/delivery.test.ts", 9),
    vt("pay/address.test.ts", 27),
  ]],
  ["50", 1.3, ["[Pipeline] echo", "Verdict: changes"]],
  ["60", 1.2, ["[Pipeline] varroaAgentTask", taskLine("write-tests", BUILD_TASK_RUN_ID, "running")]],
  ["60", 0.3, [taskLine("write-tests", BUILD_TASK_RUN_ID, "waiting_approval")]],
].reduce((lines, [stageId, startMin, texts]) => logOf([[stageId, texts]], startMin, lines), []);

// ---- Assistant session on build #214 ----

export const SESSION_ID = uid(9001);
export const APPROVAL_ID = uid(9002);
const RUN214 = uid(214);
export const APPROVAL = {
  id: APPROVAL_ID,
  sessionId: SESSION_ID,
  callId: "call-4",
  tool: "restart_run",
  arguments: { run: RUN214, stage: "Integration tests" },
  targetKind: "run",
  targetRef: RUN214,
  state: "pending",
  requestedAt: ago(1),
  expiresAt: ahead(59),
  resolvedBy: null,
  resolvedAt: null,
  reason: null,
  result: null,
  resultWithheld: false,
};

export const SESSION = {
  id: SESSION_ID,
  kind: "assistant",
  principal: ME.subject,
  tenant: "payments",
  cluster: "us-east",
  trigger: "manual",
  context: { route: "build", tenant: "payments", job: "payments/checkout-api", run: RUN214 },
  firstMessage: "Why did this fail?",
  provider: "demo",
  model: "demo-model",
  keySource: "chart",
  dataSharing: "logs",
  state: "waiting_approval",
  skipReason: null,
  promptTokens: 11840,
  completionTokens: 612,
  steps: 4,
  startedAt: ago(1.5),
  endedAt: null,
};

export const ASSISTANT_FRAMES = (() => {
  const at = (s) => new Date(NOW - 90_000 + s * 1000).toISOString();
  let seq = 0;
  const out = [];
  const f = (type, data, s) => out.push({ seq: ++seq, type, data: { ...data, created_at: at(s) } });
  const call = (id, name, args, content, s) => {
    f("tool_call", { call_id: id, name, arguments: args, class: "read" }, s);
    f("tool_result", { call_id: id, content, is_error: false, data_level: "logs" }, s + 1);
  };
  f("user", { text: "Why did this fail?" }, 0);
  call("call-1", "get_run", { run: RUN214 }, "result: FAILURE, stage: Integration tests, 1 of 412 tests failed", 2);
  call("call-2", "get_run_log", { run: RUN214, stage: "Integration tests" }, "RefundServiceTest.retriesOnTimeout expected: <2> but was: <1>", 5);
  call("call-3", "get_job_health", { tenant: "payments", job: "payments/checkout-api" }, "#213 SUCCESS, #212 SUCCESS", 8);
  f("assistant", {
    turn: 1,
    final: true,
    text: "The test `RefundServiceTest.retriesOnTimeout` expected 2 webhook attempts and saw 1. Build #214 made the refund webhook asynchronous, and the test does not wait for it: the second attempt succeeds after the assertion. Build #213 was green.\n\nI can restart from **Integration tests** to check whether the failure repeats.",
  }, 14);
  f("tool_call", { call_id: "call-4", name: "restart_run", arguments: APPROVAL.arguments, class: "write" }, 16);
  f("approval_requested", { approval_id: APPROVAL_ID, call_id: "call-4", tool: "restart_run", arguments: APPROVAL.arguments, target_kind: "run", target_ref: RUN214, expires_at: APPROVAL.expiresAt }, 16);
  f("done", { state: "waiting_approval", stop: "approval", usage_estimated: false }, 17);
  return out;
})();

export const RUN_NOTE = {
  id: uid(9100),
  runId: RUN214,
  cluster: "us-east",
  tenant: "payments",
  jobPath: "payments/checkout-api",
  principal: "agent:payments/payments/payments-agent",
  author: "agent:payments/payments/payments-agent",
  sessionId: uid(9110),
  buildNumber: 214,
  createdAt: at("09:36:00"),
  body: "`RefundServiceTest.retriesOnTimeout` fails since the refund webhook became asynchronous in this build. #213 was green. The task `fix-flaky-tests` works on a fix now.",
};

/** The note of the running build. The Notes card stands above the graph, so it is in the picture. */
export const RUNNING_NOTE = {
  ...RUN_NOTE,
  id: uid(9101),
  runId: uid(1),
  tenant: "storefront",
  jobPath: "storefront/web-store",
  principal: "agent:storefront/storefront/triage",
  author: "agent:storefront/storefront/triage",
  sessionId: uid(9111),
  buildNumber: 388,
  createdAt: at("10:03:50"),
  body: "The review finds no defect. It asks for one more test: a delivery that arrives late.",
};

// ---- Agent tasks of payments ----

const NS = "payments-agents";
const cond = [{ type: "Accepted", status: "True", reason: "Accepted", lastTransitionTime: ago(20_000) }];
const image = "registry.example.com/agents/build-agent:2.3";
const task = (name, spec, lastRun, nextFire) => ({
  namespace: NS,
  name,
  tenant: "payments",
  principal: `agent:${NS}/payments/tasks/${name}`,
  spec: { tenantRef: { name: "payments" }, image, command: ["/usr/local/bin/agent"], ...spec },
  status: { conditions: cond, lastRun, ...(nextFire ? { nextFire } : {}) },
  specHash: "hash-" + name,
  acceptance: { accepted: true, reason: "", message: "" },
  unattended: { requested: spec.unattended ?? [], granted: spec.unattended ?? [], reason: spec.unattended ? "Granted" : "NotRequested" },
});

const OTHER_REPO = "payments/fraud-rules";
export const TASK_RUN_ID = uid(9200);
export const TASKS = [
  task("fix-flaky-tests", {
    goal: "Find the tests that fail without a code cause and make them deterministic. Open one draft pull request for each fix.",
    triggers: [{ type: "cron", schedule: "12 9-21/4 * * *", timeZone: "UTC" }, { type: "platform", events: ["run.failed"] }],
    workspace: { repository: "https://git.example.com/payments/checkout-api.git", ref: "main" },
    outputs: { notes: true, pullRequest: { base: "main" } },
  }, { id: TASK_RUN_ID, trigger: "platform", state: "waiting_approval", at: at("09:35:00") }, at("13:12:00")),
  task("review-pull-request", {
    goal: "Review each pull request for correctness and missing tests. Post the findings as one review.",
    triggers: [{ type: "forge", events: ["pull_request.opened"], repository: "payments/checkout-api" }],
    outputs: { review: true },
    unattended: ["review"],
  }, { id: uid(9301), trigger: "forge", state: "running", at: ago(4) }),
  task("explain-failed-builds", {
    goal: "Read the log of each failed build, and write a note with the cause and the first commit that shows it.",
    triggers: [{ type: "platform", events: ["run.failed", "run.interrupted"], debounce: "5m" }],
    outputs: { notes: true },
    unattended: ["notes"],
  }, { id: uid(9302), trigger: "platform", state: "completed", at: at("09:36:00") }),
  task("nightly-failure-report", {
    goal: "Summarize the failed builds of the last day, group them by cause, and open one issue.",
    triggers: [{ type: "cron", schedule: "0 6 * * *", timeZone: "UTC" }],
    outputs: { notes: true, issues: { repo: "payments/checkout-api", forge: "gitea", labels: ["ci"] } },
    unattended: ["issues"],
  }, { id: uid(9401), trigger: "cron", state: "completed", at: at("06:00:00") }, at("06:00:00", 23)),
  task("dependency-updates", {
    goal: "Update the dependencies that have a security fix, and run the tests. Open a draft pull request with the changes.",
    triggers: [{ type: "webhook" }, { type: "manual" }],
    outputs: { pullRequest: { base: "main" } },
  }, { id: uid(9501), trigger: "webhook", state: "completed", at: ago(1500) }),
  task("update-api-docs", {
    goal: "Compare the API description with the handlers, and open a draft pull request for each difference.",
    triggers: [{ type: "forge", events: ["push"], repository: OTHER_REPO }],
    outputs: { pullRequest: { base: "main" } },
  }, { id: uid(9502), trigger: "forge", state: "completed", at: ago(171) }),
  task("migrate-to-java-25", {
    enabled: false,
    goal: "Move one module at a time to Java 25, and keep the tests green.",
    triggers: [{ type: "manual" }],
    outputs: { pullRequest: { base: "main" } },
  }, { id: uid(9503), trigger: "manual", state: "failed", at: ago(3100) }),
  task("release-notes", {
    goal: "Write the release notes from the commits since the last tag.",
    triggers: [{ type: "cron", schedule: "0 8 * * 1", timeZone: "UTC" }, { type: "manual" }],
    outputs: { notes: true },
    unattended: ["notes"],
  }, { id: uid(9504), trigger: "cron", state: "completed", at: at("08:00:00", 21) }, at("08:00:00", 28)),
];

const trun = (n, trigger, state, started, dur, extra = {}) => ({
  id: n,
  requestId: null,
  trigger,
  state,
  skipReason: null,
  waitReason: null,
  errorCode: null,
  exitCode: state === "failed" ? 1 : state === "skipped" ? null : 0,
  startedAt: ago(started),
  reportedAt: ago(started - dur),
  endedAt: state === "waiting_approval" ? null : ago(started - dur),
  ...extra,
});

// The pull request 418 has four runs: the run that opened it, a request of a person, an update, and a run that works now.
const PR_418 = "https://git.example.com/payments/checkout-api/pulls/418";
export const PR_RUN_ACTIVE = uid(9212);
export const TASK_RUNS = [
  trun(PR_RUN_ACTIVE, "manual", "running", 4, 0, { pullRequestNumber: 418, pullRequestUrl: PR_418, followUp: { cause: "request", round: 0 }, endedAt: null, exitCode: null }),
  // An update starts no sandbox, so its row has no exit code. A person starts it by hand.
  trun(uid(9211), "manual", "completed", 120, 5, { pullRequestNumber: 418, pullRequestUrl: PR_418, followUp: { cause: "update" }, exitCode: null }),
  trun(uid(9210), "manual", "completed", 300, 6, { pullRequestNumber: 418, pullRequestUrl: PR_418, followUp: { cause: "request" } }),
  trun(TASK_RUN_ID, "platform", "waiting_approval", since("09:35:00"), 13),
  trun(uid(9201), "cron", "completed", 653, 4),
  trun(uid(9202), "manual", "completed", 755, 9, { pullRequestNumber: 418, pullRequestUrl: PR_418 }),
  trun(uid(9203), "cron", "completed", 893, 3),
  trun(uid(9204), "platform", "completed", 985, 5),
  trun(uid(9205), "cron", "completed", 1133, 11, { pullRequestUrl: "https://git.example.com/payments/checkout-api/pulls/412" }),
  trun(uid(9206), "cron", "completed", 1373, 4),
  trun(uid(9207), "manual", "completed", 1700, 6),
];

const HEAD = sha(77);
/** The state of each pull request of the demo. A run of the pull request works now until its row ends. */
export const TASK_PULL_REQUEST = {
  number: 418,
  url: PR_418,
  branch: "varroa/fix-flaky-tests/4d2a6c8e0f17",
  base: "main",
  activeRun: PR_RUN_ACTIVE,
};

/** The prompt of each request of a person. A run with no request has no prompt. */
const PROMPTS = {
  [PR_RUN_ACTIVE]: "Keep the retry, and add a test for the timeout.",
  [uid(9210)]: "Shorten the retry delay to two seconds.",
};

/** taskSession is the session of one run of the first task, as the session route answers it. */
export const taskSession = (run) => ({
  id: run.id,
  kind: "agent_task",
  principal: `agent:${NS}/payments/tasks/${TASKS[0].name}`,
  tenant: "payments",
  cluster: "us-east",
  trigger: run.trigger,
  context: { route: "agent_task", task: TASKS[0].name, ...(PROMPTS[run.id] ? { inputs: { prompt: PROMPTS[run.id] } } : {}) },
  firstMessage: "",
  provider: "",
  model: "",
  keySource: "tenant",
  dataSharing: "none",
  state: run.state,
  skipReason: run.skipReason ?? null,
  promptTokens: 0,
  completionTokens: 0,
  steps: 0,
  startedAt: run.startedAt,
  endedAt: run.endedAt,
});

export const TASK_APPROVAL = {
  ...APPROVAL,
  id: uid(9250),
  sessionId: TASK_RUN_ID,
  callId: `pull-request-${uid(9251)}`,
  tool: "open_pull_request",
  targetKind: "none",
  targetRef: "",
  // The API gives empty text, not null, for a person and a reason that do not exist.
  resolvedBy: "",
  reason: "",
  requestedAt: at("09:48:00"),
  expiresAt: at("09:48:00", 23),
  arguments: {
    repo: "https://git.example.com/payments/checkout-api.git",
    base: "main",
    branch: `varroa/fix-flaky-tests/${TASK_RUN_ID.slice(-12)}`,
    title: "Wait for the refund webhook",
    body: "Waits for the second delivery.",
    sha256: "ab".repeat(32),
    head: HEAD,
    commits: [{ sha: HEAD, subject: "Fix the refund test" }],
    files: ["src/test/java/RefundServiceTest.java", "src/test/java/WebhookStub.java"],
    insertions: 24,
    deletions: 6,
  },
};

// ---- The agent tasks of the running build ----

// The entries have the form of internal/api/run_agent_tasks.go: the task has its bare name, and taskTenant names its owner.
// The platform group owns both tasks. The viewer can write there, so the approval bar has its buttons.
const buildTask = (stageId, name, runId, extra) => ({
  stepId: `${stageId}1`,
  attempt: 1,
  stageId,
  task: name,
  taskTenant: "platform",
  startMode: "waited",
  waited: true,
  runId,
  url: taskUrl(name, runId),
  approvalPending: false,
  ...extra,
});
export const RUNNING_TASKS = [
  buildTask("50", "review-change", REVIEW_RUN_ID, {
    state: "completed",
    exitCode: 0,
    result: { verdict: "changes", summary: "No test for a late delivery" },
    startedAt: ago(2.75),
    endedAt: ago(1.35),
  }),
  buildTask("60", "write-tests", BUILD_TASK_RUN_ID, { state: "waiting_approval", approvalPending: true, startedAt: ago(1.18) }),
];

export const BUILD_APPROVAL = {
  ...TASK_APPROVAL,
  id: uid(9602),
  sessionId: BUILD_TASK_RUN_ID,
  callId: `pull-request-${uid(9603)}`,
  requestedAt: ago(0.3),
  expiresAt: ahead(24 * 60),
  arguments: {
    ...TASK_APPROVAL.arguments,
    repo: "https://git.example.com/storefront/web-store.git",
    branch: `varroa/write-tests/${BUILD_TASK_RUN_ID.slice(-12)}`,
    title: "Test a late delivery",
    body: "Adds the test that the review asks for.",
    commits: [{ sha: HEAD, subject: "Test a late delivery" }],
    files: ["cart/delivery.test.ts"],
    insertions: 31,
    deletions: 0,
  },
};

// ---- Controllers ----

// Every controller of the demo is a classic one, so the controllers pages show no other kind.
const ctl = (cluster, name, namespace, host, over = {}) => ({
  cluster,
  name,
  namespace,
  phase: "Connected",
  endpoint: `https://${host}.example.com`,
  miteConnected: true,
  miteVersion: "0.42.0",
  version: "2.541.3",
  jenkinsVersion: "2.541.3",
  jenkinsHealth: "healthy",
  composedBundleRef: { name: "jenkins-baseline" },
  kind: "stateful",
  lastSeen: ago(0.2),
  createdAt: ago(200_000),
  ...over,
});
const asleep = { phase: "Hibernated", hibernated: true, miteConnected: false, jenkinsHealth: undefined, lastSeen: ago(190) };
const starting = { phase: "Provisioning", miteConnected: false, jenkinsVersion: undefined, miteVersion: undefined, jenkinsHealth: undefined, lastSeen: undefined, createdAt: ago(2) };

export const CONTROLLERS = [
  ctl("us-east", "billing-exports", "ci-billing", "billing", starting),
  ctl("us-east", "data-science", "ci-data", "data"),
  ctl("eu-west", "docs-publishing", "ci-docs", "docs", asleep),
  ctl("us-east", "legacy-monolith", "ci-legacy", "legacy", { version: "2.528.3", jenkinsVersion: "2.528.3" }),
  ctl("eu-west", "mobile-signing", "ci-mobile", "mobile"),
  ctl("us-east", "payment-gateway", "ci-payments", "pay"),
  ctl("us-east", "release-train", "ci-platform", "release"),
  ctl("eu-west", "web-platform", "ci-web", "web"),
  ctl("eu-west", "windows-builds", "ci-desktop", "windows", asleep),
];

const APPLY = (hash, timestamp, trigger, names) => ({ hash, timestamp, succeeded: true, trigger, sections: names.map((name) => ({ name, ok: true })) });
const ALL = ["jcasc", "plugins", "rbac", "items"];
const HASH = "8f41c07be2d95a36";
const release = CONTROLLERS.find((c) => c.name === "release-train");

export const CONTROLLER_DETAIL = {
  ...release,
  spec: { version: release.version, composedBundleRef: release.composedBundleRef },
  powerState: "Running",
  hibernated: false,
  certExpiry: "2027-03-14",
  desiredStateHash: HASH,
  reconciliationPolicy: { mode: "automatic", interval: "30s" },
  firstConnectedAt: ago(200_000),
  lastReconciledAt: ago(0.4),
  effectiveBundle: { name: "jenkins-baseline", namespace: release.namespace, builtIn: false },
  routingMode: "subdomain",
  headless: false,
  observability: { summary: { totalJobs: 64, runningBuilds: 2 }, freshness: { observedAt: ago(0.5), stale: false }, warnings: [], sources: [] },
  lastApplyResult: APPLY(HASH, ago(42), "bundle change", ALL),
  applyHistory: [APPLY(HASH, ago(42), "bundle change", ALL)],
  reconcileBlocked: { blocked: false },
  miteImageStatus: { image: "registry.example.com/varroa:0.42.0", stale: false },
  conditions: [],
};

const event = (minutes, type, source, message) => ({
  timestamp: ago(minutes),
  type,
  source,
  cluster: release.cluster,
  namespace: release.namespace,
  controller: release.name,
  message,
});
export const CONTROLLER_ACTIVITY = [
  event(4, "build.started", "jenkins", "Build #81 of web started"),
  event(11, "build.completed", "jenkins", "Build #92 of api completed: SUCCESS"),
  event(26, "build.completed", "jenkins", "Build #47 of ios completed: SUCCESS"),
  event(42, "composedbundle.updated", "api", "ComposedBundle jenkins-baseline updated in ci-platform"),
  event(58, "build.completed", "jenkins", "Build #91 of api completed: SUCCESS"),
];

export const BUNDLES = [
  { metadata: { name: "jenkins-baseline", namespace: release.namespace }, spec: { inputs: [] }, status: { phase: "Ready", errors: [], warnings: [] } },
];

export const CLUSTERS = [
  { name: "us-east", healthy: true, core: true, lastHeartbeat: ago(0.1), operatorVersion: "0.42.0", k8sVersion: "v1.34.2", controllerCount: 5, connectedCount: 4, state: "active" },
  { name: "eu-west", healthy: true, core: false, lastHeartbeat: ago(0.1), operatorVersion: "0.42.0", k8sVersion: "v1.34.2", controllerCount: 4, connectedCount: 2, state: "active" },
];
