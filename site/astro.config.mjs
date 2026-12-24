// astro.config.mjs — Varroa public site (varroa.dev): brochure pages plus a
// Starlight-rendered copy of the operator handbook under /docs/. See
// the generated-path and publication contracts for the
// full contract.
import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import starlightLinksValidator from "starlight-links-validator";
import { remarkMermaid } from "./src/plugins/remark-mermaid.mjs";
import { DOCS_GROUPS, sidebarFrom } from "./scripts/docs-groups.mjs";

export default defineConfig({
  site: "https://varroa.dev",
  integrations: [
    starlight({
      title: "Varroa",
      components: {
        // Wraps Starlight's default Head and adds the mermaid renderer.
        Head: "./src/components/Head.astro",
        // Carries the brand mark into the header of /docs/.
        SiteTitle: "./src/components/SiteTitle.astro",
      },
      description: "Kubernetes-native Jenkins fleet management",
      social: [
        {
          icon: "github",
          label: "GitHub",
          href: "https://github.com/VarroaCI/varroa-jenkins",
        },
      ],
      // editLink.baseUrl deliberately left unset: sync-docs.mjs emits a
      // per-page editUrl frontmatter override pointing at the page's
      // original docs/ source path. A global editLink.baseUrl would append
      // Starlight's *generated* path instead, which is wrong for renamed
      // README.md pages (see design §2).
      sidebar: sidebarFrom(DOCS_GROUPS),
      // Pagefind search stays on (Starlight's default — no `pagefind: false`
      // here).
      plugins: [
        starlightLinksValidator({
          // docs/tutorials/first-controller.md legitimately tells the
          // reader to open http://localhost:8080 (kubectl port-forward
          // target); it is not a stray internal link.
          errorOnLocalLinks: false,
        }),
      ],
      customCss: ["./src/styles/tokens.css"],
      head: [
        {
          tag: "script",
          content: `
            // A first visitor gets the dark theme. This script writes the
            // theme only when nothing is stored, so it never replaces a pick,
            // and "" is the pick "Auto". It must run before Starlight's own
            // theme script reads the key.
            //
            // "varroa-theme-picked" holds the last theme that the person
            // picked. The brochure pages read it, because the stored theme
            // does not tell a pick from this default.
            (function () {
              try {
                if (localStorage.getItem("starlight-theme") === null) {
                  localStorage.setItem("starlight-theme", "dark");
                }
              } catch (e) {
                // Storage inaccessible (private mode, disabled storage) —
                // Starlight's own default handles this visitor instead.
              }
              document.addEventListener("change", function (event) {
                if (!event.target.closest("starlight-theme-select")) return;
                try {
                  localStorage.setItem("varroa-theme-picked", event.target.value);
                } catch (e) {
                  // Storage inaccessible. The pick holds for this page only.
                }
              });
            })();
          `,
        },
        {
          tag: "script",
          content: `
            // Expressive Code renders wide fenced code blocks with their own
            // horizontal scroll (overflow-x: auto on the <pre>). Axe flags
            // scrollable-region-focusable for any such region a keyboard
            // user cannot reach — only tag the ones that actually overflow.
            document.addEventListener("DOMContentLoaded", function () {
              document.querySelectorAll(".expressive-code pre").forEach(function (pre) {
                if (pre.scrollWidth > pre.clientWidth) {
                  pre.setAttribute("tabindex", "0");
                  pre.setAttribute("role", "region");
                  pre.setAttribute("aria-label", "Code block, scrollable horizontally");
                }
              });
            });
          `,
        },
      ],
    }),
  ],
  markdown: {
    remarkPlugins: [remarkMermaid],
  },
});
