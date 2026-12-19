/**
 * 默认配置与 Tampermonkey 存储封装
 * 支持在油猴环境外（如 DevTools 实时调试注入）优雅降级
 */
export const DEFAULT_CONFIG = {
  hideLayoutAds: true,
  expandPlayerLayout: true,
  minimalHome: true,
  hideEffects: true,
  simplifyDanmaku: true,
  simplifyChat: true,
  hideWatermark: true,
};

export const MENU_LABELS = {
  hideLayoutAds: '屏蔽页面广告/活动/礼物充值栏',
  expandPlayerLayout: '扩展直播画面并隐藏底部灰条（控制栏悬停显示）',
  minimalHome: '极简首页（仅保留居中搜索栏）',
  hideEffects: '屏蔽特效/进场动画/广播/互动弹窗',
  simplifyDanmaku: '精简视频弹幕（去贵族框与贴图，保留文字和emoji）',
  simplifyChat: '精简聊天栏（去榜单/牌子/贵族/喇叭，保留聊天与emoji）',
  hideWatermark: '隐藏播放器房间水印',
};

const STORAGE_PREFIX = 'dy_cleaner_v1_';

export function readConfig() {
  const cfg = { ...DEFAULT_CONFIG };
  if (typeof GM_getValue === 'function') {
    for (const key of Object.keys(DEFAULT_CONFIG)) {
      cfg[key] = Boolean(GM_getValue(STORAGE_PREFIX + key, DEFAULT_CONFIG[key]));
    }
  }
  return cfg;
}

export function writeConfigValue(key, value) {
  if (typeof GM_setValue === 'function') {
    GM_setValue(STORAGE_PREFIX + key, Boolean(value));
  }
}
