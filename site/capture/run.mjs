// Makes the brochure pictures from the present dashboard: `npm run pictures` in site/.
//
//   npm run pictures                          every picture, in the light theme and then in the dark theme
//   npm run pictures -- pipelines build       only these pictures, desktop and phone
//   npm run pictures -- --out /tmp/pictures   write to another directory, for a look before a change
//
// The command starts a mock API with invented data and the Vite server of frontend/, and it stops both.
// It never reads a live server. A picture with a problem is not written, and the command then ends with exit code 1.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { collectText, textProblems } from "./checks.mjs";
import { NOW } from "./demo-data.mjs";
import { CARD_ALT, CARD_PICTURE, PICTURES, renderCard } from "./pictures.mjs";
import { startMockApi } from "./server.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.dirname(here);
const root = path.dirname(site);
const frontend = path.join(root, "frontend");
const gate = path.join(root, "hack", "lib-export-gate.sh");

const INSTALL_TOOLS = "Run in site/:\n  npm ci --prefix capture\n  npx --prefix capture playwright install chromium";
// Device pixels for each CSS pixel of the page that shows the picture.
const DENSITY = { desktop: 2, phone: 3 };
const QUALITY = 90;
const READY_TIMEOUT = 15_000;
// A crop with no content has fewer bytes than this.
const MIN_BYTES = 8 * 1024;

function stop(message) {
  console.error(`pictures: ${message}`);
  process.exit(1);
}

const { values: flags, positionals: only } = parseArgs({ allowPositionals: true, options: { out: { type: "string" } } });
const unknown = only.filter((name) => name !== "og-image" && !PICTURES.some((p) => p.name === name));
if (unknown.length > 0) stop(`no picture has the name ${unknown.join(", ")}. The names are ${[...PICTURES.map((p) => p.name), "og-image"].join(", ")}.`);
const wanted = (name) => only.length === 0 || only.includes(name);

if (!existsSync(frontend) || !existsSync(gate)) stop("frontend/ and hack/ are not here. The command runs only in the repository of the dashboard.");
if (!existsSync(path.join(frontend, "node_modules", "vite"))) stop("the packages of frontend/ are not installed. Run: npm ci --prefix ../frontend");
const playwright = await import("playwright").catch(() => stop(`Playwright is not installed. ${INSTALL_TOOLS}`));

const pictureDir = flags.out ? path.resolve(flags.out) : path.join(site, "src", "assets", "product");
const cardFile = flags.out ? path.join(pictureDir, "og-image.png") : path.join(site, "src", "assets", "og-image.png");
mkdirSync(pictureDir, { recursive: true });

// The dashboard names system fonts, and Inter and JetBrains Mono after them. The page gets these two as web fonts, so
// a picture does not depend on the fonts of the computer. A Mac still uses its own system fonts.
const font = (dir, file) => readFileSync(path.join(here, "node_modules", "@fontsource-variable", dir, "files", file)).toString("base64");
const fonts = [
  ["Inter", font("inter", "inter-latin-wght-normal.woff2")],
  ["JetBrains Mono", font("jetbrains-mono", "jetbrains-mono-latin-wght-normal.woff2")],
];

const api = await startMockApi();
let vite;
let browser;
const problems = [];
try {
  vite = await startDashboard(api.url);
  const app = `http://127.0.0.1:${vite.httpServer.address().port}`;
  browser = await playwright.chromium.launch().catch((err) => {
    throw new Error(/Executable doesn't exist/.test(err.message) ? `Playwright has no browser. ${INSTALL_TOOLS}` : err.message);
  });
  for (const theme of ["light", "dark"]) {
    for (const picture of PICTURES.filter((p) => wanted(p.name))) {
      for (const form of ["desktop", "phone"]) await take(app, picture, form, theme);
    }
    if (theme === "light" && wanted("og-image")) await takeCard();
  }
} catch (err) {
  problems.push(err.message);
} finally {
  await browser?.close();
  await vite?.close();
  await api.close();
}
if (problems.length > 0) stop(`${problems.length} problem(s). The files of these pictures did not change.\n- ${problems.join("\n- ")}`);

/** Starts the Vite server of frontend/ on a free port, with its API proxy on the mock API. */
async function startDashboard(apiUrl) {
  process.env.VARROA_API_URL = apiUrl;
  const { createServer } = await import(pathToFileURL(path.join(frontend, "node_modules", "vite", "dist", "node", "index.js")).href);
  const server = await createServer({
    root: frontend,
    configFile: path.join(frontend, "vite.config.ts"),
    cacheDir: path.join(frontend, "node_modules", ".vite-pictures"),
    logLevel: "error",
    server: { host: "127.0.0.1", port: 0, hmr: false, watch: null },
  });
  return server.listen();
}

/** Opens a page with the frozen clock, the theme, and the fonts. */
async function openPage({ viewport, scale, theme, phone = false, storage = {} }) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: scale,
    isMobile: phone,
    hasTouch: phone,
    timezoneId: "UTC",
    locale: "en-US",
    colorScheme: theme,
    reducedMotion: "reduce",
  });
  await context.addInitScript(
    ({ entries, faces }) => {
      for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
      for (const [family, data] of faces) {
        const face = new FontFace(family, `url(data:font/woff2;base64,${data})`, { weight: "100 900", featureSettings: '"liga" 0, "calt" 0' });
        document.fonts.add(face);
        void face.load();
      }
    },
    { entries: { "varroa-theme": theme, "varroa-id-hint": "demo", ...storage }, faces: fonts },
  );
  const page = await context.newPage();
  page.setDefaultTimeout(READY_TIMEOUT);
  await page.clock.setFixedTime(NOW);
  return page;
}

