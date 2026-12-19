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
