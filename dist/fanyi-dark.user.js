// ==UserScript==
// @name         百度翻译深色主题 (Baidu Fanyi Dark)
// @namespace    https://fanyi.baidu.com/
// @version      1.0.3
// @description  为百度翻译网页版提供柔和深灰暗色主题（避免纯黑刺眼），图片/封面保持原色，可通过油猴菜单一键开关。
// @author       Antigravity
// @updateURL     https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/fanyi-dark.user.js
// @downloadURL   https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/fanyi-dark.user.js
// @match        https://fanyi.baidu.com/*
// @match        https://*.fanyi.baidu.com/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// ==/UserScript==

(function () {
  'use strict';
const STYLE_DARK = "/* 百度翻译深色主题 · 整站反色路线（站点类名哈希、无原生暗色，走 skill 路线 A）\n   滤镜成对本，必须一起修改（逆运算顺序相反）：\n     html.fy-dark : invert(1) hue-rotate(180deg) contrast(0.7647) brightness(1.0667)\n     媒体元素     : brightness(0.9375) contrast(1.3077) hue-rotate(180deg) invert(1)\n   结果：页面底色 ≈ #202020，正文 ≈ #f0f0f0（不再是发灰的 #dfdfdf）。 */\nhtml.fy-dark {\n  background: #fff !important;\n  filter: invert(1) hue-rotate(180deg) contrast(0.7647) brightness(1.0667) !important;\n  color-scheme: dark;\n  -webkit-text-stroke: 0.3px currentColor;\n}\n\n/* 站点给 body/html/#root 写死了 #edf1f9，统一改成 #fff 以落到 #202020 */\nhtml.fy-dark body,\nhtml.fy-dark #root {\n  background-color: #fff !important;\n}\n\n/* 媒体元素与带背景图的元素二次反色，恢复原色 */\nhtml.fy-dark img,\nhtml.fy-dark video,\nhtml.fy-dark canvas,\nhtml.fy-dark picture,\nhtml.fy-dark iframe,\nhtml.fy-dark embed,\nhtml.fy-dark object,\nhtml.fy-dark [style*=\"background-image\"],\nhtml.fy-dark .fy-bgimg {\n  filter: brightness(0.9375) contrast(1.3077) hue-rotate(180deg) invert(1) !important;\n}\n\n/* 防止嵌套元素被重复反色 */\nhtml.fy-dark [style*=\"background-image\"] img,\nhtml.fy-dark [style*=\"background-image\"] video,\nhtml.fy-dark .fy-bgimg img,\nhtml.fy-dark .fy-bgimg video,\nhtml.fy-dark .fy-bgimg .fy-bgimg {\n  filter: none !important;\n}\n\nhtml.fy-dark ::-webkit-scrollbar { background: #fff; }\nhtml.fy-dark ::-webkit-scrollbar-thumb { background: #bbb; border-radius: 4px; }\nhtml.fy-dark ::selection { background: #3b6fd4; color: #fff; }\n";
const PREFIX = "fy";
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
  } catch (_) {
    return fallback;
  }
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

// 百度翻译的 CSS 模块类名是哈希，背景图写在样式表里，无法用静态选择器命中。
// 运行时扫一遍所有元素，把带 background-image 的节点打标，交给 CSS 做二次反色。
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
    for (const r of records) {
      for (const n of r.addedNodes) {
        if (n.nodeType === 1) added.push(n);
      }
    }
    if (added.length) scheduleBackgroundScan(added);
  }
}).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ['class', 'style'],
  childList: true,
  subtree: true,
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