/** Takes one picture. It writes the file only when the picture has no problem. */
async function take(app, picture, form, theme) {
  const file = `${picture.name}${form === "phone" ? "-phone" : ""}${theme === "dark" ? "-dark" : ""}.webp`;
  const shot = picture[form];
  const density = DENSITY[form];
  const found = [];
  api.unserved.clear();
  const scale = (density * shot.display) / shot.clip.width;
  const page = await openPage({ viewport: shot.viewport, scale, theme, phone: shot.mobile, storage: shot.storage });
  try {
    page.on("pageerror", (err) => found.push(`the page threw "${err.message}"`));
    await page.goto(app + shot.url, { timeout: 60_000 });
    const corner = await shot.prepare(page);
    await page.mouse.move(0, 0);
    await page.evaluate(() => document.activeElement?.blur());
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(800);
    const clip = { x: Math.round(corner.x), y: Math.round(corner.y), ...shot.clip };
    if (clip.x < 0 || clip.y < 0 || clip.x + clip.width > shot.viewport.width || clip.y + clip.height > shot.viewport.height) {
      found.push(`the crop ${JSON.stringify(clip)} is not in the viewport`);
    }
    found.push(...textProblems(await page.evaluate(collectText, clip), clip, shot.display / clip.width, gate));
    if (found.length > 0 || api.unserved.size > 0) return;
    // The browser counts this clip from the top of the document, and `clip` counts from the top of the window.
    const scrolled = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }));
    const cdp = await page.context().newCDPSession(page);
    // A new session does not have the device metrics of the page. Without them, the file has one pixel for each CSS pixel.
    await cdp.send("Emulation.setDeviceMetricsOverride", { ...shot.viewport, deviceScaleFactor: scale, mobile: Boolean(shot.mobile) });
    const { data } = await cdp.send("Page.captureScreenshot", { format: "webp", quality: QUALITY, clip: { ...clip, x: clip.x + scrolled.x, y: clip.y + scrolled.y, scale: 1 } });
    const bytes = Buffer.from(data, "base64");
    if (bytes.length < MIN_BYTES) return void found.push(`the picture has only ${bytes.length} bytes, so it is almost empty`);
    const size = await measure(page, "image/webp", data);
    if (Math.abs(size.width - density * shot.display) > 1) return void found.push(`the file is ${size.width} px wide, and it must be ${density * shot.display} px wide`);
    save(path.join(pictureDir, file), bytes, size, picture.alt[form]);
  } catch (err) {
    found.push(`the page did not come to the state of the picture: ${err.message.split("\n")[0]}`);
  } finally {
    // This runs after a timeout too, because a missing route is the usual cause of one.
    for (const route of api.unserved) found.push(`the mock API does not serve ${route}. Add it to capture/server.mjs`);
    problems.push(...found.map((text) => `${file}: ${text}`));
    await page.context().close();
  }
}

/** Takes the social card. It shows one of the light pictures. */
async function takeCard() {
  const source = path.join(pictureDir, `${CARD_PICTURE}.webp`);
  if (!existsSync(source)) return void problems.push(`og-image.png: it shows ${CARD_PICTURE}.webp, and that picture does not exist`);
  const page = await openPage({ viewport: { width: 1200, height: 630 }, scale: 1, theme: "light" });
  await page.setContent(renderCard(readFileSync(source).toString("base64"), font("hanken-grotesk", "hanken-grotesk-latin-wght-normal.woff2")));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const bytes = await page.screenshot();
  save(cardFile, bytes, await measure(page, "image/png", bytes.toString("base64")), CARD_ALT);
  await page.context().close();
}

/** Returns the real size of an image file, in pixels. */
function measure(page, type, base64) {
  return page.evaluate(async ([type, base64]) => {
    const image = new Image();
    image.src = `data:${type};base64,${base64}`;
    await image.decode();
    return { width: image.naturalWidth, height: image.naturalHeight };
  }, [type, base64]);
}

/** Writes one file, prints its size, and records it in pictures.json with the date of today. */
function save(file, data, { width, height }, alt) {
  writeFileSync(file, data);
  const shown = path.relative(process.cwd(), file);
  console.log(`${shown.startsWith("..") ? file : shown}  ${width} x ${height}  ${Math.round(data.length / 1024)} KiB`);
  const list = path.join(pictureDir, "pictures.json");
  const entries = existsSync(list) ? JSON.parse(readFileSync(list, "utf8")) : [];
  const name = path.basename(file);
  const taken = new Date().toISOString().slice(0, 10);
  const rest = entries.filter((e) => e.name !== name);
  writeFileSync(list, `${JSON.stringify([...rest, { name, taken, width, height, alt }].sort((a, b) => a.name.localeCompare(b.name)), null, 2)}\n`);
}
