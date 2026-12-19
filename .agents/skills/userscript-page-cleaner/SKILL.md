---
name: userscript-page-cleaner
description: >-
  Use when the user wants to strip ads, effects, banners or clutter from a website they have open
  (e.g. "屏蔽网页广告/特效/充值入口", "精简页面", "写油猴脚本修改元素") by inspecting the LIVE tab through
  the Chrome DevTools MCP and delivering a modular, verified Tampermonkey userscript.
---

# Userscript Page Cleaner

Workflow distilled from the `douyu-cleaner` project (v1→v3): inspect the user's real open tab, write modular CSS/JS,
bundle into one `.user.js`, verify live, document. Reference implementation: `src/douyu-cleaner/`, `scripts/build-douyu-cleaner.mjs`.

## 0. Confirm requirements (ask briefly, once)
What to remove, what to keep (e.g. keep chat + emoji), which pages (home / room / search), and the browser (Chrome vs Edge).

## 1. Connect to the user's browser
Follow [chrome-mcp-setup.md](./references/chrome-mcp-setup.md). Key points: `--autoConnect` in `mcp_config.json`, user enables
`chrome://inspect/#remote-debugging`, MCP must be refreshed after config edits. Edge needs `--userDataDir`. Do not guess selectors before connecting.

## 2. Inspect the live DOM
Use `list_pages` → `take_screenshot` → `evaluate_script` with the recipes in
[dom-inspection.md](./references/dom-inspection.md). Always screenshot BEFORE editing and read it with `read_file`.
Prefer `[class*="stem__"]` partial selectors for hashed CSS-module classes; stable `id`s and plain classes are best.

## 3. Build modular source
Layout and rules: [architecture.md](./references/architecture.md). Start from
[build-userscript.mjs](./resources/build-userscript.mjs) (zero-dependency bundler that inlines CSS into one IIFE).
One CSS file per concern (layout / effects / danmaku / chat / home / expand), `config.js` toggles, `observer.js` for dynamic nodes, `main.js` wiring.

## 4. Verify live (never skip)
1. `node scripts/build-*.mjs` then `node --check dist/*.user.js` (must exit 0).
2. Inject into the open tab with `evaluate_script` (`format: "script"`). Script must work without `GM_*` (fallback to a `<style>` tag) and remove old `#dy-cleaner-*` styles on re-run.
3. Assert with a DOM `evaluate_script` (hidden = `display:none`, kept elements have size > 0, layout rects as expected) and take an after-screenshot.
4. Iterate on any leftover clutter; re-test fullscreen / other page types if layout CSS was touched.

## 5. Document (project rule)
Per module and version under `public/<module>/<vN>/plan.md` + `result.md`, update `public/plan.md`, relative paths only. Bump `@version` on every change.

## 6. Deliver
Link `dist/*.user.js`, tell the user to paste it into Tampermonkey and refresh. Never claim success without step 4 evidence.

## Pitfalls learned
- Hiding a toolbar can leave reserved padding/gaps (fullscreen control bar floated 116px up) — zero the CSS variables/padding.
- Scope page-specific CSS with a root attribute (`html[data-x="home"]`) maintained on SPA navigation (`pushState`/`popstate` hook), not by `body` classes shared across pages.
- Do not hide SVG sprite nodes that icons reference.
- Stop hidden autoplay `<video>` on stripped pages; never stretch video (`object-fit: contain`).
- Dark Reader users: use transparent/inherit colors, never hardcode light backgrounds.
- A closed tab invalidates `pageId`; call `list_pages` / `new_page` again.
