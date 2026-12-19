import { readConfig, writeConfigValue, MENU_LABELS } from './config.js';
import { startObserver, syncPageType } from './observer.js';

// 构建脚本会将样式文本内联替换到 STYLE_BUNDLES 中
const STYLE_BUNDLES = {
  layout: __STYLE_LAYOUT__,
  expand: __STYLE_EXPAND__,
  home: __STYLE_HOME__,
  effects: __STYLE_EFFECTS__,
  danmaku: __STYLE_DANMAKU__,
  chat: __STYLE_CHAT__,
  watermark: '[class*="watermark-"] { display: none !important; }',
};

function injectStyle(id, cssText) {
  if (!cssText) return;
  const existing = document.getElementById(id);
  if (existing) existing.remove();

  if (typeof GM_addStyle === 'function') {
    const el = GM_addStyle(cssText);
    if (el && el.id !== undefined) el.id = id;
    return;
  }

  const style = document.createElement('style');
  style.id = id;
  style.textContent = cssText;
  (document.head || document.documentElement).appendChild(style);
}

function removeInjectedStyles() {
  const keys = ['layout', 'expand', 'home', 'effects', 'danmaku', 'chat', 'watermark'];
  for (const k of keys) {
    const el = document.getElementById(`dy-cleaner-style-${k}`);
    if (el) el.remove();
  }
}

function registerMenu(config) {
  if (typeof GM_registerMenuCommand !== 'function') return;
  for (const [key, label] of Object.entries(MENU_LABELS)) {
    const stateText = config[key] ? '✅ 已开启' : '❌ 已关闭';
    GM_registerMenuCommand(`${stateText} - ${label}`, () => {
      writeConfigValue(key, !config[key]);
      location.reload();
    });
  }
}

function triggerLayoutResize() {
  const dispatch = () => window.dispatchEvent(new Event('resize'));
  requestAnimationFrame(dispatch);
  setTimeout(dispatch, 300);
}

export function bootstrap() {
  const config = readConfig();
  syncPageType(config);
  removeInjectedStyles();

  if (config.hideLayoutAds) injectStyle('dy-cleaner-style-layout', STYLE_BUNDLES.layout);
  if (config.expandPlayerLayout) injectStyle('dy-cleaner-style-expand', STYLE_BUNDLES.expand);
  if (config.minimalHome) injectStyle('dy-cleaner-style-home', STYLE_BUNDLES.home);
  if (config.hideEffects) injectStyle('dy-cleaner-style-effects', STYLE_BUNDLES.effects);
  if (config.simplifyDanmaku) injectStyle('dy-cleaner-style-danmaku', STYLE_BUNDLES.danmaku);
  if (config.simplifyChat) injectStyle('dy-cleaner-style-chat', STYLE_BUNDLES.chat);
  if (config.hideWatermark) injectStyle('dy-cleaner-style-watermark', STYLE_BUNDLES.watermark);

  startObserver(config);
  registerMenu(config);

  if (config.expandPlayerLayout) {
    triggerLayoutResize();
  }
}

bootstrap();
