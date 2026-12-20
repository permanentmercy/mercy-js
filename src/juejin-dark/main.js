const STYLE_DARK = __STYLE_DARK__;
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
