/* 番茄小说深色主题 · Dark Reader Dynamic 引擎路线（skill 路线 D）
   构建时内联 vendor/darkreader.min.js（MIT），改写页面颜色而非套整页滤镜，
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

// DarkReader 的 Dynamic 引擎需要读取站点的跨域样式表（<link href="https://cdn...">）。
// 浏览器 fetch 受 CORS 限制读不到，必须用 GM_xmlhttpRequest 桥接，并传给 DarkReader.setFetchMethod。
function gmFetch(url) {
  return new Promise(function (resolve, reject) {
    GM_xmlhttpRequest({
      method: 'GET',
      url: url,
      responseType: 'arraybuffer',
      headers: { 'Accept': 'text/css,*/*;q=0.1' },
      onload: function (res) {
        // 与原生 fetch 一致：HTTP 4xx/5xx 也 resolve（页面 CSS 里有不少 404 图片，reject 会产生 unhandled rejection）
        var buf = res.response || new ArrayBuffer(0);
        var m = /\bcontent-type:\s*([^\r\n;]+)/i.exec(res.responseHeaders || '');
        var mime = m ? m[1].trim() : 'text/plain';
        resolve({
          ok: true,
          status: res.status,
          url: res.finalUrl || url,
          text: function () { return Promise.resolve(new TextDecoder('utf-8').decode(new Uint8Array(buf))); },
          blob: function () { return Promise.resolve(new Blob([buf], { type: mime })); },
          arrayBuffer: function () { return Promise.resolve(buf); },
        });
      },
      onerror: function () { reject(new Error('[dark] GM_xmlhttpRequest error ' + url)); },
      ontimeout: function () { reject(new Error('[dark] GM_xmlhttpRequest timeout ' + url)); },
    });
  });
}

function injectReaderStyle() {
  if (!document.documentElement) return;
  document.documentElement.classList.add(CLS);
  if (document.getElementById(STYLE_ID + '-reader')) return;
  const el = document.createElement('style');
  el.id = STYLE_ID + '-reader';
  el.textContent = STYLE_READER;
  (document.head || document.documentElement).appendChild(el);
}

let enabled = getStored(KEY, true);
let domWatcher = null;
let engineRetry = null;
let classWatcher = null;

function ensureClassWatcher() {
  if (classWatcher || !document.documentElement) return;
  classWatcher = new MutationObserver(() => {
    if (enabled && document.documentElement && !document.documentElement.classList.contains(CLS)) injectReaderStyle();
  });
  classWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
}

function apply(flag) {
  if (flag) injectReaderStyle();
  else if (document.documentElement) document.documentElement.classList.remove(CLS);
  ensureClassWatcher();
  const engine = getEngine();
  if (!engine) {
    if (flag && !engineRetry) {
      let tries = 0;
      engineRetry = setInterval(() => {
        const e = getEngine();
        if (e) { clearInterval(engineRetry); engineRetry = null; apply(true); }
        else if (++tries >= 50) { clearInterval(engineRetry); engineRetry = null; console.warn('[' + PREFIX + '-dark] 内置 DarkReader 引擎未就绪'); }
      }, 100);
    }
    return;
  }
  if (domWatcher) { domWatcher.disconnect(); domWatcher = null; }
  try {
    if (!flag) { engine.disable(); return; }
    if (typeof GM_xmlhttpRequest === 'function' && typeof engine.setFetchMethod === 'function') {
      engine.setFetchMethod(gmFetch);
    }
    // document-start 时 Chromium 可能还没有 documentElement（尚未开始解析），
    // 此时 DarkReader.enable 内部 appendChild 会抛 null；等根节点出现再启用。
    if (document.documentElement) { engine.enable(DR_THEME); return; }
    domWatcher = new MutationObserver(() => {
      if (!document.documentElement) return;
      domWatcher.disconnect();
      domWatcher = null;
      apply(enabled);
    });
    domWatcher.observe(document, { childList: true });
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
