import { test } from "node:test";
import assert from "node:assert/strict";

import { currencyProblems, PICTURE_LIMIT_DAYS, VERIFIED_LIMIT_DAYS } from "./check-currency.mjs";

const TODAY = "2026-06-30";
const daysAgo = (days) => new Date(Date.parse(TODAY) - days * 86_400_000).toISOString().slice(0, 10);

const row = (feature, age) => ({ feature, verified: daysAgo(age) });
const picture = (name, age) => ({ name, taken: daysAgo(age) });
const check = (rows, pictures, strict) => currencyProblems({ rows, pictures, today: TODAY, strict });

test("a date at its limit has no problem", () => {
  const rows = [row("RBAC", VERIFIED_LIMIT_DAYS), row("Bundles", 0)];
  assert.deepEqual(check(rows, [picture("build.webp", PICTURE_LIMIT_DAYS)], true), []);
});

test("an old row is a warning that names the page, the row, and its date", () => {
  const problems = check([row("RBAC", VERIFIED_LIMIT_DAYS + 1), row("Bundles", 1)], []);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^::warning file=site\/src\/data\/compare\.yaml::\/compare .*"RBAC" \(2026-03-31\)\./);
  assert.doesNotMatch(problems[0], /Bundles/);
});

test("the old files of one picture are one name in one warning", () => {
  const names = ["build-dark.webp", "build-phone-dark.webp", "build-phone.webp", "build.webp", "og-image.png"];
  const old = names.map((name) => picture(name, PICTURE_LIMIT_DAYS + 1));
  const problems = check([], [...old, picture("assistant.webp", 1)]);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^::warning file=site\/src\/assets\/product\/pictures\.json::.* days old: build, og-image\. Run/);
});

test("strict makes each old date an error", () => {
  const problems = check([row("RBAC", 400)], [picture("build.webp", 400)], true);
  assert.deepEqual(problems.map((p) => p.split(" ")[0]), ["::error", "::error"]);
});

test("a picture with no valid date is an error without strict", () => {
  const problems = check([], [{ name: "build.webp" }, { name: "task.webp", taken: "2026-06-31" }, picture("ok.webp", 1)]);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^::error .* for build\.webp, task\.webp\./);
});

test("a row two days ahead is an error without strict", () => {
  const problems = check([row("RBAC", -2)], []);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^::error file=site\/src\/data\/compare\.yaml::.*"verified" date is in the future: "RBAC" \(2026-07-02\)/);
});

test("a row one day ahead has no problem", () => {
  assert.deepEqual(check([row("RBAC", -1)], [], true), []);
});

test("a picture two days ahead is in the no valid date error", () => {
  const problems = check([], [picture("build.webp", -2), picture("ok.webp", 1)]);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^::error .* for build\.webp\./);
});
