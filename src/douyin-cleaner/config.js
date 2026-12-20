export const DEFAULT_CONFIG = {
  hideGiftBar: true,        // 底部整排礼物 + 更多/做任务/充值
  hidePopularity: true,     // 右上角人气榜/小时榜
  hideAudienceRank: true,   // 右侧“在线观众 / 贡献用户 / 高等级用户”榜单
  hideGiftEffects: true,    // 画面上飘屏礼物 + “XX加入了直播间”
};

export const MENU_LABELS = {
  hideGiftBar: '屏蔽礼物栏/充值',
  hidePopularity: '屏蔽人气榜',
  hideAudienceRank: '屏蔽在线观众榜',
  hideGiftEffects: '屏蔽飘屏礼物/进房特效',
};

const KEY = 'douyin_cleaner_config';

export function loadConfig() {
  let cfg = { ...DEFAULT_CONFIG };
  try {
    if (typeof GM_getValue === 'function') {
      const raw = GM_getValue(KEY, null);
      if (raw) cfg = { ...cfg, ...JSON.parse(raw) };
    } else {
      const raw = localStorage.getItem(KEY);
      if (raw) cfg = { ...cfg, ...JSON.parse(raw) };
    }
  } catch (_) {}
  return cfg;
}

export function saveConfig(cfg) {
  try {
    if (typeof GM_setValue === 'function') GM_setValue(KEY, JSON.stringify(cfg));
    else localStorage.setItem(KEY, JSON.stringify(cfg));
  } catch (_) {}
}
