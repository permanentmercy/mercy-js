/* 番茄小说深色主题 · Dark Reader Dynamic 引擎路线（skill 路线 D）
   由 @require 引入开源 darkreader（MIT），改写页面颜色而非套整页滤镜，
   保留 Chromium 次像素抗锯齿，文字清晰度与 Dark Reader 扩展一致。
   阅读页排版仍由 reader.css 提供（只依赖 html.fq-dark 作用域，不涉及反色）。 */
const STYLE_READER = __STYLE_READER__;
const PREFIX = __PREFIX__;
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
