// ==UserScript==
// @name         抖音直播净化 (Douyin Live Cleaner)
// @namespace    https://douyin.com/
// @version      1.0.0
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
const STYLE_CLEAN = "/* 抖音直播净化 - 隐藏规则（只隐藏标记节点，不动视频与聊天） */\nhtml[data-dy-clean] [data-dy-clean-hide=\"1\"] {\n  display: none !important;\n}\n\n/* 隐藏礼物栏后，底部视频区可能留下空白条，拉高播放器容器 */\nhtml[data-dy-clean] [data-dy-clean=\"giftbar\"] [id=\"GiftTrayLayout\"] {\n  display: none !important;\n}\n";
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
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  function mark(el, reason) {
    if (el && el.nodeType === 1 && !el.hasAttribute(ATTR)) el.setAttribute(ATTR, reason || '1');
  }
  function rect(el) {
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  }
  function inRight(el) { const r = rect(el); return r.w > 0 && r.x >= vw * 0.72; }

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
      let bar = common;
      for (let p = bar; p && p !== document.body; p = p.parentElement) {
        const r = rect(p);
        if (r.w > vw * 0.4 && r.y > vh * 0.75 && r.h < vh * 0.3) bar = p;
      }
      mark(bar, 'gift-bar');
      // 兜底：逐个礼物项也打标，祖先找不到时照样隐藏
      items.forEach((e) => mark(e, 'gift-bar'));
    }
    document.querySelectorAll('#giftPanelEntrance').forEach((e) => mark(e, 'gift-bar'));
    document.querySelectorAll('button, div, span').forEach((e) => {
      const t = (e.textContent || '').trim();
      if (t === '充值' || t === '做任务得奖励' || t === '更多') {
        const r = rect(e);
        if (r.y > vh * 0.8 && r.w < 200 && r.h < 120) mark(e, 'gift-bar');
      }
    });
  }

  // 右上角人气榜
  if (cfg.hidePopularity) {
    document.querySelectorAll('div, span').forEach((e) => {
      const t = (e.textContent || '').trim();
      if (t.indexOf('人气榜') === -1 && t.indexOf('小时榜') === -1) return;
      const r = rect(e);
      if (inRight(e) && r.y < 70 && r.w > 0 && r.w < 400 && r.h < 120) mark(e, 'popularity');
    });
  }

  // 右侧在线观众/贡献榜（顶部 y<260，不碰聊天）
  if (cfg.hideAudienceRank) {
    document.querySelectorAll('div').forEach((e) => {
      const t = (e.textContent || '').trim();
      if (t.indexOf('在线观众') === -1 && t.indexOf('贡献用户') === -1 && t.indexOf('高等级用户') === -1) return;
      const r = rect(e);
      if (inRight(e) && r.y < 260 && r.h < 300 && r.w > 100) mark(e, 'audience-rank');
    });
  }

  // 飘屏礼物/进房特效
  if (cfg.hideGiftEffects) {
    document.querySelectorAll('div, span').forEach((e) => {
      const t = (e.textContent || '').trim();
      const isGift = /送[^\s]{1,12}\s*[x×]\s*\d+/.test(t) || /加入了直播间/.test(t);
      if (!isGift) return;
      const r = rect(e);
      if (r.w <= 0 || r.h <= 0) return;
      if (r.h < 120 && r.w < 500) mark(e, 'gift-effect');
    });
  }
}

// SPA / 动态节点：定时重扫（节流），保证新飘屏礼物/榜单出现后被隐藏
let timer = null;
function schedule() {
  if (timer) return;
  timer = setTimeout(() => { timer = null; if (document.documentElement.getAttribute(ROOT_ATTR)) scanAll(CONFIG); }, 300);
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
