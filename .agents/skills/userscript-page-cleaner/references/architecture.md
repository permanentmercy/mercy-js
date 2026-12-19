# Project architecture

```
src/<site>-cleaner/
  config.js        DEFAULT_CONFIG + MENU_LABELS + GM_getValue/GM_setValue wrapper (safe outside Tampermonkey)
  observer.js      MutationObserver: tag junk nodes (data-dy-clean-hide="1"), history hooks, page-type attribute
  main.js          STYLE_BUNDLES placeholders (__STYLE_X__), injectStyle/removeInjectedStyles, menu, bootstrap()
  styles/*.css     one concern per file
scripts/build-<site>-cleaner.mjs   inlines files into dist/<site>-cleaner.user.js (strips import/export)
dist/<site>-cleaner.user.js        generated; never hand edit
public/<module>/<vN>/plan.md,result.md
.gitignore         add new non-source artifacts
```

Rules:
- `@run-at document-start`, `@grant GM_addStyle GM_getValue GM_setValue GM_registerMenuCommand`.
- Each feature has a boolean toggle and a Tampermonkey menu entry (toggle reloads page).
- Adding a CSS module = new file + `__STYLE_X__` placeholder in `main.js` + read/replace in the build script.
- Scope selectors under a page-type root attribute or `body` class; exclude fullscreen with `:not(.is-fullScreen)` when layout is altered.
- Keep protected nodes (settings dialogs, player, chat input) out of any dynamic-hide heuristic.
- After DOM-affecting CSS, dispatch `window` `resize` so the site's player recomputes sizes.
