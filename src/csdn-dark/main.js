/* Dark Reader Dynamic 引擎路线（skill 路线 D）
   由 @require 引入开源 darkreader（MIT）——改写页面颜色而不是套整页滤镜，
   保留 Chromium 次像素抗锯齿，文字清晰度与 Dark Reader 扩展的 Dynamic 模式一致。 */
const PREFIX = __PREFIX__;
const KEY = PREFIX + '_dark_enabled';

// 与工作区统一色板一致：#202020 底 / #dfdfdf 正文 / 不额外描边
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

let enabled = getStored(KEY, true);

function apply(flag) {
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

try {
  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('切换深色主题 (开/关)', () => {
      enabled = !enabled;
      setStored(KEY, enabled);
      apply(enabled);
    });
  }
} catch (_) {}
