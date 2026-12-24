// The checks of the text in a picture: forbidden words, text that is too small, and text that an edge cuts.
import { readFileSync } from "node:fs";

/** The smallest text of a picture, in CSS pixels at the display width. */
const MIN_TEXT = 11;
// Internal words of Varroa. The brochure does not use them.
const INTERNAL_WORDS = ["cells?", "mites?", "broods?", "mesh", "core", "smoke"];

/** The private names come from the pattern of the export gate, so this file does not repeat them. */
function forbidden(gateFile) {
  const pattern = readFileSync(gateFile, "utf8").match(/^_EXPORT_GATE_PATTERN='([^']+)'$/m)?.[1];
  if (!pattern) throw new Error(`the name pattern of the export gate is not in ${gateFile}`);
  return new RegExp(`\\b(?:${INTERNAL_WORDS.join("|")})\\b|${pattern}`, "i");
}

/**
 * Runs in the page. It returns each visible text in the clip: its words, its font size, and its box.
 * A text that a scroll box or a hidden box cuts gets the box of its visible part.
 */
export function collectText(clip) {
  const found = [];
  const shown = (rect, el) => {
    let box = { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
    for (let p = el; p; p = p.parentElement) {
      const style = getComputedStyle(p);
      if (style.visibility === "hidden" || style.display === "none" || Number(style.opacity) === 0) return null;
      if (!/(auto|scroll|hidden|clip)/.test(style.overflow) || p === document.body || p === document.documentElement) continue;
      const r = p.getBoundingClientRect();
      box = { left: Math.max(box.left, r.left), top: Math.max(box.top, r.top), right: Math.min(box.right, r.right), bottom: Math.min(box.bottom, r.bottom) };
    }
    const inClip = box.right > clip.x && box.left < clip.x + clip.width && box.bottom > clip.y && box.top < clip.y + clip.height;
    return inClip && box.right - box.left > 1 && box.bottom - box.top > 1 ? box : null;
  };
  const add = (text, rect, el, pseudo) => {
    const box = /[\p{L}\p{N}]/u.test(text) && shown(rect, el);
    if (box) found.push({ text: text.trim(), size: parseFloat(getComputedStyle(el, pseudo).fontSize), ...box });
  };
  const range = document.createRange();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const el = node.parentElement;
    if (!node.data.trim() || el.closest("option, script, style")) continue;
    range.selectNodeContents(node);
    // One rectangle for each line of the text.
    for (const rect of range.getClientRects()) add(node.data, rect, el);
  }
  for (const el of document.querySelectorAll("input, textarea, select")) {
    const text = el instanceof HTMLSelectElement ? el.selectedOptions[0]?.text : el.value || el.placeholder;
    if (text) add(text, el.getBoundingClientRect(), el);
  }
  for (const el of document.querySelectorAll("[data-label]")) {
    if (/^(none|normal)$/.test(getComputedStyle(el, "::before").content)) continue;
    add(el.dataset.label, el.getBoundingClientRect(), el, "::before");
  }
  return found;
}

/** Returns the problems of the text of one picture. `scale` is the display width divided by the clip width. */
export function textProblems(texts, clip, scale, gateFile) {
  const bad = forbidden(gateFile);
  const problems = new Set();
  const short = (text) => (text.length > 60 ? `${text.slice(0, 60)}…` : text);
  for (const t of texts) {
    const word = t.text.match(bad)?.[0];
    if (word) problems.add(`the text "${short(t.text)}" holds the forbidden word "${word}"`);
    // The bottom edge can cut a line, because the landing page also cuts there.
    if (t.left < clip.x - 1 || t.right > clip.x + clip.width + 1) problems.add(`the left or right edge cuts the text "${short(t.text)}"`);
    if (t.top < clip.y - 3) problems.add(`the top edge cuts the text "${short(t.text)}"`);
  }
  const small = texts.filter((t) => t.size * scale < MIN_TEXT - 0.01).sort((a, b) => a.size - b.size);
  if (small.length > 0) {
    const names = [...new Set(small.map((t) => `"${short(t.text)}"`))].slice(0, 5).join(", ");
    problems.add(`${small.length} text(s) are smaller than ${MIN_TEXT} px at the display width. The smallest has ${(small[0].size * scale).toFixed(1)} px. The first ones: ${names}`);
  }
  return [...problems];
}
