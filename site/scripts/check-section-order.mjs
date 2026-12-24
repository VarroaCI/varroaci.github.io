#!/usr/bin/env node
// Checks the sections and the words of the brochure pages in the built output.
//
// The three products stand directly under the hero of `/`. A comment in
// index.astro cannot enforce that, so this check reads dist/. It also checks
// that `/` uses no internal Varroa word, that the brochure carries no scale
// figure, and that /agents has one section for each way to use an agent that
// docs/agents/overview.md lists.

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const DIST = fileURLToPath(new URL("../dist", import.meta.url));
const OVERVIEW = fileURLToPath(new URL("../../docs/agents/overview.md", import.meta.url));

/** The class of each section of `/`, in the required order. */
export const EXPECTED_ORDER = [
  "varroa-hero",
  "varroa-products",
  "varroa-agents",
  "varroa-limits",
  "varroa-jenkins",
  "varroa-install",
];

/** The class of each section in document order. An unlisted section shows as its full class. */
export function sectionOrder(html) {
  return [...html.matchAll(/<section\b([^>]*)>/g)].map(([, attributes]) => {
    const classes = attributes.match(/\bclass="([^"]*)"/)?.[1] ?? "";
    return classes.split(/\s+/).find((c) => EXPECTED_ORDER.includes(c)) ?? `unlisted "${classes}"`;
  });
}

/**
 * Scale-figure shapes that must not appear in brochure copy: "394/400", "99%",
 * "15s p95", "~10s mean". Deliberately narrow, so ordinary copy and version strings
 * such as "2.516.3" do not trip it.
 */
export function scaleFigures(text) {
  const patterns = [
    /\b\d{2,4}\s*\/\s*\d{2,4}\b/g, // 394/400
    /\b\d{1,3}(?:\.\d+)?%/g, // 99%
    /\bp9[059]\b/gi, // p95
    /~?\s*\d+(?:\.\d+)?\s*(?:ms|s)\s+(?:mean|median|avg|average)\b/gi,
  ];
  return patterns.flatMap((re) => [...text.matchAll(re)].map((m) => m[0].trim()));
}

/** The words that a visitor of `/` cannot know. */
export function internalWords(text) {
  return [...text.matchAll(/\b(?:cells?|mites?|broods?|mesh(?:es)?|tenants?|record stores?|ledgers?)\b/gi)].map((m) =>
    m[0].toLowerCase(),
  );
}

/** Visible text only. Markup attributes and inline script/style are not copy. */
export function visibleText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/\s+/g, " ");
}

/** The text of a page that is not on its surface: names and the head. */
export function hiddenText(html) {
  return [...html.matchAll(/\s(?:aria-label|content)="([^"]*)"/g)].map((m) => m[1]).join(" ");
}

/** The texts of the pictures. */
export function pictureText(html) {
  return [...html.matchAll(/\salt="([^"]*)"/g)].map((m) => m[1]).join(" ");
}

/** The internal words of a page. A picture can name a tenant, because the dashboard has that label. */
export function internalWordsOf(html) {
  return [
    ...internalWords(`${visibleText(html)} ${hiddenText(html)}`),
    ...internalWords(pictureText(html)).filter((word) => !word.startsWith("tenant")),
  ];
}

/** The handbook page of each row of the table "Choose a way to connect". */
export function waysFrom(markdown) {
  const section = markdown.split("## Choose a way to connect")[1]?.split("\n## ")[0] ?? "";
  return [...section.matchAll(/^\|.*\]\(([\w-]+)\.md\)\s*\|\s*$/gm)].map((m) => `/docs/agents/${m[1]}/`);
}

/** Each way whose section is missing from /agents or out of order. The hero is section 0. */
export function missingWays(html, ways) {
  const sections = html.split(/<section\b/).slice(2);
  const failures = ways.filter((href, i) => !sections[i]?.includes(`href="${href}"`));
  if (sections.length !== ways.length) failures.push(`${sections.length} sections for ${ways.length} ways`);
  return failures;
}

function main() {
  const read = (page) => {
    const file = join(DIST, page);
    if (!existsSync(file)) {
      console.error(`check-section-order: dist/${page} not found. Run after astro build.`);
      process.exit(1);
    }
    return readFileSync(file, "utf8");
  };

  const failures = [];
  const home = read("index.html");
  const agents = read("agents/index.html");

  const order = sectionOrder(home);
  if (order.join() !== EXPECTED_ORDER.join()) {
    failures.push(`the section order of / is [${order.join(", ")}], expected [${EXPECTED_ORDER.join(", ")}]`);
  }

  const words = internalWordsOf(home);
  if (words.length) failures.push(`/ uses internal words: ${[...new Set(words)].join(", ")}`);

  const ways = waysFrom(readFileSync(OVERVIEW, "utf8"));
  if (!ways.length) failures.push('docs/agents/overview.md has no table under "Choose a way to connect"');
  const missing = missingWays(agents, ways);
  if (missing.length) {
    failures.push(`/agents does not have one section for each way of docs/agents/overview.md: ${missing.join(", ")}`);
  }

  for (const [page, html] of [["/", home], ["/agents", agents], ["/compare", read("compare/index.html")]]) {
    const figures = scaleFigures(visibleText(html));
    if (figures.length) failures.push(`${page} carries scale figures: ${[...new Set(figures)].join(", ")}`);
  }

  if (failures.length) {
    console.error("check-section-order:");
    for (const f of failures) console.error(`  ${f}`);
    process.exit(1);
  }
  console.log(
    `check-section-order: order ${EXPECTED_ORDER.join(" -> ")}, ${ways.length} ways on /agents, no internal words, no scale figures`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
