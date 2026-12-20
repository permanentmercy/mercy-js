// ==UserScript==
// @name         抖音直播净化 (Douyin Live Cleaner)
// @namespace    https://douyin.com/
// @version      1.0.2
// @description  屏蔽抖音直播间的礼物栏、充值入口、人气榜、在线观众榜、飘屏礼物与进房特效，保留视频与聊天弹幕。
// @author       Antigravity
// @updateURL     https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/douyin-cleaner.user.js
// @downloadURL   https://raw.githubusercontent.com/permanentmercy/mercy-js/main/dist/douyin-cleaner.user.js
// @match        https://www.douyin.com/*
// @match        https://live.douyin.com/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// ==/UserScript==

(function () {
  'use strict';
const STYLE_CLEAN = "/* 抖音直播净化 - 隐藏规则（只隐藏标记节点，不动视频与聊天）\n   注意：标记值可能是 gift-bar / popularity / audience-rank / gift-effect，\n   必须用「属性存在」选择器，不要写成 =\"1\"，否则所有标记都不会命中。 */\nhtml[data-dy-clean] [data-dy-clean-hide] {\n  display: none !important;\n}\n\n/* 隐藏礼物栏后，视频区要占满空出来的底部空间：\n   直播播放器容器通常有固定高度/底部预留，这里解除并让视频按 contain 铺满。 */\nhtml[data-dy-clean] [data-dy-clean-hide=\"gift-bar\"] {\n  height: 0 !important;\n  min-height: 0 !important;\n  padding: 0 !important;\n  margin: 0 !important;\n}\nhtml[data-dy-clean] [data-dy-clean-hide=\"gift-bar\"] ~ * {\n  /* 让礼物栏之后的兄弟节点（若有）不被挤占 */\n}\nhtml[data-dy-clean] video,\nhtml[data-dy-clean] [class*=\"video-player\"],\nhtml[data-dy-clean] [id*=\"player\"] {\n  object-fit: contain;\n}\n";
const ATTR = 'data-dy-clean-hide';
const ROOT_ATTR = 'data-dy-clean';
const STYLE_ID = 'dy-clean-style';

function injectStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const el = document.createElement('style');
  el.id = STYLE_ID;
  el.textContent = STYLE_CLEAN;
  (document.head || document.documentElement).appendChild(el);
  document.documentElement.setAttribute(ROOT_ATTR, '1');
}

function removeStyle() {
  const el = document.getElementById(STYLE_ID);
  if (el) el.remove();
  document.documentElement.removeAttribute(ROOT_ATTR);
}

function apply() {
  injectStyle();
  try { if (typeof scanAll === 'function') scanAll(CONFIG); } catch (_) {}
}

let CONFIG = loadConfig();
apply();

// 扫描逻辑（与 observer.js 一致，构建时内联）
function scanAll(cfg) {
  function mark(el, reason) {
    if (el && el.nodeType === 1 && !el.hasAttribute(ATTR)) el.setAttribute(ATTR, reason || '1');
  }
  // 不按屏幕坐标判断：不同窗口宽度/全屏会让坐标阈值失效。
  // 改用「文案 + 稳定 class/id + 最小合理容器」，避免依赖几何位置。

  // 底部礼物栏
  if (cfg.hideGiftBar) {
    const items = document.querySelectorAll('.gift_item_gift_bar, [class*="gift_item_gift_bar"]');
    if (items.length) {
      let common = items[0];
      for (const it of items) {
        let a = common, b = it;
        while (a.parentElement && a.parentElement.contains(b)) a = a.parentElement;
        while (b.parentElement && !a.contains(b.parentElement)) b = b.parentElement;
        common = a;
      }
      // 向上找包含最多礼物项的最小祖先（礼物栏整条），不靠坐标
      let bar = common;
      for (let p = bar; p && p !== document.body; p = p.parentElement) {
        if (p.querySelectorAll('.gift_item_gift_bar, [class*="gift_item_gift_bar"]').length >= items.length) bar = p;
      }
      mark(bar, 'gift-bar');
      // 兜底：逐个礼物项也打标，祖先找不到时照样隐藏
      items.forEach((e) => mark(e, 'gift-bar'));
    }
    document.querySelectorAll('#giftPanelEntrance').forEach((e) => mark(e, 'gift-bar'));
    document.querySelectorAll('button, div, span').forEach((e) => {
      const t = (e.textContent || '').trim();
      if (t === '充值' || t === '做任务得奖励' || t === '更多') {
        mark(e, 'gift-bar');
      }
    });
  }

  // 右上角人气榜
  if (cfg.hidePopularity) {
    document.querySelectorAll('div, span').forEach((e) => {
      const t = (e.textContent || '').trim();
      if (t.indexOf('人气榜') === -1 && t.indexOf('小时榜') === -1) return;
      // 只标记文本较短的元素（榜单条目本身），不标记包含整页的超大父容器
      if (t.length <= 40) mark(e, 'popularity');
    });
  }

  // 右侧在线观众/贡献榜（顶部 y<260，不碰聊天）
  if (cfg.hideAudienceRank) {
    document.querySelectorAll('div').forEach((e) => {
      const t = (e.textContent || '').trim();
      if (t.indexOf('在线观众') === -1 && t.indexOf('贡献用户') === -1 && t.indexOf('高等级用户') === -1) return;
      // 榜单块文本长度有限（含几个用户名），聊天区整段文本会很长，以此区分
      if (t.length <= 200) mark(e, 'audience-rank');
    });
  }

  // 飘屏礼物/进房特效
  if (cfg.hideGiftEffects) {
    document.querySelectorAll('div, span').forEach((e) => {
      const t = (e.textContent || '').trim();
      // 只屏蔽画面上的飘屏礼物（GiftTrayPlugin 内），不再用“加入了直播间”文案——
      // 聊天区本身也有这种入房提示，按文案会误删弹幕。
      const inTray = e.closest && e.closest('.GiftTrayPlugin, [class*="GiftTrayPlugin"]');
      const isGift = inTray && /送[^\s]{1,12}\s*[x×]\s*\d+/.test(t);
      if (!isGift) return;
      if (t.length <= 60) mark(e, 'gift-effect');
    });
  }
}

// SPA / 动态节点：定时重扫（节流），保证新飘屏礼物/榜单出现后被隐藏
let timer = null;
function schedule() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    if (!document.documentElement.getAttribute(ROOT_ATTR)) return;
    scanAll(CONFIG);
    // 隐藏礼物栏/榜单后，通知播放器重算尺寸，避免留下空白条
    try { window.dispatchEvent(new Event('resize')); } catch (_) {}
  }, 300);
}
const obs = new MutationObserver(schedule);
obs.observe(document.documentElement, { childList: true, subtree: true });
setInterval(() => { if (document.documentElement.getAttribute(ROOT_ATTR)) schedule(); }, 1500);

