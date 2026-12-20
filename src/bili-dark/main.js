const STYLE_DARK = __STYLE_DARK__;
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

function apply(enabled) {
  injectStyle();
  root.classList.toggle(CLS, enabled);
  if (enabled) {
    root.setAttribute('lab-style', 'dark');
    setCookie('theme_style', 'dark');
    forceDarkCss();
  } else {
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
  document.addEventListener('DOMContentLoaded', () => { if (enabled) forceDarkCss(); });
} else {
  forceDarkCss();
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

try {
  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('切换深色主题 (开/关)', () => {
      enabled = !enabled;
      setStored(KEY, enabled);
      apply(enabled);
    });
  }
} catch (_) {}
