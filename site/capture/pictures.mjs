// The brochure pictures: what each one shows, how it is taken, and its alternative text.
//
// Each picture has a desktop form and a phone form. A form has these fields:
//   display    the width of the picture on the page, in CSS pixels
//   viewport   the size of the browser window
//   clip       the size of the crop, in CSS pixels of the dashboard. `display / clip.width` is the zoom.
//   prepare    brings the page to the state of the picture, and returns the top left corner of the crop
// The same crop serves the light theme and the dark theme. A crop shows no sidebar and no top bar.
import * as d from "./demo-data.mjs";

const COLLAPSED = { "varroa-sidebar-collapsed": "true" };
const FAILED_BUILD = 214;
const RUNNING_BUILD = 388;

const buildUrl = (number) => {
  const run = d.RUNS.find((r) => r.buildNumber === number);
  return `/pipelines/${run.tenant}/${encodeURIComponent(run.jobPath)}/${run.runId}`;
};
const APPROVAL_URL = `/pipelines/payments/tasks/${d.TASKS[0].name}?namespace=${d.TASKS[0].namespace}&tab=approvals`;

const CONTROLLER_URL = `/controllers/${d.CONTROLLER_DETAIL.cluster}/${d.CONTROLLER_DETAIL.namespace}/${d.CONTROLLER_DETAIL.name}`;

/** Returns the top left corner of an element, moved by dx and dy. It waits until the element stands still, because a page moves while it fades in. */
async function corner(locator, dx = 0, dy = 0) {
  await locator.first().waitFor();
  let last;
  for (let same = 0; same < 4; ) {
    const box = await locator.first().boundingBox();
    same = last && box.x === last.x && box.y === last.y ? same + 1 : 0;
    last = box;
    await locator.page().waitForTimeout(100);
  }
  return { x: last.x + dx, y: last.y + dy };
}

