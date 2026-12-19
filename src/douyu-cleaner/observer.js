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

export function isHomePage() {
  const normalized = location.pathname.replace(/\/+$/, '') || '/';
  return HOME_PATHS.has(normalized);
}

export function syncPageType(config) {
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

export function startObserver(config) {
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
