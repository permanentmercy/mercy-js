const STYLE_DARK = __STYLE_DARK__;
const STYLE_READER = __STYLE_READER__;
const PREFIX = __PREFIX__;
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
