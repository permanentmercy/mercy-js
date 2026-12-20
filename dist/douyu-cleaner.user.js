// ==UserScript==
// @name         斗鱼直播极致净化 (Douyu Cleaner)
// @namespace    https://douyu.com/
// @version      1.2.3
// @description  屏蔽斗鱼直播间所有广告、活动横幅、皮肤、进场/礼物特效、充值推广；等比扩展宽屏画面并消除底部灰条；精简视频弹幕；保留右侧聊天栏及emoji表情；极简首页仅保留居中搜索栏。
// @author       Antigravity
// @updateURL     https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/douyu-cleaner.user.js
// @downloadURL   https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/douyu-cleaner.user.js
// @match        https://www.douyu.com/*
// @match        https://douyu.com/*
// @run-at       document-start
// @grant        GM_addStyle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// ==/UserScript==

(function () {
  'use strict';

  // --- config.js ---
/**
 * 默认配置与 Tampermonkey 存储封装
 * 支持在油猴环境外（如 DevTools 实时调试注入）优雅降级
 */
const DEFAULT_CONFIG = {
  hideLayoutAds: true,
  expandPlayerLayout: true,
  minimalHome: true,
  hideEffects: true,
  simplifyDanmaku: true,
  simplifyChat: true,
  hideWatermark: true,
};
const MENU_LABELS = {
  hideLayoutAds: '屏蔽页面广告/活动/礼物充值栏',
  expandPlayerLayout: '扩展直播画面并隐藏底部灰条（控制栏悬停显示）',
  minimalHome: '极简首页（仅保留居中搜索栏）',
  hideEffects: '屏蔽特效/进场动画/广播/互动弹窗',
  simplifyDanmaku: '精简视频弹幕（去贵族框与贴图，保留文字和emoji）',
  simplifyChat: '精简聊天栏（去榜单/牌子/贵族/喇叭，保留聊天与emoji）',
  hideWatermark: '隐藏播放器房间水印',
};

const STORAGE_PREFIX = 'dy_cleaner_v1_';
function readConfig() {
  const cfg = { ...DEFAULT_CONFIG };
  if (typeof GM_getValue === 'function') {
    for (const key of Object.keys(DEFAULT_CONFIG)) {
      cfg[key] = Boolean(GM_getValue(STORAGE_PREFIX + key, DEFAULT_CONFIG[key]));
    }
  }
  return cfg;
}
function writeConfigValue(key, value) {
  if (typeof GM_setValue === 'function') {
    GM_setValue(STORAGE_PREFIX + key, Boolean(value));
  }
}

  // --- observer.js ---
/**
 * 动态 DOM 清理观察器：
 * 1) 标记首页状态（html[data-dy-page="home"]）并停止首页后台自动播放的视频流
 * 2) 过滤聊天列表中不含正文或属于送礼/进场/充值系统的条目
 * 3) 拦截动态挂载到 body 的充值/贵族/钻粉/活动推广弹窗（排除设置与确认框）
 * 4) 首次在直播间隐藏顶部巨幅横幅后重置页面滚动位置到顶部
 */

const HOME_PATHS = new Set(['/', '/index', '/index.html']);

const RECHARGE_PROMO_KEYWORDS = [
  '首充',
  '立即充值',
  '鱼翅充值',
  '开通钻粉',
  '成为钻粉',
  '开通贵族',
  '续费贵族',
  '办卡立刻上车',
  '送礼解锁',
];

const POPUP_CLASS_OR_ID_RE =
  /(recharge|pay|noble|diamond|gift.*modal|act.*dialog|promo|redpacket|lottery)/i;

const PROTECTED_IDS = new Set([
  'root',
  'js-header',
  'js-player-main',
  'js-player-asideMain',
  'js-accountLimitDialog',
  'new-kill-ie',
]);
function isHomePage() {
  const normalized = location.pathname.replace(/\/+$/, '') || '/';
  return HOME_PATHS.has(normalized);
}
function syncPageType(config) {
  const rootEl = document.documentElement;
  if (!rootEl) return;
  if (config.minimalHome && isHomePage()) {
    rootEl.dataset.dyPage = 'home';
  } else {
    delete rootEl.dataset.dyPage;
  }
}

function stopHomeHeroVideos(config) {
  if (!config.minimalHome || !isHomePage()) return;

  const videos = document.querySelectorAll('main video');
  for (const v of videos) {
    try {
      v.pause();
      v.muted = true;
      v.removeAttribute('src');
      v.srcObject = null;
      v.load();
    } catch {
      // ignore media cleanup error
    }
    v.remove();
  }

  const searchInput = document.querySelector('.Header-search-wrap input');
  if (searchInput && searchInput.placeholder !== '搜索直播间 / 主播 / 房间号') {
    searchInput.placeholder = '搜索直播间 / 主播 / 房间号';
  }
}

function isProtectedNode(el) {
  if (!el || el.nodeType !== 1) return true;
  if (PROTECTED_IDS.has(el.id)) return true;
  if (el.closest('#js-player-main, #js-player-asideMain, #js-header')) return true;
  if (
    el.classList.contains('SettingsPannel__iUSKg') ||
    el.querySelector('.SettingsPannel__iUSKg, [class*="SettingsPannel"], [class*="confirm__"]')
  ) {
    return true;
  }
  return false;
}

function cleanChatItem(li) {
  if (!li || li.nodeType !== 1) return;
  if (!li.classList.contains('Barrage-listItem')) return;
  if (li.dataset.dyCleanChecked === '1') return;
  li.dataset.dyCleanChecked = '1';

  // 只保留包含 .Barrage-content 聊天正文的发言条目，系统欢迎/送礼/续费等没有正文的元素一律隐藏
  const hasContent = Boolean(li.querySelector('.Barrage-content'));
  if (!hasContent) {
    li.setAttribute('data-dy-clean-hide', '1');
  }
}

function scanChatList(listEl) {
  if (!listEl) return;
  const items = listEl.children;
  for (let i = 0; i < items.length; i++) {
    cleanChatItem(items[i]);
  }
}

function inspectPopupNode(el) {
  if (!el || el.nodeType !== 1) return;
  if (isProtectedNode(el)) return;

  const idAndClass = `${el.id || ''} ${typeof el.className === 'string' ? el.className : ''}`;
  if (POPUP_CLASS_OR_ID_RE.test(idAndClass)) {
    el.setAttribute('data-dy-clean-hide', '1');
    return;
  }

  // 仅针对直接挂在 body 下的浮层/弹窗容器检测推广文案，避免误伤正文
  if (el.parentElement === document.body) {
    const text = (el.innerText || '').trim();
    if (text && text.length < 400) {
      for (const kw of RECHARGE_PROMO_KEYWORDS) {
        if (text.includes(kw)) {
          el.setAttribute('data-dy-clean-hide', '1');
          return;
        }
      }
    }
  }
}

function hookHistoryNavigation(onNavigate) {
  if (window.__dyCleanerHistoryHooked) return;
  window.__dyCleanerHistoryHooked = true;

  const wrapHistory = (method) => {
    const original = history[method];
    if (typeof original !== 'function') return;
    history[method] = function (...args) {
      const ret = original.apply(this, args);
      queueMicrotask(onNavigate);
      return ret;
    };
  };

  wrapHistory('pushState');
  wrapHistory('replaceState');
  window.addEventListener('popstate', onNavigate);
}
function startObserver(config) {
  if (window.__dyCleanerStopObserver) {
    try {
      window.__dyCleanerStopObserver();
    } catch {
      // ignore cleanup error
    }
  }

  let observedChatList = null;
  let chatObserver = null;

  const handleRouteSync = () => {
    syncPageType(config);
    stopHomeHeroVideos(config);
  };

  hookHistoryNavigation(handleRouteSync);

  const attachChatObserver = () => {
    if (!config.simplifyChat || isHomePage()) return;
    const listEl = document.querySelector('#js-barrage-list');
    if (!listEl || listEl === observedChatList) return;

    if (chatObserver) chatObserver.disconnect();
    observedChatList = listEl;
    scanChatList(listEl);

    chatObserver = new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          cleanChatItem(node);
        }
      }
    });
    chatObserver.observe(listEl, { childList: true });
  };

  let bodyScanQueued = false;
  const pendingNodes = new Set();

  const flushBodyNodes = () => {
    bodyScanQueued = false;
    handleRouteSync();
    attachChatObserver();
    if (config.hideEffects || config.hideLayoutAds) {
      for (const node of pendingNodes) {
        inspectPopupNode(node);
      }
    }
    pendingNodes.clear();
  };

  const bodyObserver = new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const node of m.addedNodes) {
        if (node.nodeType === 1) {
          pendingNodes.add(node);
        }
      }
    }
    if (!bodyScanQueued) {
      bodyScanQueued = true;
      requestAnimationFrame(flushBodyNodes);
    }
  });

  const init = () => {
    handleRouteSync();
    attachChatObserver();
    if (config.hideEffects || config.hideLayoutAds) {
      for (const child of document.body.children) {
        inspectPopupNode(child);
      }
    }
    if (config.hideLayoutAds && !isHomePage() && document.body.classList.contains('live-next-body')) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    bodyObserver.observe(document.body, { childList: true, subtree: true });
  };

  if (document.body) {
    init();
  } else {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  }

  window.__dyCleanerStopObserver = () => {
    bodyObserver.disconnect();
    if (chatObserver) chatObserver.disconnect();
  };
}

  // --- main.js ---
