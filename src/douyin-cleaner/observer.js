// 抖音直播页面净化：只隐藏干扰元素，保留视频与聊天弹幕。
// 节点标记属性：data-dy-clean-hide="1"；样式由 clean.css 负责。
const ATTR = 'data-dy-clean-hide';

function mark(el, reason) {
  if (el && el.nodeType === 1 && !el.hasAttribute(ATTR)) {
    el.setAttribute(ATTR, reason || '1');
  }
}

function rect(el) {
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
}

// 判断一个元素是否位于屏幕右侧聊天栏区域（x > 视频区右边界）
function inRightPanel(el, vw) {
  const r = rect(el);
  return r.w > 0 && r.x >= vw * 0.72;
}

// 底部礼物栏：礼物项带 plain class "gift_item_gift_bar"，
// 其外层容器是一整条（y 接近底部，宽度大）。隐藏包含多个礼物项的最外层容器。
export function scanGiftBar(cfg, vw, vh) {
  if (!cfg.hideGiftBar) return;
  const items = document.querySelectorAll('.gift_item_gift_bar, [class*="gift_item_gift_bar"]');
  if (!items.length) return;
  // 找到包含所有礼物项的公共祖先（靠近底部、宽度大）
  let common = items[0];
  for (const it of items) {
    let a = common, b = it;
    while (a.parentElement && a.parentElement.contains(b)) a = a.parentElement;
    while (b.parentElement && !a.contains(b.parentElement)) b = b.parentElement;
    common = a;
  }
  // 向上找到紧贴底部的整条容器
  let bar = common;
  for (let p = bar; p && p !== document.body; p = p.parentElement) {
    const r = rect(p);
    if (r.w > vw * 0.4 && r.y > vh * 0.75 && r.h < vh * 0.3) bar = p;
  }
  mark(bar, 'gift-bar');
  // 稳拿：明确 id / 文案的入口
  document.querySelectorAll('#giftPanelEntrance').forEach((e) => mark(e, 'gift-bar'));
  document.querySelectorAll('[id="giftPanelEntrance"]').forEach((e) => mark(e, 'gift-bar'));
  document.querySelectorAll('button, div, span').forEach((e) => {
    const t = (e.textContent || '').trim();
    if (t === '充值' || t === '做任务得奖励' || t === '更多') {
      const r = rect(e);
      if (r.y > vh * 0.8 && r.w < 200 && r.h < 120) mark(e, 'gift-bar');
    }
  });
}

// 右上角人气榜：文案“人气榜100+”容器
export function scanPopularity(cfg, vw) {
  if (!cfg.hidePopularity) return;
  document.querySelectorAll('div, span').forEach((e) => {
    const t = (e.textContent || '').trim();
    if (t.indexOf('人气榜') === -1 && t.indexOf('小时榜') === -1) return;
    const r = rect(e);
    if (!inRightPanel(e, vw)) return;
    if (r.y < 70 && r.w > 0 && r.w < 400 && r.h < 120) mark(e, 'popularity');
  });
}

// 右侧在线观众/贡献排行榜：顶部榜单块（y 很小），不碰下面的聊天
export function scanAudienceRank(cfg, vw) {
  if (!cfg.hideAudienceRank) return;
  document.querySelectorAll('div').forEach((e) => {
    const t = (e.textContent || '').trim();
    if (t.indexOf('在线观众') === -1 &&
        t.indexOf('贡献用户') === -1 &&
        t.indexOf('高等级用户') === -1) return;
    const r = rect(e);
    if (!inRightPanel(e, vw)) return;
    // 只标记顶部榜单区（y < 260），聊天在下面
    if (r.y < 260 && r.h < 300 && r.w > 100) mark(e, 'audience-rank');
  });
}

// 飘屏礼物 / 进房特效：画面上的“送小心心 x1”“XX加入了直播间”
export function scanGiftEffects(cfg, vw, vh) {
  if (!cfg.hideGiftEffects) return;
  document.querySelectorAll('div, span').forEach((e) => {
    const t = (e.textContent || '').trim();
    const isGift = /送[^\s]{1,12}\s*[x×]\s*\d+/.test(t) || /加入了直播间/.test(t);
    if (!isGift) return;
    const r = rect(e);
    if (r.w <= 0 || r.h <= 0) return;
    // 飘屏礼物在视频区左侧/中部；进房提示可能在右侧面板顶部，也一并屏蔽
    if (t.indexOf('加入了直播间') !== -1 && !inRightPanel(e, vw) && r.y > vh * 0.3) return;
    if (r.h < 120 && r.w < 500) mark(e, 'gift-effect');
  });
}

export function scanAll(cfg, root) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const scope = root && root.nodeType === 1 ? root : document;
  // 只对传入 scope 内的节点做扫描（用 querySelectorAll 时限制在 scope）
  const prevQuery = document.querySelectorAll.bind(document);
  // 简单处理：全量扫描，标记是幂等的
  try {
    scanGiftBar(cfg, vw, vh);
    scanPopularity(cfg, vw);
    scanAudienceRank(cfg, vw);
    scanGiftEffects(cfg, vw, vh);
  } catch (err) {
    if (typeof console !== 'undefined') console.warn('[dy-clean] scan error', err);
  }
}

export function clearAll() {
  document.querySelectorAll('[' + ATTR + ']').forEach((e) => e.removeAttribute(ATTR));
}
