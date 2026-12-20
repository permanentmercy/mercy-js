// ==UserScript==
// @name        哔哩哔哩直播深色主题 (Bilibili Live Dark)
// @namespace    https://live.bilibili.com/
// @version      1.1.1
// @description  为哔哩哔哩直播页启用原生深色模式并统一为柔和深灰配色，弹幕/礼物/播放器保持正常，可通过油猴菜单一键开关。
// @author       Antigravity
// @updateURL     https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/bili-dark.user.js
// @downloadURL   https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/bili-dark.user.js
// @match        https://live.bilibili.com/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// ==/UserScript==

(function () {
  'use strict';
const STYLE_DARK = "/* 哔哩哔哩直播深色主题 · 语义配色路线（路线 C）\n   直播页自带 bili-theme 主题系统：lab-style=dark + cookie theme_style=dark + dark.css。\n   main.js 负责打开原生暗色，这里把站点语义色板覆盖为工作区统一深灰。 */\nhtml.bili-dark {\n  color-scheme: dark;\n  background: #202020;\n\n  /* 背景层级 */\n  --bg1: #202020;\n  --bg2: #2b2b2b;\n  --bg3: #333333;\n  --bg1_float: #2b2b2b;\n  --bg2_float: #333333;\n  --bg3_float: #3b3b3b;\n  --graph_bg_bright: #2b2b2b;\n  --graph_bg_thin: #2b2b2b;\n  --graph_bg_regular: #333333;\n  --graph_bg_thick: #3b3b3b;\n\n  /* 文字层级 */\n  --text1: #dfdfdf;\n  --text2: #b8b8b8;\n  --text3: #989898;\n  --text4: #7f7f7f;\n  --text_white: #dfdfdf;\n  --graph_white: #dfdfdf;\n  --graph_icon: #b8b8b8;\n\n  /* 描边 */\n  --line_light: #3a3a3a;\n  --line_regular: #454545;\n  --line_bold: #555555;\n\n  /* 原始中性色板：部分组件直接用 --Ga*/--Wh* 而非语义变量 */\n  --Ga0: #202020;\n  --Ga0_s: #2b2b2b;\n  --Ga1: #1b1b1b;\n  --Ga1_s: #2b2b2b;\n  --Ga2: #333333;\n  --Ga3: #3a3a3a;\n  --Ga4: #5a5a5a;\n  --Ga5: #7a7a7a;\n  --Ga6: #8f8f8f;\n  --Ga7: #a8a8a8;\n  --Ga8: #c0c0c0;\n  --Ga9: #d0d0d0;\n  --Ga10: #dfdfdf;\n  --Ga11: #2b2b2b;\n  --Ga12: #333333;\n  --Ga13: #2b2b2b;\n  --Wh0: #202020;\n  --Wh0_s: #333333;\n}\n\nhtml.bili-dark ::selection { background: #3b6fd4; color: #fff; }\nhtml.bili-dark ::-webkit-scrollbar { background: #202020; }\nhtml.bili-dark ::-webkit-scrollbar-thumb { background: #4a4a4a; border-radius: 6px; }\n";
const PREFIX = "bili";
const KEY = PREFIX + '_dark_enabled';
const CLS = PREFIX + '-dark';
const STYLE_ID = PREFIX + '-dark-style';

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

function getCookie(name) {
  const m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
  return m ? decodeURIComponent(m[1]) : null;
}

function setCookie(name, value) {
  document.cookie = name + '=' + encodeURIComponent(value) +
    '; Path=/; Domain=.bilibili.com; Max-Age=34560000; SameSite=Lax';
}

function restoreCookie(name, value) {
  if (value === '__none__') {
    document.cookie = name + '=; Path=/; Domain=.bilibili.com; Max-Age=0';
  } else {
    setCookie(name, value);
  }
}

function injectStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const el = document.createElement('style');
  el.id = STYLE_ID;
  el.textContent = STYLE_DARK;
  (document.head || document.documentElement).appendChild(el);
}

// 直播页 SSR 输出 <html lab-style=""> + light.css；主题库用 cookie theme_style 记录偏好。
// 只改 DOM 不够，必须同时改 cookie 和 __css-map__ 的 href，否则首屏仍是浅色。
const root = document.documentElement;
const originalLabStyle = root.getAttribute('lab-style');
const ORIG_KEY = PREFIX + '_theme_original';
const UNSET = '__unset__';
if (getStored(ORIG_KEY, UNSET) === UNSET) {
  setStored(ORIG_KEY, getCookie('theme_style') || '__none__');
}

function forceDarkCss() {
  const link = document.getElementById('__css-map__');
  if (link && link.href && link.href.indexOf('dark.css') === -1) {
    link.href = link.href.replace(/light\.css/, 'dark.css');
  }
}

// 直播页有少量组件把浅色写死在样式里（导航栏、弹幕菜单、礼物卡片等），
// 不读主题变量。运行时把近白背景/近黑文字改成统一深色，覆盖这些漏网区域。
const normalized = new Set();
function normalizeNode(target) {
  if (!target) return;
  const roots = Array.isArray(target) ? target : [target];
  const nodes = [];
  for (const rootEl of roots) {
    if (!rootEl || !rootEl.querySelectorAll) continue;
    if (rootEl.nodeType === 1) nodes.push(rootEl);
    nodes.push(...rootEl.querySelectorAll('*'));
  }
  for (const el of nodes) {
    if (normalized.has(el)) continue;
    if (el.tagName === 'VIDEO' || el.tagName === 'CANVAS' || el.tagName === 'IMG') continue;
    let cs;
    try { cs = getComputedStyle(el); } catch (_) { continue; }

    const bg = cs.backgroundColor || '';
    const bm = bg.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?\s*\)/);
    if (bm) {
      const r = +bm[1], g = +bm[2], b = +bm[3];
      const a = bm[4] === undefined ? 1 : +bm[4];
      if (a >= 0.5 && r > 235 && g > 235 && b > 235) {
        el.style.setProperty('background-color', '#2b2b2b', 'important');
        normalized.add(el);
      }
    }

    const col = cs.color || '';
    const cm = col.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (cm && +cm[1] < 70 && +cm[2] < 70 && +cm[3] < 70) {
      el.style.setProperty('color', '#dfdfdf', 'important');
      normalized.add(el);
    }
  }
}

