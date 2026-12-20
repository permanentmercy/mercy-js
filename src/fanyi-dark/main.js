const STYLE_DARK = __STYLE_DARK__;
const PREFIX = __PREFIX__;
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
function markBackgroundImages() {
  const root = document.body || document.documentElement;
  if (!root) return;
  try {
    const all = root.querySelectorAll('*');
    for (const el of all) {
      if (el.classList.contains(BG_CLASS)) continue;
      let bg;
      try { bg = getComputedStyle(el).backgroundImage; } catch (_) { continue; }
      if (bg && bg !== 'none' && bg.indexOf('url(') !== -1) el.classList.add(BG_CLASS);
    }
  } catch (_) {}
}

function scheduleBackgroundScan() {
  clearTimeout(bgTimer);
  bgTimer = setTimeout(markBackgroundImages, 200);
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

new MutationObserver(() => {
  if (enabled && !document.documentElement.classList.contains(CLS)) apply(true);
  if (!document.getElementById(STYLE_ID)) injectStyle();
  if (enabled) scheduleBackgroundScan();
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
