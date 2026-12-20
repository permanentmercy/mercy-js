// ==UserScript==
// @name         番茄小说深色主题 (Fanqie Dark)
// @namespace    https://fanqienovel.com/
// @version      1.3.0
// @description  为番茄小说网页版提供柔和深灰暗色主题（避免纯黑刺眼），图片/封面保持原色，可通过油猴菜单一键开关。
// @author       Antigravity
// @require      https://cdn.jsdelivr.net/npm/darkreader@4.9.135/darkreader.min.js
// @updateURL     https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/fanqie-dark.user.js
// @downloadURL   https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/fanqie-dark.user.js
// @match        https://fanqienovel.com/*
// @match        https://*.fanqienovel.com/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// ==/UserScript==

(function () {
  'use strict';
/* 番茄小说深色主题 · Dark Reader Dynamic 引擎路线（skill 路线 D）
   由 @require 引入开源 darkreader（MIT），改写页面颜色而非套整页滤镜，
   保留 Chromium 次像素抗锯齿，文字清晰度与 Dark Reader 扩展一致。
   阅读页排版仍由 reader.css 提供（只依赖 html.fq-dark 作用域，不涉及反色）。 */
const STYLE_READER = "/* 阅读页排版优化：基于站点稳定类名 .muye-reader-*，只作用于阅读页。\n   站点原生字号规则为 .muye-reader-content-16/20/24/28/32 p（1rem = 10px），\n   这里统一抬高阅读舒适度，不改动首页/书页。 */\nhtml.fq-dark .muye-reader-box {\n  max-width: 820px !important;\n  margin-left: auto !important;\n  margin-right: auto !important;\n}\n\nhtml.fq-dark .muye-reader-content {\n  padding-left: 24px !important;\n  padding-right: 24px !important;\n  padding-bottom: 96px !important;\n}\n\nhtml.fq-dark .muye-reader-content p {\n  font-size: 1.8rem !important;\n  line-height: 3.5rem !important;\n  text-indent: 3.6rem !important;\n  margin-bottom: 1.9rem !important;\n  letter-spacing: .02em !important;\n}\n\nhtml.fq-dark .muye-reader-title {\n  font-size: 2.2rem !important;\n  line-height: 3.2rem !important;\n  margin-bottom: 1rem !important;\n}\n\nhtml.fq-dark .muye-reader-subtitle {\n  margin-bottom: 3rem !important;\n  opacity: .8;\n}\n\n/* 底部工具栏降低存在感，阅读时不容易被吸走注意力 */\nhtml.fq-dark .reader-toolbar {\n  opacity: .82;\n}\n";
const PREFIX = "fq";
const KEY = PREFIX + '_dark_enabled';
const CLS = PREFIX + '-dark';
const STYLE_ID = PREFIX + '-dark-style';

const DR_THEME = {
  brightness: 100,
  contrast: 100,
  grayscale: 0,
  sepia: 0,
  useFont: false,
  textStroke: 0,
  darkSchemeBackgroundColor: '#202020',
  darkSchemeTextColor: '#dfdfdf',
};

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

function getEngine() {
  if (typeof DarkReader !== 'undefined' && DarkReader && typeof DarkReader.enable === 'function') return DarkReader;
  try {
    if (typeof window !== 'undefined' && window.DarkReader && typeof window.DarkReader.enable === 'function') return window.DarkReader;
  } catch (_) {}
  return null;
}

function injectReaderStyle() {
  document.documentElement.classList.add(CLS);
  if (document.getElementById(STYLE_ID + '-reader')) return;
  const el = document.createElement('style');
  el.id = STYLE_ID + '-reader';
  el.textContent = STYLE_READER;
  (document.head || document.documentElement).appendChild(el);
}

let enabled = getStored(KEY, true);

function apply(flag) {
  if (flag) injectReaderStyle();
  else document.documentElement.classList.remove(CLS);
  const engine = getEngine();
  if (!engine) {
    console.warn('[' + PREFIX + '-dark] DarkReader 引擎未加载：请联网后重新安装/更新脚本以下载 @require 依赖。');
    return;
  }
  try {
    if (flag) engine.enable(DR_THEME);
    else engine.disable();
  } catch (err) {
    console.warn('[' + PREFIX + '-dark] DarkReader 调用失败', err);
  }
}

apply(enabled);

// 站点 SPA 可能重写 <html> class，确保 reader.css 的作用域类不丢
new MutationObserver(() => {
  if (enabled && !document.documentElement.classList.contains(CLS)) injectReaderStyle();
}).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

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
