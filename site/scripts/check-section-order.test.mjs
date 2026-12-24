import { test } from "node:test";
import assert from "node:assert/strict";

import {
  EXPECTED_ORDER,
  hiddenText,
  internalWords,
  internalWordsOf,
  missingWays,
  scaleFigures,
  sectionOrder,
  visibleText,
  waysFrom,
} from "./check-section-order.mjs";

const page = (classes) =>
  classes.map((c) => `<section class="varroa-shell ${c}"><h2>x</h2></section>`).join("");

test("sectionOrder reports the sections in document order", () => {
  assert.deepEqual(sectionOrder(page(EXPECTED_ORDER)), EXPECTED_ORDER);
});

test("sectionOrder detects the products below another section", () => {
  const [hero, products, agents, ...rest] = EXPECTED_ORDER;
  const order = [hero, agents, products, ...rest];
  assert.deepEqual(sectionOrder(page(order)), order);
  assert.notDeepEqual(order, EXPECTED_ORDER);
});

test("sectionOrder shows an unlisted section and a second copy", () => {
  const html = page(["varroa-hero", "varroa-hero"]) + '<section class="varroa-new"></section><section></section>';
  assert.deepEqual(sectionOrder(html), ["varroa-hero", "varroa-hero", 'unlisted "varroa-new"', 'unlisted ""']);
});

test("internalWords finds the words that a visitor cannot know", () => {
  assert.deepEqual(internalWords("Each Tenant has a cell in the record store."), ["tenant", "cell", "record store"]);
  assert.deepEqual(internalWords("A cancelled build, a limited key, an excellent log."), []);
});

test("hiddenText reads names and the head", () => {
  const html = '<meta name="description" content="one"><img alt="two" src="cell.webp"><nav aria-label="three">four</nav>';
  assert.equal(hiddenText(html), "one three");
});

test("internalWordsOf accepts a tenant in a picture text only", () => {
  assert.deepEqual(internalWordsOf('<img alt="Six tenants and one cell." src="mite.webp">'), ["cell"]);
  assert.deepEqual(internalWordsOf('<nav aria-label="Tenants"><p>A mite</p></nav>'), ["mite", "tenants"]);
});

const table = `## Choose a way to connect

| Way | Page |
|---|---|
| Your own client | [Connect a client](connecting.md) |
| An agent task | [Agent tasks](agent-tasks.md#start) |

## What every agent shares

| Other | [Tools](tools.md) |
`;

test("waysFrom reads the name and the page of each row of the one table", () => {
  assert.deepEqual(waysFrom(table), [
    { name: "Your own client", href: "/docs/agents/connecting/" },
    { name: "An agent task", href: "/docs/agents/agent-tasks/" },
  ]);
  assert.deepEqual(waysFrom("# No table"), []);
});

test("missingWays names each way that has no section", () => {
  const ways = waysFrom(table.replace("| An agent", "| A robot | [Robots](https://example.com) |\n| An agent"));
  const hero = '<section><a href="/docs/agents/agent-tasks/">x</a></section>';
  const client = '<section><a href="/docs/agents/connecting/">x</a></section>';
  assert.deepEqual(missingWays(hero + client, ways), [
    'no section for "A robot" (its row links no page of docs/agents/)',
    'no section for "An agent task" (/docs/agents/agent-tasks/)',
  ]);
});

test("missingWays wants one section for each way, in order", () => {
  const ways = waysFrom(table);
  const [client, task] = ways.map(({ href }) => `<section><a href="${href}">x</a></section>`);
  const hero = "<section></section>";
  assert.deepEqual(missingWays(hero + client + task, ways), []);
  assert.deepEqual(missingWays(hero + task + client, ways), ["2 sections for 2 ways, or a different order"]);
  assert.deepEqual(missingWays(hero + client + task + client, ways), ["3 sections for 2 ways, or a different order"]);
});

test("scaleFigures catches ratio, percentage, percentile, and mean-latency shapes", () => {
  assert.deepEqual(scaleFigures("394/400 controllers"), ["394/400"]);
  assert.deepEqual(scaleFigures("reached 99% convergence"), ["99%"]);
  assert.deepEqual(scaleFigures("15s p95 across cohorts"), ["p95"]);
  assert.deepEqual(scaleFigures("~10s mean install"), ["~10s mean"]);
});

test("scaleFigures does not fire on version strings or ordinary copy", () => {
  assert.deepEqual(scaleFigures('version: "2.516.3"'), []);
  assert.deepEqual(scaleFigures("Run a job and read the result."), []);
  assert.deepEqual(scaleFigures("Build #1 queued, then SUCCESS"), []);
});

test("visibleText strips markup, scripts, and styles", () => {
  const html = '<style>.a{content:"99%"}</style><script>var x="1/2"</script><p>Hello</p>';
  const text = visibleText(html);
  assert.ok(text.includes("Hello"));
  assert.deepEqual(scaleFigures(text), [], "figures inside script/style are not copy");
});