/** Scrolls the log so that the top edge of its box cuts no line. */
const alignLog = (page) =>
  page.evaluate(() => {
    const rows = [...document.querySelectorAll("[data-index]")];
    let box = rows[0].parentElement;
    while (!/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
    const { top } = box.getBoundingClientRect();
    const cut = rows.map((row) => row.getBoundingClientRect()).find((r) => r.top < top - 1 && r.bottom > top + 1);
    if (cut) box.scrollTop += cut.bottom - top;
  });

/** Opens the assistant. The key "a" has no effect before the assistant reads are back, so this presses until the drawer shows. */
async function openAssistant(page) {
  const drawer = page.getByRole("complementary", { name: "Assistant" });
  for (let i = 0; i < 20 && !(await drawer.isVisible()); i++) {
    await page.keyboard.press("a");
    await page.waitForTimeout(300);
  }
  await drawer.getByRole("button", { name: "Approve" }).waitFor();
  return drawer;
}

const approvalBar = (page) => page.getByRole("region", { name: "The build waits for approval" });
const applyCard = (page) => page.locator("[data-node=apply]");
const tasksTable = async (page, dx, dy) => corner(page.getByRole("columnheader", { name: "Name" }), dx, dy);
const controllerRow = (page) => page.getByRole("button", { name: /^Controller billing-exports/ });

/** The picture that the social card shows. */
export const CARD_PICTURE = "pipelines";
export const CARD_ALT = "Varroa. Jenkins has evolved. Below the headline, the Pipelines page with the numbers of the last day.";

export const PICTURES = [
  {
    name: "pipelines",
    alt: {
      desktop: "The Pipelines page. Four numbers for the last day, six tenants with their recent results, and a feed with two running builds, two green builds, and one failed build.",
      phone: "The run feed on a phone: two running builds, one green build, and one failed build, each with its age, its duration, and its branch.",
    },
    desktop: {
      display: 1232,
      url: "/pipelines",
      viewport: { width: 1440, height: 960 },
      clip: { width: 1192, height: 654 },
      async prepare(page) {
        await page.getByRole("region", { name: "Run feed" }).getByRole("table").waitFor();
        const { y } = await corner(page.getByText("Pass rate"));
        return { x: 248, y: y - 40 };
      },
    },
    phone: {
      display: 350,
      url: "/pipelines",
      viewport: { width: 400, height: 1500 },
      mobile: true,
      clip: { width: 350, height: 437 },
      prepare: (page) => corner(page.getByRole("region", { name: "Run feed" }).getByRole("table"), -5, -2),
    },
  },
  {
    name: "controllers",
    alt: {
      desktop: "A table of classic Jenkins controllers in two clusters, with phase, version, and address. Most are connected, one is hibernated, and one starts.",
      phone: "Six classic Jenkins controllers in two clusters. Four are connected, one is hibernated, and one starts.",
    },
    desktop: {
      display: 1232,
      url: "/controllers",
      viewport: { width: 1500, height: 1100 },
      clip: { width: 967, height: 531 },
      prepare: async (page) => {
        const row = await corner(controllerRow(page));
        return { x: row.x, y: row.y - 40 };
      },
    },
    phone: {
      display: 350,
      url: "/controllers",
      viewport: { width: 1047, height: 1100 },
      storage: COLLAPSED,
      clip: { width: 365, height: 435 },
      async prepare(page) {
        const row = await corner(controllerRow(page));
        return { x: row.x + 63, y: row.y };
      },
    },
  },
  {
    name: "agent-tasks",
    alt: {
      desktop: "The eight agent tasks of the payments group, with the last run, the triggers, and the next start of each one. One task waits for approval, and one runs.",
      phone: "The eight agent tasks of the payments group and the last run of each one. One task waits for approval, and one runs.",
    },
    desktop: {
      display: 1232,
      url: "/pipelines/payments/tasks",
      viewport: { width: 1500, height: 960 },
      clip: { width: 1212, height: 665 },
      prepare: (page) => tasksTable(page, -45, -132),
    },
    phone: {
      display: 350,
      url: "/pipelines/payments/tasks",
      viewport: { width: 1500, height: 960 },
      clip: { width: 400, height: 486 },
      prepare: (page) => tasksTable(page, -6, -6),
    },
  },
  {
    name: "assistant",
    alt: {
      desktop: "The log of a failed build at the first error. Beside it, the assistant names the cause, lists the three reads that it made, and asks for approval to restart the build from the integration tests.",
      phone: "The assistant names the cause of a failed build and asks for approval to restart it from the integration tests.",
    },
    desktop: {
      display: 776,
      url: `${buildUrl(FAILED_BUILD)}?tab=log#L${d.FIRST_ERROR_LINE}`,
      // The open sidebar makes the log narrow enough for the crop. Below 1024 pixels, the drawer lies over the log.
      viewport: { width: 1142, height: 860 },
      storage: { [`varroa-assistant-last-session:${d.ME.subject}`]: d.SESSION_ID, "varroa-assistant-drawer-width": "320" },
      clip: { width: 844, height: 657 },
      async prepare(page) {
        const drawer = await openAssistant(page);
        const toolbar = page.getByRole("button", { name: /^First error/ });
        await toolbar.click();
        await page.waitForTimeout(300);
        // At the end of the page, the top bar hides the tabs above the log.
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        // The second pass corrects the heights that the log measures after the first scroll.
        for (let i = 0; i < 2; i++) {
          await alignLog(page);
          await page.waitForTimeout(200);
        }
        const { x } = await corner(drawer);
        return { x: x + 320 - 844, y: 62 };
      },
    },
    phone: {
      display: 350,
      url: buildUrl(FAILED_BUILD),
      viewport: { width: 1240, height: 960 },
      storage: { ...COLLAPSED, [`varroa-assistant-last-session:${d.ME.subject}`]: d.SESSION_ID },
      clip: { width: 372, height: 464 },
      async prepare(page) {
        const drawer = await openAssistant(page);
        const { x } = await corner(drawer);
        const { y } = await corner(drawer.getByText("Why did this fail?"));
        return { x, y: y - 6 };
      },
    },
  },
  {
    name: "task-approval",
    alt: {
      desktop: "A pull request of an agent task that waits for approval: the repository, the branch, the title, one commit, two changed files, and the buttons Approve and Deny.",
      phone: "A pull request of an agent task that waits for approval, with its title, its commit, its two changed files, and the buttons Approve and Deny.",
    },
    desktop: {
      display: 776,
      url: APPROVAL_URL,
      viewport: { width: 776, height: 900 },
      storage: COLLAPSED,
      clip: { width: 648, height: 486 },
      async prepare(page) {
        await page.getByRole("button", { name: "Approve" }).waitFor();
        return corner(page.getByText("Repository", { exact: true }), -33, -90);
      },
    },
    phone: {
      display: 350,
      url: APPROVAL_URL,
      viewport: { width: 440, height: 1300 },
      mobile: true,
      clip: { width: 410, height: 512 },
      async prepare(page) {
        await page.getByRole("button", { name: "Approve" }).waitFor();
        return corner(page.getByText("Branch", { exact: true }), -50, -6);
      },
    },
  },
  {
    name: "build",
    alt: {
      desktop: "A build that waits for approval. The bar at the top names the change of an agent task, with the buttons Approve and Deny. Below it, the stage graph shows three checks side by side, one of them a completed review by an agent, and then the stage that waits.",
      phone: "The stages of a build on a phone. An agent completed the review of the change, and the stage Add missing tests waits for approval.",
    },
    desktop: {
      display: 776,
      url: buildUrl(RUNNING_BUILD),
      viewport: { width: 944, height: 960 },
      storage: COLLAPSED,
      clip: { width: 810, height: 697 },
      async prepare(page) {
        await page.getByRole("tab", { name: "Changes (1)" }).waitFor();
        return corner(approvalBar(page), -15, -15);
      },
    },
    phone: {
      display: 350,
      url: buildUrl(RUNNING_BUILD),
      viewport: { width: 400, height: 1300 },
      mobile: true,
      clip: { width: 330, height: 412 },
      async prepare(page) {
        await page.getByRole("tab", { name: "Changes (1)" }).waitFor();
        return corner(page.getByText("2 stages").first(), -190, -18);
      },
    },
  },
  {
    name: "controller",
    alt: {
      desktop: "One classic Jenkins controller: the applied configuration, 64 jobs with two running builds, and an activity list with the last builds and one configuration change.",
      phone: "One classic Jenkins controller on a phone: the applied configuration, 64 jobs with two running builds, and the last activity.",
    },
    // One column: the crop starts at the second card, because the first card names an internal part.
    desktop: {
      display: 776,
      url: CONTROLLER_URL,
      viewport: { width: 639, height: 1100 },
      clip: { width: 603, height: 430 },
      prepare: (page) => corner(applyCard(page), -12, 0),
    },
    phone: {
      display: 350,
      url: CONTROLLER_URL,
      viewport: { width: 396, height: 1500 },
      mobile: true,
      clip: { width: 350, height: 450 },
      prepare: (page) => corner(applyCard(page), -7, 0),
    },
  },
];

/** Returns the page of the social card: the mark, the headline, and one picture that the bottom edge cuts. */
export function renderCard(picture, font) {
  return `<!doctype html>
<style>
  @font-face { font-family: "Hanken Grotesk"; font-weight: 100 900; src: url(data:font/woff2;base64,${font}) format("woff2"); }
  * { box-sizing: border-box; margin: 0; }
  body { position: relative; width: 1200px; height: 630px; overflow: hidden; background: #fff; color: #17120b; font-family: "Hanken Grotesk"; }
  .mark { position: absolute; left: 64px; top: 52px; display: flex; align-items: center; gap: 14px; font-size: 38px; font-weight: 800; letter-spacing: -0.03em; }
  h1 { position: absolute; left: 64px; top: 130px; font-size: 92px; font-weight: 800; line-height: 1; letter-spacing: -0.045em; }
  .band { position: absolute; inset: 330px 0 0; background: #f0ac41; }
  img { position: absolute; left: 64px; top: 270px; width: 1072px; border: 2px solid #17120b; border-radius: 14px; }
</style>
<div class="band"></div>
<div class="mark">
  <svg width="43" height="46" viewBox="4 3 24 26"><polygon points="16,4 27,10 27,22 16,28 5,22 5,10" fill="#f0ac41" stroke="#17120b" stroke-width="2"/><circle cx="16" cy="16" r="4" fill="#17120b"/></svg>
  varroa
</div>
<h1>Jenkins has evolved.</h1>
<img alt="" src="data:image/webp;base64,${picture}">`;
}