// 构建脚本会将样式文本内联替换到 STYLE_BUNDLES 中
const STYLE_BUNDLES = {
  layout: "/* 页面级广告、活动横幅、皮肤、充值/礼物栏与顶部/底部推广清理 */\n\n/* 1. 直播间顶部活动横幅与播放器下方钻粉/活动墙（限定直播间页面，避免影响首页与分区页） */\nbody.live-next-body #root > .wm-general,\nbody.live-next-body #root > .bc-wrapper,\nbody.live-next-body #bc387 {\n  display: none !important;\n  height: 0 !important;\n  overflow: hidden !important;\n}\n\n/* 补偿被隐藏的 .wm-general 原有的 margin-top: 60px，避免播放器标题栏被顶部固定导航栏遮挡 */\nbody.live-next-body [class*=\"playerWrap__\"] {\n  margin-top: 60px !important;\n}\n\n/* 2. 移除房间主题背景皮肤图（保留暗色主题兼容性，不强设浅色背景） */\nbody.live-next-body #bc3,\nbody.live-next-body #bc3-bgblur,\nbody.live-next-body [class*=\"playerBackground\"],\nbody.live-next-body [class*=\"player__\"] [class*=\"title__\"] {\n  background-image: none !important;\n}\n\nbody.live-next-body [class*=\"sidebar__\"] {\n  --asideTop-background-image: none !important;\n  --asideBottom-background-image: none !important;\n}\n\n/* 3. 顶部导航栏精简：保留 Logo、主导航、搜索、历史、关注、登录；隐藏任务/下载/开播/创作中心/鱼吧消息/活动悬浮 */\n#js-header .Header-taskentry-wrap,\n#js-header .Header-download-wrap,\n#js-header .Header-broadcast-wrap,\n#js-header .Header-createcenter-wrap,\n#js-header .Header-yubamessage-wrap,\n#js-header .SupremeRightHeader {\n  display: none !important;\n}\n\n/* 4. 直播间标题栏右侧活动角标（冲钻中、排名倒计时等） */\n[class*=\"player__\"] [class*=\"title__\"] [class*=\"activeContainer__\"] {\n  display: none !important;\n}\n\n/* 5. 隐藏播放器底部任务/抽奖/礼物/充值工具栏，并让视频区扩展至控制栏上方（非全屏模式控制栏高度为 50px） */\n[class*=\"player__\"] [class*=\"interactive__\"],\n#js-player-toolbar {\n  display: none !important;\n  height: 0 !important;\n  overflow: hidden !important;\n}\n\nbody.live-next-body:not(.is-fullScreen):not(.is-fullScreenPage) [class*=\"player__\"] [class*=\"stream__\"] {\n  bottom: 50px !important;\n  height: auto !important;\n}\n\n/* 隐藏底部礼物栏后，清零全屏/网页全屏下为礼物栏预留的底部间距，让进度条与控制栏贴合屏幕底部 */\nbody.live-next-body [class*=\"stage__\"],\nbody.live-next-body [class*=\"player__\"] {\n  --stage-player-gap-bottom: 0px !important;\n}\n\nbody.live-next-body [class*=\"stage__\"] [class*=\"case__\"] {\n  padding-bottom: 0 !important;\n}\n\n/* 6. 右侧边缘悬浮活动挂件、侧边快捷栏与客服入口 */\n#js-room-activity,\n#js-room-snapbar,\n[class*=\"snapbar__\"],\n[class*=\"snapbarMenu__\"],\n.liveNextActivityCommonPendant,\n[class*=\"ActivityRomanticAct\"],\n.ActBase,\n#webmActKefuWeidget {\n  display: none !important;\n}\n\n/* 7. 全局挂载在 body 下的礼物大厅/冠名/随机特效/充值推广容器 */\n#liveActivityGiftHallEnter202308,\n#giftNamingEnter,\n#actRandomEffectGiftBanner,\n#TestGetAnchorEnter,\n.JS-PlayerEffectWrap {\n  display: none !important;\n}\n",
  expand: "/* 宽屏等比扩展直播画面并消除底部灰条（仅作用于非全屏模式，全屏/网页全屏保留原生自适应与自动隐藏） */\n\nbody.live-next-body:not(.is-fullScreen):not(.is-fullScreenPage) {\n  overflow-x: hidden !important;\n}\n\nbody.live-next-body:not(.is-fullScreen):not(.is-fullScreenPage) [class*=\"playerWrap__\"] {\n  margin-top: 60px !important;\n  padding: 8px 16px !important;\n  height: calc(100vh - 60px) !important;\n  min-height: calc(100vh - 60px) !important;\n  box-sizing: border-box !important;\n}\n\nbody.live-next-body:not(.is-fullScreen):not(.is-fullScreenPage) [class*=\"playerWrap__\"] > div:has([class*=\"stage__\"]),\nbody.live-next-body:not(.is-fullScreen):not(.is-fullScreenPage) [class*=\"stage__\"] {\n  width: 100% !important;\n  height: 100% !important;\n}\n\nbody.live-next-body:not(.is-fullScreen):not(.is-fullScreenPage) #js-player-main {\n  flex: 1 1 0% !important;\n  min-width: 0 !important;\n  height: 100% !important;\n}\n\nbody.live-next-body:not(.is-fullScreen):not(.is-fullScreenPage) #js-player-main > [class*=\"player__\"] {\n  width: 100% !important;\n  height: 100% !important;\n}\n\nbody.live-next-body:not(.is-fullScreen):not(.is-fullScreenPage) [class*=\"player__\"] [class*=\"title__\"] {\n  width: 100% !important;\n}\n\nbody.live-next-body:not(.is-fullScreen):not(.is-fullScreenPage) [class*=\"sidebar__\"],\nbody.live-next-body:not(.is-fullScreen):not(.is-fullScreenPage) #js-player-asideMain {\n  height: 100% !important;\n}\n\n/* 回收视频下方 50px 控制栏占位，视频铺满至底部；控制栏改为悬停浮层显示 */\nbody.live-next-body:not(.is-fullScreen):not(.is-fullScreenPage) [class*=\"player__\"] [class*=\"stream__\"] {\n  bottom: 0 !important;\n  height: auto !important;\n}\n\nbody.live-next-body:not(.is-fullScreen):not(.is-fullScreenPage) [class*=\"stream__\"] [class*=\"case__\"] {\n  bottom: 0 !important;\n  z-index: 30 !important;\n  opacity: 0 !important;\n  pointer-events: none !important;\n  transition: opacity 0.18s ease !important;\n}\n\nbody.live-next-body:not(.is-fullScreen):not(.is-fullScreenPage) [class*=\"stream__\"]:hover [class*=\"case__\"],\nbody.live-next-body:not(.is-fullScreen):not(.is-fullScreenPage) [class*=\"stream__\"] [class*=\"case__\"]:hover {\n  opacity: 1 !important;\n  pointer-events: auto !important;\n  background: linear-gradient(to top, rgba(0, 0, 0, 0.72), rgba(0, 0, 0, 0)) !important;\n}\n\n/* 确保弹幕容器与视频元素随扩展后的容器等比自适应，不裁剪、不拉伸 */\nbody.live-next-body [class*=\"comment-\"] [class*=\"danmu-\"] {\n  width: 100% !important;\n  height: 100% !important;\n}\n\nbody.live-next-body #js-player-video video {\n  width: 100% !important;\n  height: 100% !important;\n  object-fit: contain !important;\n}\n",
  home: "/* 斗鱼极简首页：仅保留居中搜索栏，屏蔽一切推荐流、背景视频、导航与广告 */\n\nhtml[data-dy-page=\"home\"],\nhtml[data-dy-page=\"home\"] body {\n  height: 100vh !important;\n  overflow: hidden !important;\n  margin: 0 !important;\n  padding: 0 !important;\n}\n\n/* 隐藏除顶栏与全局 SVG 图标精灵外的所有顶层元素（#__SVG_SPRITE_NODE__ 为搜索图标所需） */\nhtml[data-dy-page=\"home\"] body > :not(#js-header):not(#__SVG_SPRITE_NODE__):not(script):not(style) {\n  display: none !important;\n}\n\n/* 隐藏顶栏中除搜索框之外的所有元素 */\nhtml[data-dy-page=\"home\"] #js-header .Header-left,\nhtml[data-dy-page=\"home\"] #js-header .HeaderNav,\nhtml[data-dy-page=\"home\"] #js-header .SupremeRightHeader,\nhtml[data-dy-page=\"home\"] #js-header .Header-right > :not(.Header-search-wrap) {\n  display: none !important;\n}\n\n/* 将顶栏容器变为透明全屏居中弹性盒，并添加柔和背景微光 */\nhtml[data-dy-page=\"home\"] #js-header {\n  position: static !important;\n  width: 0 !important;\n  height: 0 !important;\n  background: transparent !important;\n  border: none !important;\n  box-shadow: none !important;\n}\n\nhtml[data-dy-page=\"home\"] #js-header .Header-wrap {\n  position: fixed !important;\n  inset: 0 !important;\n  width: 100vw !important;\n  height: 100vh !important;\n  display: flex !important;\n  align-items: center !important;\n  justify-content: center !important;\n  background: radial-gradient(ellipse 68% 48% at 50% 42%, rgba(255, 122, 24, 0.08), transparent 70%) !important;\n  border: none !important;\n  box-shadow: none !important;\n  padding: 0 !important;\n  margin: 0 !important;\n  z-index: 100 !important;\n}\n\nhtml[data-dy-page=\"home\"] #js-header .Header,\nhtml[data-dy-page=\"home\"] #js-header .Header-right {\n  width: auto !important;\n  height: auto !important;\n  display: flex !important;\n  align-items: center !important;\n  justify-content: center !important;\n  background: transparent !important;\n  background-image: none !important;\n  border: none !important;\n  box-shadow: none !important;\n  padding: 0 !important;\n  margin: 0 !important;\n}\n\n/* 彻底清除 .Search 原生矩形边框与右外边距，消除双层重叠边框与偏移 */\nhtml[data-dy-page=\"home\"] #js-header .Header-search-wrap {\n  width: min(620px, 88vw) !important;\n  height: auto !important;\n  margin: -6vh 0 0 0 !important;\n  padding: 0 !important;\n  position: relative !important;\n}\n\nhtml[data-dy-page=\"home\"] #js-header .Search {\n  width: 100% !important;\n  height: auto !important;\n  margin: 0 !important;\n  padding: 0 !important;\n  border: none !important;\n  background: transparent !important;\n  background-image: none !important;\n  box-shadow: none !important;\n  border-radius: 0 !important;\n  position: relative !important;\n}\n\n/* 单层毛玻璃居中胶囊搜索框 */\nhtml[data-dy-page=\"home\"] #js-header .Search-Input {\n  width: 100% !important;\n  height: 56px !important;\n  padding: 0 8px 0 24px !important;\n  border-radius: 999px !important;\n  border: 1px solid rgba(255, 255, 255, 0.14) !important;\n  background: rgba(255, 255, 255, 0.06) !important;\n  backdrop-filter: blur(16px) !important;\n  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.06) !important;\n  box-sizing: border-box !important;\n  display: flex !important;\n  align-items: center !important;\n  gap: 12px !important;\n  transition: border-color 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease !important;\n}\n\nhtml[data-dy-page=\"home\"] #js-header .Search-Input:hover {\n  border-color: rgba(255, 255, 255, 0.24) !important;\n  background: rgba(255, 255, 255, 0.08) !important;\n  box-shadow: 0 16px 44px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.08) !important;\n}\n\nhtml[data-dy-page=\"home\"] #js-header .Search-Input:focus-within {\n  border-color: rgba(255, 122, 24, 0.7) !important;\n  background: rgba(255, 255, 255, 0.09) !important;\n  box-shadow: 0 16px 44px rgba(0, 0, 0, 0.45), 0 0 0 4px rgba(255, 122, 24, 0.16) !important;\n}\n\nhtml[data-dy-page=\"home\"] #js-header .Search-Input-input {\n  flex: 1 1 auto !important;\n  min-width: 0 !important;\n  width: auto !important;\n  height: 100% !important;\n  margin: 0 !important;\n  padding: 0 !important;\n  border: none !important;\n  background: transparent !important;\n  display: flex !important;\n  align-items: center !important;\n}\n\nhtml[data-dy-page=\"home\"] #js-header .Search-Input-input input {\n  width: 100% !important;\n  height: 100% !important;\n  margin: 0 !important;\n  padding: 0 !important;\n  font-size: 16px !important;\n  letter-spacing: 0.2px !important;\n  caret-color: #ff7a18 !important;\n  background: transparent !important;\n  border: none !important;\n  outline: none !important;\n  box-shadow: none !important;\n}\n\nhtml[data-dy-page=\"home\"] #js-header .Search-Input-input input::placeholder {\n  opacity: 0.55 !important;\n}\n\n/* 圆形橙色主题搜索按钮 */\nhtml[data-dy-page=\"home\"] #js-header .Search-Input-submit {\n  flex: 0 0 auto !important;\n  width: 40px !important;\n  height: 40px !important;\n  padding: 0 !important;\n  margin: 0 !important;\n  border-radius: 50% !important;\n  border: none !important;\n  background: linear-gradient(135deg, #ff7a18 0%, #ff5500 100%) !important;\n  color: #ffffff !important;\n  box-shadow: 0 4px 14px rgba(255, 102, 0, 0.35) !important;\n  display: flex !important;\n  align-items: center !important;\n  justify-content: center !important;\n  cursor: pointer !important;\n  transition: transform 0.16s ease, filter 0.16s ease, box-shadow 0.16s ease !important;\n}\n\nhtml[data-dy-page=\"home\"] #js-header .Search-Input-submit:hover {\n  transform: scale(1.05) !important;\n  filter: brightness(1.08) !important;\n  box-shadow: 0 6px 18px rgba(255, 102, 0, 0.48) !important;\n}\n\nhtml[data-dy-page=\"home\"] #js-header .Search-Input-submit:active {\n  transform: scale(0.96) !important;\n}\n\nhtml[data-dy-page=\"home\"] #js-header .Search-Input-submit svg {\n  width: 18px !important;\n  height: 18px !important;\n  color: #ffffff !important;\n  fill: currentColor !important;\n}\n\n/* 搜索联想下拉若展开，对齐胶囊搜索框并圆角化 */\nhtml[data-dy-page=\"home\"] #js-header .Search-suggest,\nhtml[data-dy-page=\"home\"] #js-header .Search-drop {\n  top: calc(100% + 10px) !important;\n  width: 100% !important;\n  left: 0 !important;\n  border-radius: 16px !important;\n  overflow: hidden !important;\n}\n",
  effects: "/* 播放器与侧边栏特效、跨房广播、互动投票与广告浮层清理 */\n\n/* 1. 播放器内广告、挂件、竞猜、互动投票、PK条、贴片 */\n#player_h5_adDom,\n#player_h5_gameTips,\n#js-player-pendant,\n#js-player-guessgame,\n#js-player-interactive-panel,\n#js-player-above-controller,\n[class*=\"case__\"] [class*=\"pk__\"],\n#js-layout-fixed-banner,\n#js-layout-fixed-buff,\n#js-layout-fixed-right {\n  display: none !important;\n}\n\n/* 2. 播放器内跨房宝箱广播、全屏礼物 SVGA/VAP 特效、赛事互动浮层与画中画广告 */\n[class*=\"broadcastDiv-\"],\n[class*=\"customBc-\"],\n[class*=\"ordinaryBcBox-\"],\n#js-player-video-widgets .DanmuEffectDom,\n#js-player-video-widgets .EffectPlayerDom,\n#js-player-video-widgets .MatchSystemPlayerInteractive,\n#js-player-video-widgets .XinghaiAd,\n#PIPAdLayer-wrapper,\n.ConfigBroadcast {\n  display: none !important;\n}\n\n/* 3. 播放器内活动弹窗/投票浮层（保留 #js-player-video、#js-player-video-widgets 和 #js-player-controlbar） */\n#js-player-video-above .video-above,\n#js-player-dialog .player-dialog {\n  display: none !important;\n}\n\n/* 4. 侧边栏进场特效、SVGA/MP4/Spine 动画、礼物横幅与顶部飘屏 */\n#js-player-asideMain .SvgaConfigEffect,\n#js-player-asideMain .DiamondsFansSvgaPlayerDom,\n#js-player-asideMain .AsideEffectPlayerDom,\n#js-player-asideMain .layout-Player-effect,\n#js-player-asideMain .ChatEffect,\n#js-aside-gift-barrage-banner,\n.NewGiftBarrageBanner,\n.GiftEffect-box,\n.Barrage-topFloater,\n.BarrageBanner,\n.SignBarrage,\n.BarrageCmd,\n#js-spine-player,\n.spinePlayer,\n.mp4EffctPlayer,\n#js-svgaV1-player,\n.svgaV1EffctPlayer {\n  display: none !important;\n}\n\n/* 5. 动态拦截标记的弹窗/推广元素 */\n[data-dy-clean-hide=\"1\"] {\n  display: none !important;\n}\n",
  danmaku: "/* 视频弹幕精简：去除高阶置顶、贵族头像/框体/动态贴图与炫彩渐变，保留干净文字与 emoji */\n\n/* 1. 隐藏高阶置顶/付费滞留弹幕层 */\n[class*=\"comment-\"] [class*=\"higherDiv-\"],\n[class*=\"comment-\"] [class*=\"retentionDanmuDiv-\"],\n#comment-dzjy-container,\n#comment-higher-container {\n  display: none !important;\n}\n\n/* 2. 隐藏贵族弹幕的头像、爵位图标、前后缀贴图与动态背景贴图（保留表情类图片） */\n[class*=\"danmuItem-\"] [class*=\"super-user-icon-\"],\n[class*=\"danmuItem-\"] [class*=\"super-noble-icon-\"],\n[class*=\"danmuItem-\"] [class*=\"afterpic-\"],\n[class*=\"danmuItem-\"] [class*=\"beforepic-\"],\n[class*=\"danmuItem-\"] > div[style*=\"background\"],\n[class*=\"danmuItem-\"] [class*=\"super-text-\"] > img:not([class*=\"emot\"]):not([class*=\"emoji\"]) {\n  display: none !important;\n}\n\n/* 3. 扁平化贵族弹幕框体 */\n[class*=\"danmuItem-\"][class*=\"noble-\"],\n[class*=\"danmuItem-\"] [class*=\"super-text-\"] {\n  background: none !important;\n  background-image: none !important;\n  border: none !important;\n  box-shadow: none !important;\n  height: auto !important;\n  padding: 0 !important;\n  line-height: 1.3 !important;\n}\n\n/* 4. 统一干净的纯白文字样式与适度透明度，并确保 emoji 清晰显示 */\n[class*=\"danmuItem-\"] {\n  opacity: 0.85 !important;\n}\n\n[class*=\"danmuItem-\"],\n[class*=\"danmuItem-\"] [class*=\"text-\"],\n[class*=\"danmuItem-\"] [class*=\"textWrap-\"],\n[class*=\"danmuItem-\"] [class*=\"super-text-\"] {\n  color: #ffffff !important;\n  -webkit-text-fill-color: #ffffff !important;\n  font-size: 20px !important;\n  text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.85) !important;\n  background: none !important;\n  background-image: none !important;\n}\n\n[class*=\"danmuItem-\"] .emoji,\n[class*=\"danmuItem-\"] img[class*=\"emot\"],\n[class*=\"danmuItem-\"] img[class*=\"emoji\"] {\n  display: inline-block !important;\n  vertical-align: middle !important;\n  -webkit-text-fill-color: initial !important;\n  text-shadow: none !important;\n}\n",
  chat: "/* 右侧聊天栏精简：去除榜单、等级牌、粉丝牌、VIP背景、送礼/入场系统消息与氪金按钮；保留聊天正文、emoji 与表情面板 */\n\n/* 1. 隐藏顶部贵宾/在线/钻粉榜单与悬浮广告，让聊天区纵向撑满 */\n#js-player-asideMain .layout-Player-rank,\n#js-player-asideMain .layout-Player-rankAll,\n#js-player-asideTopSuspension {\n  display: none !important;\n  height: 0 !important;\n}\n\n#js-player-asideMain .layout-Player-asideMainTop {\n  display: flex !important;\n  flex-direction: column !important;\n}\n\n#js-player-asideMain .layout-Player-barrageStage {\n  flex: 1 1 0% !important;\n  height: auto !important;\n  min-height: 0 !important;\n}\n\n/* 2. 隐藏非普通聊天消息（系统提示、入场欢迎、礼物消息、贵族播报、红包、底部悬浮入场条与动态标记项） */\n#js-barrage-extend-container,\n#js-barrage-extendList,\n#js-barrage-list .Barrage-listItem:has(.Barrage-message),\n#js-barrage-list .Barrage-listItem:has(.Barrage-userEnter),\n#js-barrage-list .Barrage-listItem:has([class*=\"Barrage-notice--gift\"]),\n#js-barrage-list .Barrage-listItem:has([class*=\"Barrage-notice--noble\"]),\n#js-barrage-list .Barrage-listItem:has([class*=\"Barrage-notice--redEnvelope\"]),\n#js-barrage-list .Barrage-listItem[data-dy-clean-hide=\"1\"] {\n  display: none !important;\n}\n\n/* 3. 去除聊天消息中的用户等级、粉丝牌、战队牌、至尊图标、座驾等徽章（不触碰 .Barrage-content 内任何元素） */\n#js-barrage-list .Barrage-listItem .UserLevel,\n#js-barrage-list .Barrage-listItem .js-user-level,\n#js-barrage-list .Barrage-listItem .FansMedalWrap,\n#js-barrage-list .Barrage-listItem dy-fan-medal,\n#js-barrage-list .Barrage-listItem .TeamFansWrapper,\n#js-barrage-list .Barrage-listItem .SupremeRightIconJSX,\n#js-barrage-list .Barrage-listItem .js-supreme-icon,\n#js-barrage-list .Barrage-listItem .Motor,\n#js-barrage-list .Barrage-listItem .Baby,\n#js-barrage-list .Barrage-listItem .Barrage-icon,\n#js-barrage-list .Barrage-listItem .Barrage-noble,\n#js-barrage-list .Barrage-listItem .RoomLevel,\n#js-barrage-list .Barrage-listItem .Medal,\n#js-barrage-list .Barrage-listItem .ChatAchievement,\n#js-barrage-list .Barrage-listItem .ChatAchievement-image,\n#js-barrage-list .Barrage-listItem .Barrage-notice--normalBarrage > div > picture,\n#js-barrage-list .Barrage-listItem [class*=\"Barrage-roomVip\"] > div > picture {\n  display: none !important;\n}\n\n/* 4. 去除 VIP 消息底色与付费炫彩渐变文字，保持深/浅色模式自适应 */\n#js-barrage-list [class*=\"Barrage-roomVip\"] {\n  background: transparent !important;\n  background-image: none !important;\n  border: none !important;\n  padding: 0 !important;\n}\n\n#js-barrage-list .Barrage-content.is-gradient,\n#js-barrage-list .Barrage-content[class*=\"Barrage-content--color\"] {\n  background: none !important;\n  background-image: none !important;\n  -webkit-background-clip: initial !important;\n  -webkit-text-fill-color: inherit !important;\n  color: inherit !important;\n}\n\n/* 5. 显式确保聊天正文里的 emoji 与表情图片可见且对齐 */\n#js-barrage-list .Barrage-content .emoji,\n#js-barrage-list .Barrage-content img {\n  display: inline-block !important;\n  vertical-align: middle !important;\n  -webkit-text-fill-color: initial !important;\n}\n\n/* 6. 聊天栏底部工具与输入区精简：保留 .ChatEmotion(表情)、.BarrageFilter(屏蔽)、.ShieldTool-content(盾牌)、.ChatSend(输入框) */\n.ChatToolBar .Horn4Category,\n.ChatToolBar .ChatNobleBarrage,\n.ChatToolBar .ChatFansBarrage,\n.ChatToolBar .PopularBarrage,\n.ChatToolBar .BarrageWord,\n.ChatToolBar .ChatBarrageCollect,\n.ChatToolBar .EnergyBarrageIcon,\n.ChatSpeak .FansMedalPanel-container {\n  display: none !important;\n}\n\n.ChatToolBar .ChatEmotion,\n.ChatToolBar .BarrageFilter,\n.ChatToolBar .ShieldTool-content,\n.ChatSpeak .ChatSend {\n  display: flex !important;\n}\n",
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
function bootstrap() {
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
})();