// 页面切换钩住 SPA 导航
try {
  const origPush = history.pushState;
  history.pushState = function (...args) { const r = origPush.apply(this, args); schedule(); return r; };
  const origReplace = history.replaceState;
  history.replaceState = function (...args) { const r = origReplace.apply(this, args); schedule(); return r; };
  window.addEventListener('popstate', schedule);
} catch (_) {}

// 菜单
try {
  if (typeof GM_registerMenuCommand === 'function') {
    const labels = {
      hideGiftBar: '屏蔽礼物栏/充值',
      hidePopularity: '屏蔽人气榜',
      hideAudienceRank: '屏蔽在线观众榜',
      hideGiftEffects: '屏蔽飘屏礼物/进房特效',
    };
    Object.keys(labels).forEach((k) => {
      GM_registerMenuCommand((CONFIG[k] ? '✓ ' : '✗ ') + labels[k], () => {
        CONFIG[k] = !CONFIG[k];
        saveConfig(CONFIG);
        location.reload();
      });
    });
  }
} catch (_) {}

function saveConfig(cfg) {
  try {
    if (typeof GM_setValue === 'function') GM_setValue('douyin_cleaner_config', JSON.stringify(cfg));
    else localStorage.setItem('douyin_cleaner_config', JSON.stringify(cfg));
  } catch (_) {}
}
function loadConfig() {
  const def = { hideGiftBar: true, hidePopularity: true, hideAudienceRank: true, hideGiftEffects: true };
  try {
    const raw = typeof GM_getValue === 'function'
      ? GM_getValue('douyin_cleaner_config', null)
      : localStorage.getItem('douyin_cleaner_config');
    if (raw) return { ...def, ...JSON.parse(raw) };
  } catch (_) {}
  return def;
}

})();
