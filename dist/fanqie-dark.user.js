// ==UserScript==
// @name         番茄小说深色主题 (Fanqie Dark)
// @namespace    https://fanqienovel.com/
// @version      1.2.3
// @description  为番茄小说网页版提供柔和深灰暗色主题（避免纯黑刺眼），图片/封面保持原色，可通过油猴菜单一键开关。
// @author       Antigravity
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
const STYLE_DARK = "/* 番茄小说深色主题 · 整站反色路线（遵循 dark-theme-userscript 统一风格）\n   滤镜成对本，必须一起修改（逆运算顺序相反）：\n     html.fq-dark : invert(1) hue-rotate(180deg) contrast(0.7647) brightness(1.0667)\n     媒体元素     : brightness(0.9375) contrast(1.3077) hue-rotate(180deg) invert(1)\n   结果：页面底色 ≈ #202020、正文 ≈ #f0f0f0（提高文字亮度以弥补滤镜灰度抗锯齿的清晰度损失）。\n   不依赖站点易变的类名，首页/书页/阅读页/作家专区均可生效。 */\nhtml.fq-dark {\n  background: #fff !important; /* 反色后为柔和深灰 #202020，避免透明区域露出系统白 */\n  filter: invert(1) hue-rotate(180deg) contrast(0.7647) brightness(1.0667) !important;\n  color-scheme: dark;\n  /* 根元素 filter 会让 Chromium 改用灰阶抗锯齿，字看起来变细；\n     仿 Dark Reader 的 Text stroke 选项，用极细描边补回笔画厚度。 */\n  -webkit-text-stroke: 0.3px currentColor;\n}\n\n/* 图片、视频、画布、背景图元素二次反色，恢复原色\n   逆运算必须按相反顺序：brightness(1/B) → contrast(1/C) → hue-rotate → invert */\nhtml.fq-dark img,\nhtml.fq-dark video,\nhtml.fq-dark canvas,\nhtml.fq-dark picture,\nhtml.fq-dark iframe,\nhtml.fq-dark embed,\nhtml.fq-dark object,\nhtml.fq-dark [style*=\"background-image\"],\nhtml.fq-dark .book-cover,\nhtml.fq-dark .book-cover-img,\nhtml.fq-dark .muye-book-cover,\nhtml.fq-dark .arco-carousel-item,\nhtml.fq-dark .muye-bottom-choiceness-bg {\n  filter: brightness(0.9375) contrast(1.3077) hue-rotate(180deg) invert(1) !important;\n}\n\n/* 避免嵌套元素被重复反色（例如封面内的图片） */\nhtml.fq-dark [style*=\"background-image\"] img,\nhtml.fq-dark [style*=\"background-image\"] video,\nhtml.fq-dark .book-cover img,\nhtml.fq-dark .muye-book-cover img,\nhtml.fq-dark .arco-carousel-item img,\nhtml.fq-dark .arco-carousel-item [style*=\"background-image\"] {\n  filter: none !important;\n}\n\n/* 滚动条 */\nhtml.fq-dark ::-webkit-scrollbar { background: #fff; }\nhtml.fq-dark ::-webkit-scrollbar-thumb { background: #bbb; border-radius: 4px; }\nhtml.fq-dark ::selection { background: #3b6fd4; color: #fff; }\n";
const STYLE_READER = "/* 阅读页排版优化：基于站点稳定类名 .muye-reader-*，只作用于阅读页。\n   站点原生字号规则为 .muye-reader-content-16/20/24/28/32 p（1rem = 10px），\n   这里统一抬高阅读舒适度，不改动首页/书页。 */\nhtml.fq-dark .muye-reader-box {\n  max-width: 820px !important;\n  margin-left: auto !important;\n  margin-right: auto !important;\n}\n\nhtml.fq-dark .muye-reader-content {\n  padding-left: 24px !important;\n  padding-right: 24px !important;\n  padding-bottom: 96px !important;\n}\n\nhtml.fq-dark .muye-reader-content p {\n  font-size: 1.8rem !important;\n  line-height: 3.5rem !important;\n  text-indent: 3.6rem !important;\n  margin-bottom: 1.9rem !important;\n  letter-spacing: .02em !important;\n}\n\nhtml.fq-dark .muye-reader-title {\n  font-size: 2.2rem !important;\n  line-height: 3.2rem !important;\n  margin-bottom: 1rem !important;\n}\n\nhtml.fq-dark .muye-reader-subtitle {\n  margin-bottom: 3rem !important;\n  opacity: .8;\n}\n\n/* 底部工具栏降低存在感，阅读时不容易被吸走注意力 */\nhtml.fq-dark .reader-toolbar {\n  opacity: .82;\n}\n";
const PREFIX = "fq";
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

function injectStyle() {
  if (document.getElementById(STYLE_ID) && document.getElementById(STYLE_ID + '-reader')) return;
  const el = document.createElement('style');
  el.id = STYLE_ID;
  el.textContent = STYLE_DARK;
  const reader = document.createElement('style');
  reader.id = STYLE_ID + '-reader';
  reader.textContent = STYLE_READER;
  (document.head || document.documentElement).appendChild(el);
  (document.head || document.documentElement).appendChild(reader);
}

function apply(enabled) {
  injectStyle();
  document.documentElement.classList.toggle(CLS, enabled);
}

let enabled = getStored(KEY, true);
apply(enabled);

// 站点为 SPA / 可能重写 <html> class，确保类名与样式不丢失
new MutationObserver(() => {
  if (enabled && !document.documentElement.classList.contains(CLS)) apply(true);
  if (!document.getElementById(STYLE_ID) || !document.getElementById(STYLE_ID + '-reader')) injectStyle();
}).observe(document.documentElement, { attributes: true, attributeFilter: ['class'], childList: true });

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
