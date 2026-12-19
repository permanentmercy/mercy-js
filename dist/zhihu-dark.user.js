// ==UserScript==
// @name         知乎深色主题 (Zhihu Dark)
// @namespace    https://zhihu.com/
// @version      1.1.1
// @description  为知乎网页版启用站点原生深色模式并统一为柔和深灰配色，图片与输入框保持正常，可通过油猴菜单一键开关。
// @author       Antigravity
// @updateURL     https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/zhihu-dark.user.js
// @downloadURL   https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/zhihu-dark.user.js
// @match        https://www.zhihu.com/*
// @match        https://zhihu.com/*
// @match        https://*.zhihu.com/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// ==/UserScript==

(function () {
  'use strict';
const STYLE_DARK = "/* 知乎深色主题 · 语义配色路线（路线 C）\n   知乎原生支持 <html data-theme=\"dark\">，由 main.js 强制开启；\n   这里只把站点自带的蓝灰暗色调覆盖为工作区统一的中性深灰色板。\n   不使用 filter，因此图片、头像、fixed 定位、输入框都保持正常。 */\nhtml.zh-dark[data-theme=\"dark\"] {\n  color-scheme: dark;\n  background: #202020;\n\n  /* 页面与卡片 */\n  --MapUIFrame99A: #202020;\n  --MapUIFrame10A: #2b2b2b;\n  --MapUIFrame10C: #1b1b1b;\n  --MapUIFrame09A: #2b2b2b;\n  --MapUIFrame09B: #262626;\n  --MapUIFrame09C: #323232;\n\n  /* 描边 */\n  --MapUIFrame08A: #3a3a3a;\n  --MapUIFrame08B: #333333;\n  --MapUIFrame07A: #6f6f6f;\n  --MapUIFrame03C: #7a7a7a;\n\n  /* 文字层级 */\n  --MapText02A: #dfdfdf;\n  --MapText03A: #b8b8b8;\n  --MapText04A: #a8a8a8;\n  --MapText05A: #989898;\n  --MapText06A: #8f8f8f;\n  --MapText07A: #6f6f6f;\n}\n\n/* 顶栏是 Emotion CSS-in-JS 写死的 background-color:#ffffff（类名哈希且会变），\n   不读 --Map* 变量，所以必须单独用稳定标签选择器覆盖。 */\nhtml.zh-dark[data-theme=\"dark\"] header.AppHeader,\nhtml.zh-dark[data-theme=\"dark\"] .AppHeader {\n  background-color: #202020 !important;\n  color: #dfdfdf !important;\n  box-shadow: 0 1px 3px rgba(0, 0, 0, .55) !important;\n}\n\nhtml.zh-dark ::selection { background: #3b6fd4; color: #fff; }\nhtml.zh-dark ::-webkit-scrollbar { background: #202020; }\nhtml.zh-dark ::-webkit-scrollbar-thumb { background: #4a4a4a; border-radius: 6px; }\n";
const PREFIX = "zh";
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
    '; Path=/; Domain=.zhihu.com; Max-Age=34560000; SameSite=Lax';
}

function restoreCookie(name, value) {
  if (value === '__none__') {
    document.cookie = name + '=; Path=/; Domain=.zhihu.com; Max-Age=0';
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

// 记录站点原始主题，关闭脚本时还原，不污染用户自己的设置
const root = document.documentElement;
const originalTheme = root.getAttribute('data-theme');
const ORIG_THEME_KEY = PREFIX + '_theme_app_original';
const ORIG_MODE_KEY = PREFIX + '_theme_mode_original';
const UNSET = '__unset__';

// 知乎把主题偏好存在 cookie themeApp / themeModeApp 里；SSR 的 data-theme="light"
// 只决定首屏，React 启动后会读 cookie 并派发 SET_THEME。只改 DOM 属性会导致
// CSS-in-JS 仍按 light 生成样式（顶栏写死白底就是这么来的），所以必须同时写 cookie。
if (getStored(ORIG_THEME_KEY, UNSET) === UNSET) {
  setStored(ORIG_THEME_KEY, getCookie('themeApp') || '__none__');
  setStored(ORIG_MODE_KEY, getCookie('themeModeApp') || '__none__');
}

function apply(enabled) {
  injectStyle();
  root.classList.toggle(CLS, enabled);
  if (enabled) {
    root.setAttribute('data-theme', 'dark');
    setCookie('themeApp', 'dark');
    setCookie('themeModeApp', 'manual');
  } else if (originalTheme === null) {
    root.removeAttribute('data-theme');
    restoreCookie('themeApp', getStored(ORIG_THEME_KEY, '__none__'));
    restoreCookie('themeModeApp', getStored(ORIG_MODE_KEY, '__none__'));
  } else {
    root.setAttribute('data-theme', originalTheme);
    restoreCookie('themeApp', getStored(ORIG_THEME_KEY, '__none__'));
    restoreCookie('themeModeApp', getStored(ORIG_MODE_KEY, '__none__'));
  }
}

let enabled = getStored(KEY, true);
apply(enabled);

// SPA 跳转或站点脚本重写 data-theme 后，重新强制深色
new MutationObserver(() => {
  if (enabled && (!root.classList.contains(CLS) || root.getAttribute('data-theme') !== 'dark')) {
    apply(true);
  }
  if (!document.getElementById(STYLE_ID)) injectStyle();
}).observe(root, { attributes: true, attributeFilter: ['class', 'data-theme'], childList: true });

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
