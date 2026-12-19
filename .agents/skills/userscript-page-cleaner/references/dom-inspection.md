# DOM inspection recipes (use with `evaluate_script`, `waitForStableDom:false`)

- **Top-level map**: recursively summarize `body` children to depth 3 returning `tag/id/class/rect/position/z-index`.
- **Find offenders by text**: `[...document.querySelectorAll(root+' *')].filter(el=>!el.children.length && el.innerText.includes('关键词'))` then walk `parentElement` up 7 levels returning tag/id/class/display.
- **Overlays in a container**: list absolute/fixed descendants with id/class and non-zero rect.
- **Matched CSS rules**: iterate `document.styleSheets[].cssRules`, filter `selectorText` by keywords (`fullscreen`, component name) to find reserved padding / CSS variables.
- **Chat / list items**: group `li` by first child class to learn message types; sample `outerHTML.slice(0,900)`; find emoji with `.emoji, img`.
- **Layout audit**: after changes, return `getBoundingClientRect()` of wrapper/stage/player/stream/controlbar and `scrollHeight` vs viewport to detect leftover gaps.
- **State check**: `document.body.className` reveals fullscreen / mode classes (e.g. `is-fullScreen`).
- Large output is saved to a file automatically: `read_file` that path.
