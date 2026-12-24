import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  anchorsIn,
  builtRoutes,
  internalHrefs,
  isAssetPath,
  mainOf,
  routeForPage,
  touchingLinks,
} from "./check-brochure-links.mjs";

test("builtRoutes maps index.html to a directory route", () => {
  const dist = mkdtempSync(join(tmpdir(), "dist-"));
  mkdirSync(join(dist, "docs", "install"), { recursive: true });
  writeFileSync(join(dist, "index.html"), "<html></html>");
  writeFileSync(join(dist, "docs", "install", "index.html"), "<html></html>");
  writeFileSync(join(dist, "404.html"), "<html></html>");

  const routes = builtRoutes(dist);
  assert.ok(routes.has("/"), "root route");
  assert.ok(routes.has("/docs/install/"), "nested route");
  assert.ok(routes.has("/404/"), "bare .html becomes a route");
});

test("internalHrefs collects site-relative links and skips external ones", () => {
  const src = [
    '<a href="/docs/install/">Get started</a>',
    '<a href="https://github.com/VarroaCI/varroaci.github.io">GitHub</a>',
    '<a href="mailto:x@example.com">Mail</a>',
    '<a href="/compare/#migration">Compare</a>',
  ].join("\n");

  const hrefs = internalHrefs(src);
  assert.deepEqual(hrefs, ["/docs/install/", "/compare/#migration"]);
});

test("internalHrefs skips template-interpolated hrefs", () => {
  const src = "<a href={`${base}/x/`}>x</a>";
  assert.deepEqual(internalHrefs(src), []);
});

test("anchorsIn finds id and name targets", () => {
  const html = '<h2 id="measured-at-scale">M</h2><a name="legacy"></a>';
  const anchors = anchorsIn(html);
  assert.ok(anchors.has("measured-at-scale"));
  assert.ok(anchors.has("legacy"));
  assert.ok(!anchors.has("absent"));
});

test("isAssetPath distinguishes asset files from extensionless routes", () => {
  assert.equal(isAssetPath("/favicon.svg"), true);
  assert.equal(isAssetPath("/docs-examples/controller-class.yaml"), true);
  assert.equal(isAssetPath("/compare/"), false);
  assert.equal(isAssetPath("/docs/agents/overview/"), false);
  // .html resolves as a route, not an asset.
  assert.equal(isAssetPath("/compare/index.html"), false);
  // A dotted directory name must not read as an extension.
  assert.equal(isAssetPath("/docs/v1.2/guide/"), false);
});

test("routeForPage maps page files to their built routes", () => {
  assert.equal(routeForPage("index.astro"), "/");
  assert.equal(routeForPage("compare.astro"), "/compare/");
});

test("mainOf leaves out the header and footer menus", () => {
  const html = '<header><a href="/a/">A</a><a href="/b/">B</a></header><main class="x"><p>Copy</p></main><footer></footer>';
  assert.equal(mainOf(html), '<main class="x"><p>Copy</p></main>');
  assert.equal(mainOf("<p>No main</p>"), "");
});

test("touchingLinks reports a link that touches a word, punctuation, or an inline element", () => {
  const cases = [
    '<p>email<a href="mailto:x@example.com">x@example.com</a>.</p>',
    '<p>The terms are public:<a href="/t/">x@example.com</a></p>',
    '<p>Read it;<a href="/t/">x@example.com</a></p>',
    '<p>the <a href="/t/">x@example.com</a>and more</p>',
    '<p>the <code>ref</code><a href="/t/">x@example.com</a></p>',
    '<p>the <a href="/t/">x@example.com</a><code>ref</code></p>',
  ];
  for (const html of cases) assert.deepEqual(touchingLinks(html), ["x@example.com"], html);
});

test("touchingLinks reports both of two links that run together", () => {
  const html = '<p><a href="/a/">Tenant agents</a><a href="/b/">Tenant agent safety</a></p>';
  assert.deepEqual(touchingLinks(html), ["Tenant agents", "Tenant agent safety"]);
});

test("touchingLinks accepts correct spacing, punctuation, blocks, and buttons", () => {
  const cases = [
    '<p>email <a href="/a/">one</a>, <a href="/b/">two</a>.</p>',
    '<p>(<a href="/a/">one</a>)</p>',
    '<p>&quot;<a href="/a/">one</a>&quot;</p>',
    '<p>&#39;<a href="/a/">one</a>&#39;</p>',
    '<p>Copy.</p><a href="/a/">one</a></section>',
    '<strong>Bundles are <a href="/a/">one</a>.</strong> More.',
    '<a class="varroa-cta varroa-cta--primary" href="/a/">one</a><a class="varroa-cta" href="/b/">two</a>',
  ];
  for (const html of cases) assert.deepEqual(touchingLinks(html), [], html);
});