let colorTimer = null;
function scheduleColorNormalize(node) {
  clearTimeout(colorTimer);
  colorTimer = setTimeout(() => {
    if (node) normalizeNode(node);
    else normalizeNode(document.body || document.documentElement);
  }, 400);
}

function clearNormalized() {
  for (const el of normalized) {
    el.style.removeProperty('background-color');
    el.style.removeProperty('color');
  }
  normalized.clear();
}

function apply(enabled) {
  injectStyle();
  root.classList.toggle(CLS, enabled);
  if (enabled) {
    root.setAttribute('lab-style', 'dark');
    setCookie('theme_style', 'dark');
    forceDarkCss();
    scheduleColorNormalize();
  } else {
    clearNormalized();
    if (originalLabStyle === null) root.removeAttribute('lab-style');
    else root.setAttribute('lab-style', originalLabStyle);
    restoreCookie('theme_style', getStored(ORIG_KEY, '__none__'));
    const link = document.getElementById('__css-map__');
    if (link && link.href && link.href.indexOf('light.css') === -1) {
      link.href = link.href.replace(/dark\.css/, 'light.css');
    }
  }
}

let enabled = getStored(KEY, true);
apply(enabled);

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    if (enabled) { forceDarkCss(); scheduleColorNormalize(); }
  });
} else {
  forceDarkCss();
  scheduleColorNormalize();
}

new MutationObserver(() => {
  if (enabled && (!root.classList.contains(CLS) ||
      (root.getAttribute('lab-style') || '').indexOf('dark') === -1)) {
    apply(true);
  }
  if (enabled) forceDarkCss();
  if (!document.getElementById(STYLE_ID)) injectStyle();
}).observe(root, {
  attributes: true,
  attributeFilter: ['class', 'lab-style'],
  childList: true,
  subtree: true,
});

// 直播弹幕/礼物节点不断插入，只处理新增节点，避免每 400ms 全量重扫
new MutationObserver((records) => {
  if (!enabled) return;
  const added = [];
  for (const r of records) {
    for (const n of r.addedNodes) {
      if (n.nodeType === 1) added.push(n);
    }
  }
  if (added.length) scheduleColorNormalize(added);
}).observe(document.documentElement, { childList: true, subtree: true });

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
