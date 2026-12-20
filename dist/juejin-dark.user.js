// ==UserScript==
// @name         掘金深色主题 (Juejin Dark)
// @namespace    https://juejin.cn/
// @version      1.0.0
// @description  为掘金网页版启用站点原生深色模式并统一为柔和深灰配色，代码/图片保持原色，可通过油猴菜单一键开关。
// @author       Antigravity
// @updateURL     https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/juejin-dark.user.js
// @downloadURL   https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/juejin-dark.user.js
// @match        https://juejin.cn/*
// @match        https://*.juejin.cn/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// ==/UserScript==

(function () {
  'use strict';
const STYLE_DARK = "/* 掘金深色主题 · 语义配色路线（路线 C）\n   站点原生支持 body[data-theme=dark]，这里把原生纯黑覆盖为统一深灰。 */\nhtml.jj-dark body {\n  color-scheme: dark;\n  background: #202020;\n  --juejin-background: #202020;\n  --juejin-layer-1: #2b2b2b;\n  --juejin-layer-4-dropdown: #333333;\n  --juejin-mask-2: #333333;\n  --juejin-gray-1-3: #3a3a3a;\n  --juejin-font-1: #dfdfdf;\n  --juejin-font-2: #b8b8b8;\n  --juejin-font-3: #989898;\n  --juejin-font-4: #8f8f8f;\n}\nhtml.jj-dark ::selection { background: #3b6fd4; color: #fff; }\n";
const PREFIX = 'jj';
const KEY = PREFIX + '_dark_enabled';
const CLS = PREFIX + '-dark';
const STYLE_ID = PREFIX + '-dark-style';
const THEME_KEY = 'juejin_2608_theme';

function getStored(key, fallback) {
  if (typeof GM_getValue === 'function') {
    try { return GM_getValue(key, fallback); } catch (_) {}
  }
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (_) { return fallback; }
}
function setStored(key, value) {
  if (typeof GM_setValue === 'function') {
    try { GM_setValue(key, value); return; } catch (_) {}
  }
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
}
function injectStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const el = document.createElement('style');
  el.id = STYLE_ID;
  el.textContent = STYLE_DARK;
  (document.head || document.documentElement).appendChild(el);
}

// 掘金在 SSR 后读 localStorage.juejin_2608_theme 决定 body[data-theme]；
// 必须同步写存储 + DOM 属性，否则原生暗色不会生效。
const ORIG_KEY = PREFIX + '_theme_original';
const UNSET = '__unset__';
if (getStored(ORIG_KEY, UNSET) === UNSET) {
  try { setStored(ORIG_KEY, localStorage.getItem(THEME_KEY) || '__none__'); } catch (_) { setStored(ORIG_KEY, '__none__'); }
}
function apply(enabled) {
  injectStyle();
  document.documentElement.classList.toggle(CLS, enabled);
  const body = document.body || document.documentElement;
  if (enabled) {
    body.setAttribute('data-theme', 'dark');
    try { localStorage.setItem(THEME_KEY, JSON.stringify({ theme: 'dark', isFollowSystem: false })); } catch (_) {}
  } else {
    body.setAttribute('data-theme', 'light');
    const orig = getStored(ORIG_KEY, '__none__');
    try {
      if (orig === '__none__') localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, orig);
    } catch (_) {}
  }
}
let enabled = getStored(KEY, true);
apply(enabled);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => apply(enabled));
new MutationObserver(() => {
  if (!enabled) return;
  const body = document.body || document.documentElement;
  if (body.getAttribute('data-theme') !== 'dark') apply(true);
  if (!document.getElementById(STYLE_ID)) injectStyle();
}).observe(document.documentElement, {
  attributes: true, attributeFilter: ['class', 'data-theme'], childList: true, subtree: true,
});
try {
  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('切换深色主题 (开/关)', () => {
      enabled = !enabled;
      setStored(KEY, enabled);
      apply(enabled);
    });
  }
} catch (_) {}

})();
