// ==UserScript==
// @name         哔哩哔哩深色主题 (Bilibili Dark)
// @namespace    https://bilibili.com/
// @version      1.0.2
// @description  为哔哩哔哩网页版提供柔和深灰暗色主题（避免纯黑刺眼），图片/封面保持原色，可通过油猴菜单一键开关。
// @author       Antigravity
// @updateURL     https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/bili-main-dark.user.js
// @downloadURL   https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/bili-main-dark.user.js
// @match        https://www.bilibili.com/*
// @match        https://bilibili.com/*
// @match        https://*.bilibili.com/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// ==/UserScript==

(function () {
  'use strict';
const STYLE_DARK = "/* biliweb 深色主题 · 整站反色路线（skill 路线 A）\n   滤镜成对（逆运算顺序相反）：\n     invert → contrast(0.7647) → brightness(1.0667)\n     brightness(0.9375) → contrast(1.3077) → hue-rotate → invert\n   页面底色 ≈ #202020，正文 ≈ #f0f0f0，不是刺眼纯黑。 */\nhtml.biliweb-dark {\n  background: #fff !important;\n  filter: invert(1) hue-rotate(180deg) contrast(0.7647) brightness(1.0667) !important;\n  color-scheme: dark;\n  -webkit-text-stroke: 0.3px currentColor;\n}\nhtml.biliweb-dark body,\nhtml.biliweb-dark #root {\n  background-color: #fff !important;\n}\nhtml.biliweb-dark img,\nhtml.biliweb-dark video,\nhtml.biliweb-dark canvas,\nhtml.biliweb-dark picture,\nhtml.biliweb-dark iframe,\nhtml.biliweb-dark [style*=\"background-image\"],\nhtml.biliweb-dark .biliweb-bgimg {\n  filter: brightness(0.9375) contrast(1.3077) hue-rotate(180deg) invert(1) !important;\n}\nhtml.biliweb-dark [style*=\"background-image\"] img,\nhtml.biliweb-dark [style*=\"background-image\"] video,\nhtml.biliweb-dark .biliweb-bgimg img,\nhtml.biliweb-dark .biliweb-bgimg video,\nhtml.biliweb-dark .biliweb-bgimg .biliweb-bgimg {\n  filter: none !important;\n}\nhtml.biliweb-dark ::-webkit-scrollbar { background: #fff; }\nhtml.biliweb-dark ::-webkit-scrollbar-thumb { background: #bbb; border-radius: 4px; }\nhtml.biliweb-dark ::selection { background: #3b6fd4; color: #fff; }\n";
const PREFIX = 'biliweb';
const KEY = PREFIX + '_dark_enabled';
const CLS = PREFIX + '-dark';
const STYLE_ID = PREFIX + '-dark-style';
const BG_CLASS = PREFIX + '-bgimg';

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

// 哈希类名站点的背景图写在样式表里，运行时扫描并打标做二次反色。
let bgTimer = null;
function markBackgroundImages(target) {
  const roots = Array.isArray(target) ? target : [target || document.body || document.documentElement];
  try {
    for (const root of roots) {
      if (!root || !root.querySelectorAll) continue;
      const all = [];
      if (root.nodeType === 1) all.push(root);
      all.push(...root.querySelectorAll('*'));
      for (const el of all) {
        if (el.classList.contains(BG_CLASS)) continue;
        let bg;
        try { bg = getComputedStyle(el).backgroundImage; } catch (_) { continue; }
        if (bg && bg !== 'none' && bg.indexOf('url(') !== -1) el.classList.add(BG_CLASS);
      }
    }
  } catch (_) {}
}
function scheduleBackgroundScan(target) {
  clearTimeout(bgTimer);
  bgTimer = setTimeout(() => markBackgroundImages(target), 200);
}

function apply(enabled) {
  injectStyle();
  document.documentElement.classList.toggle(CLS, enabled);
  if (enabled) scheduleBackgroundScan();
}

let enabled = getStored(KEY, true);
apply(enabled);
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => { if (enabled) scheduleBackgroundScan(); });
} else {
  scheduleBackgroundScan();
}
new MutationObserver((records) => {
  if (enabled && !document.documentElement.classList.contains(CLS)) apply(true);
  if (!document.getElementById(STYLE_ID)) injectStyle();
  if (enabled) {
    const added = [];
    for (const r of records) for (const n of r.addedNodes) if (n.nodeType === 1) added.push(n);
    if (added.length) scheduleBackgroundScan(added);
  }
}).observe(document.documentElement, {
  attributes: true, attributeFilter: ['class', 'style'], childList: true, subtree: true,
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
