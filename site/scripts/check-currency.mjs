#!/usr/bin/env node
// Checks the dates of the brochure: the `verified` date of each row of
// /compare, and the `taken` date of each picture.
//
// Time passes without a change, so a date over its limit is only a warning.
// `--strict` makes it an error, and the weekly run passes that flag. A picture
// with no valid date, or a date more than one day ahead of today, is always an
// error, because only a hand edit causes it.
//
// Each date comes from a file. A shallow checkout and the site repository do
// not have the git history of the pictures.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { isValidIsoDate, parseCompareYaml } from "./validate-compare.mjs";

/** The limits of the brochure, in days. */
export const VERIFIED_LIMIT_DAYS = 90;
export const PICTURE_LIMIT_DAYS = 90;

const ROWS_FILE = "src/data/compare.yaml";
const PICTURES_FILE = "src/assets/product/pictures.json";

/** The days from one date to a later one. Both have the form YYYY-MM-DD. */
const daysBetween = (from, to) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

/** A date more than one day after `today`. The day ahead allows for a time zone ahead of UTC. */
const isFuture = (date, today) => daysBetween(date, today) < -1;

/**
 * The GitHub Actions line of each problem on the day `today`. The files of one
 * picture (light, dark, desktop, phone) show as one name, the name that
 * `npm run pictures` takes.
 */
export function currencyProblems({ rows, pictures, today, strict = false }) {
  const level = strict ? "error" : "warning";
  const problems = [];

  const undated = pictures.filter((p) => !isValidIsoDate(p.taken) || isFuture(p.taken, today));
  if (undated.length) {
    const names = undated.map((p) => p.name).join(", ");
    problems.push(`::error file=site/${PICTURES_FILE}::No valid "taken" date for ${names}. Run "npm run pictures" in site/.`);
  }

  const futureRows = rows.filter((row) => isValidIsoDate(row.verified) && isFuture(row.verified, today));
  if (futureRows.length) {
    const names = futureRows.map((row) => `"${row.feature}" (${row.verified})`).join(", ");
    problems.push(
      `::error file=site/${ROWS_FILE}::/compare has rows whose "verified" date is in the future: ${names}. Set each date to the day its source was checked.`,
    );
  }

  const oldRows = rows.filter((row) => daysBetween(row.verified, today) > VERIFIED_LIMIT_DAYS);
  if (oldRows.length) {
    const names = oldRows.map((row) => `"${row.feature}" (${row.verified})`).join(", ");
    problems.push(
      `::${level} file=site/${ROWS_FILE}::/compare has rows with a "verified" date more than ${VERIFIED_LIMIT_DAYS} days old: ${names}. Check each row against its source, then set its date.`,
    );
  }

  const oldPictures = pictures.filter((p) => daysBetween(p.taken, today) > PICTURE_LIMIT_DAYS);
  if (oldPictures.length) {
    const names = [...new Set(oldPictures.map((p) => p.name.replace(/(-phone)?(-dark)?\.\w+$/, "")))].join(", ");
    problems.push(
      `::${level} file=site/${PICTURES_FILE}::/ and /agents have pictures more than ${PICTURE_LIMIT_DAYS} days old: ${names}. Run "npm run pictures" in site/.`,
    );
  }
  return problems;
}

function main() {
  const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
  const rows = parseCompareYaml(read(ROWS_FILE));
  const pictures = JSON.parse(read(PICTURES_FILE));
  const today = new Date().toISOString().slice(0, 10);

  const problems = currencyProblems({ rows, pictures, today, strict: process.argv.includes("--strict") });
  for (const problem of problems) console.log(problem);
  if (problems.some((problem) => problem.startsWith("::error"))) process.exit(1);
  console.log(`check-currency: ${rows.length} rows, ${pictures.length} pictures, ${problems.length} warning(s)`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
