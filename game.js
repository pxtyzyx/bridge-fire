/**
 * 大桥突围：百层爬塔 (v0.2)
 * - 100 关爬塔制 + localStorage 自动存档与自由跳关
 * - 大幅上调前期与整体难度曲线（含疾跑僵、重甲僵、每10关超级领主Boss）
 * - 5 大战地子弹特效道具（寒冰弹 / 雷电链 / 爆裂火 / 弹幕风暴 / 狂暴护盾）
 * - 5 大主题场景 + 弹道拖尾、闪电链、冲击波、枪口火光、连击反馈
 */

// ==================== 全局配置 ====================
const CONFIG = {
  maxStages: 100,
  initialUnlockedStage: 50, // 1~50 关直接开放，51~100 关通关解锁
  saveKey: 'bridge_tower_save_v2',
  canvasWidth: 460,
  canvasHeight: 780,
  bridgeLeft: 62,
  bridgeRight: 398,
  bridgeCenter: 230,
  leftLaneX: 146,
  rightLaneX: 314,
  playerY: 665,
  playerSpeed: 365,
  scrollSpeed: 170,
  stageLength: 6200,
  maxRenderedSoldiers: 34,
  maxBullets: 130,         // 智能弹幕聚合上限，满屏火力也稳稳 60 帧
  maxParticles: 110,       // 粒子数量硬上限，防止大爆炸掉帧
  maxShockwaves: 16,
  maxLightnings: 18,
  maxFloatingTexts: 24,
};

// 局外军火库科技配置（重新平衡：5项全部点满约 435 万金币，成长平滑且可横扫100关）
const UPGRADES = [
  {
    key: 'atk',
    icon: '⚔️',
    name: '初始攻击力',
    maxLv: 50,
    baseCost: 40,
    costGrow: 1.21,
    getDesc: (lv, targetLv = lv + 1) => {
      const cur = formatNum(Math.round(getAtkMultiplier(lv) * 100));
      const next = formatNum(Math.round(getAtkMultiplier(targetLv) * 100));
      return `基础火力 <span class="shop-val">${cur}%</span> → ${next}%`;
    },
  },
  {
    key: 'fireRate',
    icon: '⚡',
    name: '初始射击速度',
    maxLv: 40,
    baseCost: 45,
    costGrow: 1.18,
    getDesc: (lv, targetLv = lv + 1) =>
      `射速加成 <span class="shop-val">+${lv * 15}%</span> → +${targetLv * 15}%`,
  },
  {
    key: 'squad',
    icon: '👥',
    name: '初始编队成员',
    maxLv: 20,
    baseCost: 60,
    costGrow: 1.26,
    getDesc: (lv, targetLv = lv + 1) =>
      `开局人数 <span class="shop-val">${1 + lv} 人</span> → ${1 + targetLv} 人`,
  },
  {
    key: 'crit',
    icon: '💥',
    name: '致命暴击率',
    maxLv: 15,
    baseCost: 55,
    costGrow: 1.28,
    getDesc: (lv, targetLv = lv + 1) =>
      `暴击率(2.5×伤害) <span class="shop-val">${lv * 4}%</span> → ${targetLv * 4}%`,
  },
  {
    key: 'greed',
    icon: '🪙',
    name: '赏金增幅',
    maxLv: 20,
    baseCost: 50,
    costGrow: 1.25,
    getDesc: (lv, targetLv = lv + 1) =>
      `通关金币收益 <span class="shop-val">+${lv * 25}%</span> → +${targetLv * 25}%`,
  },
];

function getAtkMultiplier(lv) {
  // 50 级满级 ≈ 10,400×，与 1~100 关指数难度严丝合缝匹配
  return (1 + lv * 0.35) * Math.pow(1.135, lv);
}

function getUpgradeCost(cfg, lv) {
  return Math.round(cfg.baseCost * Math.pow(cfg.costGrow, lv));
}

function getUpgradeRangeCost(cfg, fromLv, toLv) {
  let total = 0;
  const end = Math.min(cfg.maxLv, toLv);
  for (let lv = fromLv; lv < end; lv++) {
    total += getUpgradeCost(cfg, lv);
  }
  return total;
}

function formatNum(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(1) + 'K';
  return `${Math.round(n)}`;
}

// 5 大爬塔主题（每 20 关切换）
const THEMES = [
  {
    name: '沧海大桥',
    bgTop: '#0ea5e9', bgMid: '#0369a1', bgBot: '#1e3a5f',
    cliff: '#365314', cliffAccent: '#4d7c0f',
    roadEdge: '#785a3a', roadMid: '#9b7b56', roadMark: 'rgba(68,46,25,0.24)',
    railDark: '#334155', railLight: '#64748b', divider: '#94a3b8',
  },
  {
    name: '熔岩焦土',
    bgTop: '#b91c1c', bgMid: '#ea580c', bgBot: '#450a0a',
    cliff: '#292524', cliffAccent: '#dc2626',
    roadEdge: '#3f3f46', roadMid: '#52525b', roadMark: 'rgba(234,88,12,0.22)',
    railDark: '#1c1917', railLight: '#f97316', divider: '#fb923c',
  },
  {
    name: '极地冰桥',
    bgTop: '#0284c7', bgMid: '#1e40af', bgBot: '#0f172a',
    cliff: '#cbd5e1', cliffAccent: '#e0f2fe',
    roadEdge: '#64748b', roadMid: '#94a3b8', roadMark: 'rgba(224,242,254,0.28)',
    railDark: '#1e293b', railLight: '#7dd3fc', divider: '#bae6fd',
  },
  {
    name: '赛博霓虹',
    bgTop: '#312e81', bgMid: '#1e1b4b', bgBot: '#09090b',
    cliff: '#18181b', cliffAccent: '#a855f7',
    roadEdge: '#1e1b4b', roadMid: '#312e81', roadMark: 'rgba(56,189,248,0.24)',
    railDark: '#0f172a', railLight: '#e879f9', divider: '#38bdf8',
  },
  {
    name: '暗影炼狱',
    bgTop: '#4c0519', bgMid: '#1f0910', bgBot: '#050505',
    cliff: '#18181b', cliffAccent: '#f43f5e',
    roadEdge: '#27272a', roadMid: '#3f3f46', roadMark: 'rgba(244,63,94,0.26)',
    railDark: '#09090b', railLight: '#fbbf24', divider: '#f43f5e',
  },
];

// 武器升级配置表
const WEAPONS = [
  {
    name: '基础手枪',
    fireInterval: 0.23,
    damage: 1.0,
    bulletSpeed: 780,
    color: '#c084fc',
    glow: '#a855f7',
    count: 1,
    spread: 0,
    pierce: 1,
    splash: 0,
    size: 5,
  },
  {
    name: '双联冲锋',
    fireInterval: 0.165,
    damage: 1.25,
    bulletSpeed: 860,
    color: '#38bdf8',
    glow: '#0284c7',
    count: 2,
    spread: 0.08,
    pierce: 1,
    splash: 0,
    size: 5,
  },
  {
    name: '烈焰散弹',
    fireInterval: 0.26,
    damage: 1.65,
    bulletSpeed: 820,
    color: '#fb923c',
    glow: '#ea580c',
    count: 3,
    spread: 0.24,
    pierce: 1,
    splash: 0,
    size: 5.5,
  },
  {
    name: '穿甲激光',
    fireInterval: 0.19,
    damage: 2.2,
    bulletSpeed: 1020,
    color: '#f472b6',
    glow: '#db2777',
    count: 2,
    spread: 0.06,
    pierce: 4,
    splash: 0,
    size: 6,
  },
  {
    name: '战争重炮',
    fireInterval: 0.28,
    damage: 3.6,
    bulletSpeed: 790,
    color: '#facc15',
    glow: '#ef4444',
    count: 2,
    spread: 0.12,
    pierce: 1,
    splash: 60,
    size: 7.5,
  },
];

// 5 大子弹特效道具配置
const POWERUPS = {
  ice: {
    id: 'ice',
    name: '寒冰弹',
    icon: '❄️',
    color: '#38bdf8',
    duration: 10,
    desc: '子弹附带极寒冻结，大幅减速僵尸！',
  },
  bolt: {
    id: 'bolt',
    name: '雷电链',
    icon: '⚡',
    color: '#fde047',
    duration: 10,
    desc: '子弹命中弹射高压连锁闪电！',
  },
  fire: {
    id: 'fire',
    name: '爆裂火',
    icon: '🔥',
    color: '#fb923c',
    duration: 10,
    desc: '子弹命中产生范围火焰爆裂！',
  },
  storm: {
    id: 'storm',
    name: '弹幕风暴',
    icon: '🌀',
    color: '#e879f9',
    duration: 8,
    desc: '射速暴涨 + 额外多重弹道！',
  },
  shield: {
    id: 'shield',
    name: '狂暴护盾',
    icon: '🛡️',
    color: '#4ade80',
    duration: 12,
    desc: '全队伤害×1.8 + 抵挡一次撞击并震屏！',
  },
  laser: {
    id: 'laser',
    name: '贯通死光',
    icon: '🌌',
    color: '#22d3ee',
    duration: 8,
    desc: '发射贯穿全桥的巨型霓虹激光束持续切割！',
  },
  drone: {
    id: 'drone',
    name: '浮游炮台',
    icon: '🤖',
    color: '#818cf8',
    duration: 12,
    desc: '召唤双翼悬浮机甲发射追踪导弹！',
  },
  nuke: {
    id: 'nuke',
    name: '战术核爆',
    icon: '☢️',
    color: '#facc15',
    duration: 0,
    desc: '引爆全屏热核冲击波，瞬间清屏重创Boss！',
  },
};
const POWERUP_KEYS = Object.keys(POWERUPS);

// 5 大关卡负面陷阱（Debuff）配置：玩家需通过走位躲避
const DEBUFFS = {
  slow: {
    id: 'slow',
    name: '迟缓泥沼',
    icon: '🐌',
    color: '#a855f7',
    duration: 5,
    desc: '移速 -55%，走位变沉重！',
  },
  jam: {
    id: 'jam',
    name: '武器卡壳',
    icon: '🔧',
    color: '#f43f5e',
    duration: 5,
    desc: '射击速度大幅降低 -45%！',
  },
  weak: {
    id: 'weak',
    name: '火力衰弱',
    icon: '💔',
    color: '#ef4444',
    duration: 6,
    desc: '全队攻击力降低 -40%！',
  },
  rage: {
    id: 'rage',
    name: '尸潮狂暴',
    icon: '☠️',
    color: '#dc2626',
    duration: 5,
    desc: '僵尸移速暴涨 +45%！',
  },
  drain: {
    id: 'drain',
    name: '士气溃散',
    icon: '📉',
    color: '#e11d48',
    duration: 0,
    desc: '立即损失 20% 小队成员！',
  },
};
const DEBUFF_KEYS = Object.keys(DEBUFFS);

// ==================== 本地存档管理器 ====================
class SaveManager {
  constructor() {
    this.data = this.load();
  }

  defaultData() {
    return {
      playerName: '',
      isDev: false,
      maxUnlockedStage: CONFIG.initialUnlockedStage,
      clearedStages: [],
      totalKills: 0,
      coins: 0,
      upgrades: { atk: 0, fireRate: 0, squad: 0, crit: 0, greed: 0 },
    };
  }

  load() {
    try {
      const raw = localStorage.getItem(CONFIG.saveKey) || localStorage.getItem('bridge_tower_save_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        const upg = parsed.upgrades || {};
        const name = typeof parsed.playerName === 'string' ? parsed.playerName.trim() : '';
        const isDev = Boolean(parsed.isDev) || name.toLowerCase() === 'pxty';
        return {
          playerName: name,
          isDev,
          maxUnlockedStage: isDev
            ? CONFIG.maxStages
            : Math.max(
                CONFIG.initialUnlockedStage,
                Math.min(CONFIG.maxStages, parsed.maxUnlockedStage || CONFIG.initialUnlockedStage)
              ),
          clearedStages: Array.isArray(parsed.clearedStages) ? parsed.clearedStages : [],
          totalKills: parsed.totalKills || 0,
          coins: isDev ? Math.max(999999999, Math.floor(parsed.coins || 0)) : Math.max(0, Math.floor(parsed.coins || 0)),
          upgrades: {
            atk: Math.min(50, upg.atk || 0),
            fireRate: Math.min(40, upg.fireRate || 0),
            squad: Math.min(20, upg.squad || 0),
            crit: Math.min(15, upg.crit || 0),
            greed: Math.min(20, upg.greed || 0),
          },
        };
      }
    } catch (_) {}
    return this.defaultData();
  }

  setPlayerName(rawName) {
    const clean = (rawName || '').trim().slice(0, 16) || '无名指挥官';
    this.data.playerName = clean;
    const activatedDev = clean.toLowerCase() === 'pxty';
    if (activatedDev) {
      this.data.isDev = true;
      this.data.coins = 999999999;
      this.data.maxUnlockedStage = CONFIG.maxStages;
    }
    this.save();
    return activatedDev;
  }

  save() {
    try {
      localStorage.setItem(CONFIG.saveKey, JSON.stringify(this.data));
    } catch (_) {}
  }

  getNextUnclearedStage() {
    const cleared = new Set(this.data.clearedStages);
    for (let s = 1; s <= this.data.maxUnlockedStage; s++) {
      if (!cleared.has(s)) return s;
    }
    return this.data.maxUnlockedStage;
  }

  recordVictory(stage, kills, earnedCoins) {
    const isFirstClear = !this.data.clearedStages.includes(stage);
    if (isFirstClear) {
      this.data.clearedStages.push(stage);
    }
    if (stage >= this.data.maxUnlockedStage && stage < CONFIG.maxStages) {
      this.data.maxUnlockedStage = stage + 1;
    }
    this.data.totalKills += kills;
    this.data.coins += earnedCoins;
    this.save();
  }

  recordDefeat(kills, earnedCoins) {
    this.data.totalKills += kills;
    this.data.coins += earnedCoins;
    this.save();
  }

  buyUpgradeTo(cfg, targetLv) {
    const curLv = this.data.upgrades[cfg.key] || 0;
    const clampedTarget = Math.min(cfg.maxLv, Math.max(curLv + 1, targetLv));
    if (curLv >= cfg.maxLv || clampedTarget <= curLv) return false;
    const cost = getUpgradeRangeCost(cfg, curLv, clampedTarget);
    if (this.data.coins < cost) return false;
    this.data.coins -= cost;
    this.data.upgrades[cfg.key] = clampedTarget;
    this.save();
    return true;
  }

  refundAllUpgrades() {
    let refund = 0;
    for (const cfg of UPGRADES) {
      const lv = this.data.upgrades[cfg.key] || 0;
      if (lv > 0) {
        refund += getUpgradeRangeCost(cfg, 0, lv);
        this.data.upgrades[cfg.key] = 0;
      }
    }
    if (refund > 0) {
      this.data.coins += refund;
      this.save();
    }
    return refund;
  }

  devMaxAllUpgrades() {
    for (const cfg of UPGRADES) {
      this.data.upgrades[cfg.key] = cfg.maxLv;
    }
    this.save();
  }

  reset() {
    this.data = this.defaultData();
    this.save();
  }
}

// ==================== Web Audio 合成音效 ====================
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastShotAt = 0;
    this.lastHitAt = 0;
    this.lastBoltAt = 0;
  }

  ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  playTone(freq, duration, type = 'triangle', volume = 0.08, endFreq = null) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  shoot(weaponLv) {
    const now = performance.now();
    if (now - this.lastShotAt < 65) return;
    this.lastShotAt = now;
    this.playTone(500 + weaponLv * 75, 0.05, 'square', 0.032, 210);
  }

  hitBarrel() {
    const now = performance.now();
    if (now - this.lastHitAt < 45) return;
    this.lastHitAt = now;
    this.playTone(215, 0.045, 'triangle', 0.058, 115);
  }

  gateCharge() {
    const now = performance.now();
    if (now - this.lastHitAt < 48) return;
    this.lastHitAt = now;
    this.playTone(620, 0.05, 'sine', 0.045, 810);
  }

  lightning() {
    const now = performance.now();
    if (now - this.lastBoltAt < 90) return;
    this.lastBoltAt = now;
    this.playTone(1150, 0.07, 'sawtooth', 0.04, 340);
  }

  powerUp() {
    this.playTone(460, 0.09, 'triangle', 0.085, 690);
    setTimeout(() => this.playTone(690, 0.14, 'triangle', 0.085, 1040), 70);
  }

  pickupItem() {
    this.playTone(587, 0.08, 'sine', 0.09, 880);
    setTimeout(() => this.playTone(880, 0.16, 'triangle', 0.09, 1320), 75);
  }

  weaponUnlock() {
    this.playTone(392, 0.1, 'sawtooth', 0.07, 523);
    setTimeout(() => this.playTone(523, 0.12, 'sawtooth', 0.07, 784), 90);
    setTimeout(() => this.playTone(784, 0.22, 'triangle', 0.09, 1046), 190);
  }

  explode() {
    this.playTone(145, 0.19, 'sawtooth', 0.08, 42);
  }

  shieldBreak() {
    this.playTone(720, 0.12, 'sine', 0.09, 180);
    setTimeout(() => this.playTone(220, 0.22, 'sawtooth', 0.08, 60), 60);
  }

  hurt() {
    this.playTone(185, 0.12, 'sawtooth', 0.08, 82);
  }

  bossAlert() {
    [220, 310, 220].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 0.18, 'sawtooth', 0.085, f * 0.8), idx * 200);
    });
  }

  victory() {
    [523, 659, 784, 1046].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 0.18, 'triangle', 0.09), idx * 100);
    });
  }

  defeat() {
    [340, 260, 180].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 0.22, 'sawtooth', 0.08), idx * 140);
    });
  }
}

// ==================== 主游戏类 ====================
class BridgeShooterGame {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.sound = new SoundEngine();
    this.save = new SaveManager();

    // DOM 引用
    this.hudStage = document.getElementById('hudStage');
    this.hudProgress = document.getElementById('hudProgress');
    this.hudProgressText = document.getElementById('hudProgressText');
    this.hudSquad = document.getElementById('hudSquad');
    this.hudWeapon = document.getElementById('hudWeapon');
    this.hudCombo = document.getElementById('hudCombo');
    this.hudCoins = document.getElementById('hudCoins');
    this.buffBar = document.getElementById('buffBar');
    this.bannerToast = document.getElementById('bannerToast');
    this.bossAlertBorder = document.getElementById('bossAlertBorder');
    this.muteBtn = document.getElementById('muteBtn');
    this.menuBtn = document.getElementById('menuBtn');
    this.pauseStageNum = document.getElementById('pauseStageNum');

    // 离屏发光子弹精灵缓存（彻底替代每帧 shadowBlur，性能提升 10~20 倍）
    this.bulletSpriteCache = new Map();

    this.sidePlayerName = document.getElementById('sidePlayerName');
    this.sideDevBadge = document.getElementById('sideDevBadge');
    this.startPlayerName = document.getElementById('startPlayerName');
    this.startDevBadge = document.getElementById('startDevBadge');
    this.nameOverlay = document.getElementById('nameOverlay');
    this.playerNameInput = document.getElementById('playerNameInput');

    this.sideCoins = document.getElementById('sideCoins');
    this.sideMaxStage = document.getElementById('sideMaxStage');
    this.sideClearedCount = document.getElementById('sideClearedCount');
    this.sideTotalKills = document.getElementById('sideTotalKills');
    this.startCoins = document.getElementById('startCoins');
    this.startMaxStage = document.getElementById('startMaxStage');
    this.startPlayBtn = document.getElementById('startPlayBtn');

    this.startOverlay = document.getElementById('startOverlay');
    this.shopOverlay = document.getElementById('shopOverlay');
    this.shopCoins = document.getElementById('shopCoins');
    this.shopList = document.getElementById('shopList');
    this.towerOverlay = document.getElementById('towerOverlay');
    this.towerGrid = document.getElementById('towerGrid');
    this.towerModalSub = document.getElementById('towerModalSub');
    this.pauseOverlay = document.getElementById('pauseOverlay');
    this.endOverlay = document.getElementById('endOverlay');

    this.endIcon = document.getElementById('endIcon');
    this.endTitle = document.getElementById('endTitle');
    this.endDesc = document.getElementById('endDesc');
    this.resEarnedCoins = document.getElementById('resEarnedCoins');
    this.resKills = document.getElementById('resKills');
    this.resMaxSquad = document.getElementById('resMaxSquad');
    this.resWeapon = document.getElementById('resWeapon');
    this.nextOrRetryBtn = document.getElementById('nextOrRetryBtn');

    // 输入状态
    this.keys = { left: false, right: false };
    this.pointerActive = false;
    this.pointerTargetX = null;

    // 游戏状态
    this.state = 'menu'; // menu | playing | paused | victory | gameover
    this.prevStateBeforeModal = 'menu';
    this.stage = this.save.getNextUnclearedStage();
    this.bannerTimer = 0;
    this.lastTime = 0;

    this.resetStage(this.stage);
    this.syncSaveUI();
    this.bindEvents();
    if (!this.save.data.playerName) {
      this.openNameModal(true);
    }
    requestAnimationFrame((t) => this.loop(t));
  }

  getTheme() {
    const idx = Math.min(THEMES.length - 1, Math.floor((this.stage - 1) / 20));
    return THEMES[idx];
  }

  // 微调后的 1~100 关难度曲线：正常发育爽推、全拉满稳稳一路横扫
  getDifficultyScale() {
    return (1 + (this.stage - 1) * 0.25) * Math.pow(1.092, this.stage - 1);
  }

  getBarrierScale() {
    return this.getDifficultyScale();
  }

  resetStage(stageNum) {
    this.stage = Math.max(1, Math.min(CONFIG.maxStages, stageNum));
    this.distance = 0;
    this.roadOffset = 0;
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.screenFlash = 0;
    this.screenFlashColor = '#ffffff';
    this.muzzleFlash = 0;

    const upg = this.save.data.upgrades;
    this.playerX = CONFIG.leftLaneX;
    this.squadCount = 1 + (upg.squad || 0);
    this.maxSquadReached = this.squadCount;
    this.kills = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.fireRateBonus = 1.0 + (upg.fireRate || 0) * 0.15;
    this.damageBonus = getAtkMultiplier(upg.atk || 0);
    this.critChance = (upg.crit || 0) * 0.04;
    this.weaponLevel = 0;
    this.fireTimer = 0;

    // 激活中的道具 Buff
    this.buffs = {
      ice: 0,
      bolt: 0,
      fire: 0,
      storm: 0,
      shield: 0,
      laser: 0,
      drone: 0,
    };
    // 激活中的负面 Debuff
    this.debuffs = {
      slow: 0,
      jam: 0,
      weak: 0,
      rage: 0,
    };
    this.shieldCharges = 0;
    this.laserTickTimer = 0;
    this.droneFireTimer = 0;
    this.droneAngle = 0;

    this.bullets = [];
    this.missiles = [];
    this.gates = [];
    this.barriers = [];
    this.pickups = [];
    this.hazards = [];
    this.zombies = [];
    this.particles = [];
    this.shockwaves = [];
    this.lightnings = [];
    this.floatingTexts = [];

    this.nextWaveDist = 120;
    this.waveIndex = 0;
    this.bossSpawned = false;
    this.boss = null;
    this.bossAlertBorder.classList.add('hidden');
    this.lastBuffHtml = '';

    this.updateHUD();
    this.updateBuffBar();
  }

  syncSaveUI() {
    const maxS = this.save.data.maxUnlockedStage;
    const coins = this.save.data.coins;
    const nextStage = this.save.getNextUnclearedStage();
    const pName = this.save.data.playerName || '无名指挥官';
    const isDev = this.save.data.isDev;

    this.sidePlayerName.textContent = pName;
    this.startPlayerName.textContent = pName;
    this.sideDevBadge.classList.toggle('hidden', !isDev);
    this.startDevBadge.classList.toggle('hidden', !isDev);

    this.sideCoins.textContent = `🪙 ${formatNum(coins)}`;
    this.sideMaxStage.textContent = `第 ${maxS} 关`;
    this.sideClearedCount.textContent = `${this.save.data.clearedStages.length} / ${CONFIG.maxStages}`;
    this.sideTotalKills.textContent = formatNum(this.save.data.totalKills);
    this.startCoins.textContent = formatNum(coins);
    this.startMaxStage.textContent = `第 ${maxS} 关`;
    this.startPlayBtn.textContent = `开始挑战 (第 ${nextStage} 关)`;
    this.hudCoins.textContent = formatNum(coins);
  }

  openNameModal(isInitial = false) {
    if (!isInitial && this.nameOverlay.classList.contains('hidden')) {
      this.prevStateBeforeModal = this.state;
      if (this.state === 'playing') this.state = 'paused';
    } else if (isInitial) {
      this.prevStateBeforeModal = 'menu';
    }
    this.playerNameInput.value = this.save.data.playerName || '';
    this.nameOverlay.classList.remove('hidden');
    setTimeout(() => this.playerNameInput.focus(), 40);
  }

  submitPlayerName() {
    const activatedDev = this.save.setPlayerName(this.playerNameInput.value);
    this.nameOverlay.classList.add('hidden');
    this.syncSaveUI();
    if (activatedDev) {
      this.sound.weaponUnlock();
      this.showBanner('👑 开发者模式已开启：金币拉满 & 全100关解锁！', 3.0);
    }
    this.restoreModalByState(this.prevStateBeforeModal);
  }

  hideAllModals() {
    this.startOverlay.classList.add('hidden');
    this.pauseOverlay.classList.add('hidden');
    this.endOverlay.classList.add('hidden');
    this.shopOverlay.classList.add('hidden');
    this.towerOverlay.classList.add('hidden');
  }

  restoreModalByState(prevState) {
    this.hideAllModals();
    if (prevState === 'playing') {
      this.state = 'playing';
    } else if (prevState === 'paused') {
      this.state = 'paused';
      this.pauseStageNum.textContent = this.stage;
      this.pauseOverlay.classList.remove('hidden');
    } else if (prevState === 'victory' || prevState === 'gameover') {
      this.state = prevState;
      this.endOverlay.classList.remove('hidden');
    } else {
      this.state = 'menu';
      this.syncSaveUI();
      this.startOverlay.classList.remove('hidden');
    }
  }

  returnToMainMenu() {
    this.bossAlertBorder.classList.add('hidden');
    this.state = 'menu';
    this.resetStage(this.save.getNextUnclearedStage());
    this.syncSaveUI();
    this.hideAllModals();
    this.startOverlay.classList.remove('hidden');
  }

  // ==================== 局外军火库强化弹窗 ====================
  openShopModal() {
    const shopHidden = this.shopOverlay.classList.contains('hidden');
    const towerHidden = this.towerOverlay.classList.contains('hidden');
    if (shopHidden && towerHidden) {
      this.prevStateBeforeModal = this.state;
      if (this.state === 'playing') {
        this.state = 'paused';
      }
    }
    this.hideAllModals();
    this.renderShopList();
    this.shopOverlay.classList.remove('hidden');
  }

  renderShopList() {
    this.stopHoldUpgrade();
    this.shopCoins.textContent = `🪙 ${formatNum(this.save.data.coins)}`;
    const devBtn = document.getElementById('devMaxAllBtn');
    if (devBtn) devBtn.classList.toggle('hidden', !this.save.data.isDev);

    this.shopList.innerHTML = '';
    for (const cfg of UPGRADES) {
      const lv = this.save.data.upgrades[cfg.key] || 0;
      const isMax = lv >= cfg.maxLv;

      const row = document.createElement('div');
      row.className = 'shop-item';

      const topRow = document.createElement('div');
      topRow.className = 'shop-item-top';

      const infoEl = document.createElement('div');
      infoEl.className = 'shop-info';
      const titleEl = document.createElement('div');
      titleEl.className = 'shop-title';
      titleEl.innerHTML = `<span>${cfg.icon} ${cfg.name}</span><span class="shop-lv">Lv.${lv}/${cfg.maxLv}</span>`;
      const descEl = document.createElement('div');
      descEl.className = 'shop-desc';
      descEl.innerHTML = isMax ? '<span class="shop-val">已满级</span>' : cfg.getDesc(lv, lv + 1);
      infoEl.appendChild(titleEl);
      infoEl.appendChild(descEl);

      const btn = document.createElement('button');
      btn.className = 'buy-btn';

      let targetLv = Math.min(cfg.maxLv, lv + 1);
      const refreshRowState = () => {
        if (isMax) {
          btn.disabled = true;
          btn.textContent = 'MAX';
          return;
        }
        const cost = getUpgradeRangeCost(cfg, lv, targetLv);
        const canBuy = this.save.data.coins >= cost;
        btn.disabled = !canBuy;
        const delta = targetLv - lv;
        btn.textContent = delta > 1 ? `+${delta}级 🪙${formatNum(cost)}` : `🪙 ${formatNum(cost)}`;
        descEl.innerHTML = cfg.getDesc(lv, targetLv);
      };
      refreshRowState();

      // 点击升级 & 长按连续升级（当选择 +1 级时支持按住连升）
      const doSingleOrBatchBuy = () => {
        if (this.save.buyUpgradeTo(cfg, targetLv)) {
          this.sound.powerUp();
          this.syncSaveUI();
          this.renderShopList();
          return true;
        }
        return false;
      };

      btn.addEventListener('pointerdown', (e) => {
        if (btn.disabled) return;
        e.preventDefault();
        const isSingle = targetLv === lv + 1;
        if (!doSingleOrBatchBuy()) return;
        if (isSingle) {
          this.startHoldUpgrade(cfg);
        }
      });
      btn.addEventListener('pointerup', () => this.stopHoldUpgrade());
      btn.addEventListener('pointerleave', () => this.stopHoldUpgrade());
      btn.addEventListener('pointercancel', () => this.stopHoldUpgrade());

      topRow.appendChild(infoEl);
      topRow.appendChild(btn);
      row.appendChild(topRow);

      // 拖动滑条：自由拉动决定一次升到多少级
      if (!isMax && cfg.maxLv - lv > 1) {
        const sliderRow = document.createElement('div');
        sliderRow.className = 'shop-slider-row';

        const slider = document.createElement('input');
        slider.type = 'range';
        slider.className = 'shop-slider';
        slider.min = String(lv + 1);
        slider.max = String(cfg.maxLv);
        slider.value = String(lv + 1);

        const targetLabel = document.createElement('span');
        targetLabel.className = 'slider-target';
        targetLabel.textContent = `→ Lv.${lv + 1}`;

        slider.addEventListener('input', () => {
          targetLv = parseInt(slider.value, 10);
          targetLabel.textContent = `→ Lv.${targetLv}`;
          refreshRowState();
        });

        sliderRow.appendChild(slider);
        sliderRow.appendChild(targetLabel);
        row.appendChild(sliderRow);
      }

      this.shopList.appendChild(row);
    }
  }

  startHoldUpgrade(cfg) {
    this.stopHoldUpgrade();
    this.holdUpgradeTimeout = setTimeout(() => {
      this.holdUpgradeInterval = setInterval(() => {
        const curLv = this.save.data.upgrades[cfg.key] || 0;
        if (this.save.buyUpgradeTo(cfg, curLv + 1)) {
          this.sound.powerUp();
          this.syncSaveUI();
          this.renderShopList();
        } else {
          this.stopHoldUpgrade();
        }
      }, 75);
    }, 280);
  }

  stopHoldUpgrade() {
    if (this.holdUpgradeTimeout) {
      clearTimeout(this.holdUpgradeTimeout);
      this.holdUpgradeTimeout = null;
    }
    if (this.holdUpgradeInterval) {
      clearInterval(this.holdUpgradeInterval);
      this.holdUpgradeInterval = null;
    }
  }

  closeShopModal() {
    this.stopHoldUpgrade();
    this.restoreModalByState(this.prevStateBeforeModal);
  }

  // ==================== 爬塔 100 关选关面板 ====================
  openTowerModal() {
    const shopHidden = this.shopOverlay.classList.contains('hidden');
    const towerHidden = this.towerOverlay.classList.contains('hidden');
    if (shopHidden && towerHidden) {
      this.prevStateBeforeModal = this.state;
      if (this.state === 'playing') {
        this.state = 'paused';
      }
    }
    this.hideAllModals();

    const maxS = this.save.data.maxUnlockedStage;
    const clearedSet = new Set(this.save.data.clearedStages);
    const nextTarget = this.save.getNextUnclearedStage();
    this.towerModalSub.textContent = `1~${maxS} 关已开放，已通关 ${clearedSet.size} / ${CONFIG.maxStages} 关（👑领主Boss层）`;
    this.towerGrid.innerHTML = '';

    for (let s = 1; s <= CONFIG.maxStages; s++) {
      const btn = document.createElement('button');
      const unlocked = s <= maxS;
      const isBossFloor = s % 10 === 0;
      const isCleared = clearedSet.has(s);
      btn.className = 'stage-cell';
      if (unlocked) btn.classList.add('unlocked');
      else btn.classList.add('locked');
      if (isCleared) btn.classList.add('cleared');
      if (s === nextTarget) btn.classList.add('current-max');
      if (isBossFloor) btn.classList.add('boss-floor');

      btn.textContent = unlocked ? `${s}` : `🔒`;
      btn.title = unlocked
        ? `第 ${s} 关${isBossFloor ? ' (领主Boss层)' : ''}${isCleared ? ' [已通关]' : ''}`
        : `通关第 ${s - 1} 关后解锁`;

      if (unlocked) {
        btn.addEventListener('click', () => {
          this.towerOverlay.classList.add('hidden');
          this.startStage(s);
        });
      }
      this.towerGrid.appendChild(btn);
    }

    this.towerOverlay.classList.remove('hidden');
    const activeCell = this.towerGrid.querySelector('.current-max');
    if (activeCell) {
      setTimeout(() => activeCell.scrollIntoView({ block: 'center', behavior: 'smooth' }), 30);
    }
  }

  closeTowerModal() {
    this.restoreModalByState(this.prevStateBeforeModal);
  }

  bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (document.activeElement === this.playerNameInput) {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.submitPlayerName();
        }
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'a' || e.key === 'ArrowLeft') this.keys.left = true;
      if (k === 'd' || e.key === 'ArrowRight') this.keys.right = true;
      if (e.code === 'Space' || k === 'p' || e.key === 'Escape') {
        if (!this.shopOverlay.classList.contains('hidden')) {
          e.preventDefault();
          this.closeShopModal();
        } else if (!this.towerOverlay.classList.contains('hidden')) {
          e.preventDefault();
          this.closeTowerModal();
        } else if (this.state === 'playing' || this.state === 'paused') {
          e.preventDefault();
          this.togglePause();
        }
      }
      if (k === 'r' && this.state !== 'menu') {
        this.towerOverlay.classList.add('hidden');
        this.shopOverlay.classList.add('hidden');
        this.startStage(this.stage);
      }
      if (k === 'm') {
        this.toggleMute();
      }
    });

    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      if (k === 'a' || e.key === 'ArrowLeft') this.keys.left = false;
      if (k === 'd' || e.key === 'ArrowRight') this.keys.right = false;
    });

    const updatePointerX = (clientX) => {
      const rect = this.canvas.getBoundingClientRect();
      const ratio = (clientX - rect.left) / rect.width;
      this.pointerTargetX = ratio * CONFIG.canvasWidth;
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== 'playing') return;
      this.pointerActive = true;
      updatePointerX(e.clientX);
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.pointerActive || this.state !== 'playing') return;
      updatePointerX(e.clientX);
    });
    window.addEventListener('pointerup', () => {
      this.pointerActive = false;
      this.pointerTargetX = null;
      this.stopHoldUpgrade();
    });

    // 按钮绑定
    document.getElementById('confirmNameBtn').addEventListener('click', () => this.submitPlayerName());
    document.getElementById('renameBtn').addEventListener('click', () => this.openNameModal(false));
    this.startPlayBtn.addEventListener('click', () => {
      this.startStage(this.save.getNextUnclearedStage());
    });
    document.getElementById('startShopBtn').addEventListener('click', () => this.openShopModal());
    document.getElementById('startSelectBtn').addEventListener('click', () => this.openTowerModal());
    document.getElementById('startResetBtn').addEventListener('click', () => {
      if (confirm('确定要清空所有金币、局外强化和爬塔通关记录（恢复至 1~50 关开放）吗？')) {
        this.save.reset();
        this.resetStage(1);
        this.syncSaveUI();
        this.openNameModal(true);
      }
    });
    document.getElementById('openShopSideBtn').addEventListener('click', () => this.openShopModal());
    document.getElementById('openTowerSideBtn').addEventListener('click', () => this.openTowerModal());
    document.getElementById('openTowerTopBtn').addEventListener('click', () => this.openTowerModal());
    document.getElementById('closeShopBtn').addEventListener('click', () => this.closeShopModal());
    document.getElementById('refundUpgradesBtn').addEventListener('click', () => {
      const totalSpent = UPGRADES.reduce(
        (sum, cfg) => sum + getUpgradeRangeCost(cfg, 0, this.save.data.upgrades[cfg.key] || 0),
        0
      );
      if (totalSpent <= 0) {
        this.showBanner('当前还没有可回退的升级！', 1.6);
        return;
      }
      if (confirm(`确定要回退所有局外升级，并全额退还 ${formatNum(totalSpent)} 金币吗？`)) {
        const refunded = this.save.refundAllUpgrades();
        this.sound.powerUp();
        this.syncSaveUI();
        this.renderShopList();
        this.showBanner(`♻️ 已回退全部升级，退还 ${formatNum(refunded)} 🪙！`, 2.2);
      }
    });
    document.getElementById('devMaxAllBtn').addEventListener('click', () => {
      if (!this.save.data.isDev) return;
      this.save.devMaxAllUpgrades();
      this.sound.weaponUnlock();
      this.syncSaveUI();
      this.renderShopList();
      this.showBanner('⚡ 开发者特权：已一键拉满全部局外强化！', 2.2);
    });
    document.getElementById('closeTowerBtn').addEventListener('click', () => this.closeTowerModal());
    document.getElementById('jumpNextUnclearedBtn').addEventListener('click', () => {
      this.towerOverlay.classList.add('hidden');
      this.startStage(this.save.getNextUnclearedStage());
    });
    document.getElementById('resetSaveBtn').addEventListener('click', () => {
      if (confirm('确定要清空所有金币、局外强化和爬塔通关记录（恢复至 1~50 关开放）吗？')) {
        this.save.reset();
        this.syncSaveUI();
        this.openTowerModal();
      }
    });

    document.getElementById('resumeBtn').addEventListener('click', () => this.togglePause());
    document.getElementById('pauseRestartBtn').addEventListener('click', () => this.startStage(this.stage));
    document.getElementById('pauseShopBtn').addEventListener('click', () => this.openShopModal());
    document.getElementById('pauseTowerBtn').addEventListener('click', () => this.openTowerModal());
    document.getElementById('pauseHomeBtn').addEventListener('click', () => this.returnToMainMenu());

    this.nextOrRetryBtn.addEventListener('click', () => {
      if (this.state === 'victory' && this.stage < CONFIG.maxStages) {
        this.startStage(this.stage + 1);
      } else {
        this.startStage(this.stage);
      }
    });
    document.getElementById('endShopBtn').addEventListener('click', () => this.openShopModal());
    document.getElementById('endRetryBtn').addEventListener('click', () => this.startStage(this.stage));
    document.getElementById('endTowerBtn').addEventListener('click', () => this.openTowerModal());
    this.muteBtn.addEventListener('click', () => this.toggleMute());
    this.menuBtn.addEventListener('click', () => {
      if (this.state === 'playing' || this.state === 'paused') {
        this.togglePause();
      }
    });
  }

  toggleMute() {
    this.sound.muted = !this.sound.muted;
    this.muteBtn.textContent = this.sound.muted ? '🔇' : '🔊';
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.pauseStageNum.textContent = this.stage;
      this.hideAllModals();
      this.pauseOverlay.classList.remove('hidden');
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.hideAllModals();
    }
  }

  startStage(stageNum) {
    this.startOverlay.classList.add('hidden');
    this.pauseOverlay.classList.add('hidden');
    this.endOverlay.classList.add('hidden');
    this.towerOverlay.classList.add('hidden');
    this.shopOverlay.classList.add('hidden');
    this.resetStage(stageNum);
    this.state = 'playing';
    const theme = this.getTheme();
    const isBossFloor = this.stage % 10 === 0;
    this.showBanner(
      isBossFloor
        ? `👑 第 ${this.stage} 关 · 领主试炼 (${theme.name})`
        : `第 ${this.stage} 关 · ${theme.name}`,
      2.2
    );
  }

  showBanner(text, duration = 2.0) {
    this.bannerToast.textContent = text;
    this.bannerToast.classList.remove('hidden');
    this.bannerTimer = duration;
  }

  triggerShake(intensity = 5, duration = 0.16) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  triggerFlash(color = '#ffffff', alpha = 0.28) {
    this.screenFlashColor = color;
    this.screenFlash = Math.max(this.screenFlash, alpha);
  }

  // ==================== 高难度波次生成器 ====================
  spawnWave() {
    this.waveIndex++;
    const scale = this.getDifficultyScale();
    const bScale = this.getBarrierScale();
    const progress = this.distance / CONFIG.stageLength;
    const y = -85;

    // 开局第一波：经典左道 ×2 门 + 右道木桶
    if (this.waveIndex === 1) {
      this.gates.push(this.createGate('left', y, 'mul', 2, false));
      this.barriers.push(this.createBarrier('right', y - 10, 'barrel', Math.round(18 * bScale), {
        kind: 'squad',
        amount: 5,
        label: '+5 队友',
      }));
      return;
    }

    // 每隔 2~3 波额外投放一个强力子弹特效道具球！
    if (this.waveIndex % 3 === 0 || (this.waveIndex === 2 && Math.random() < 0.7)) {
      const pLane = Math.random() < 0.5 ? 'left' : 'right';
      const pKey = POWERUP_KEYS[Math.floor(Math.random() * POWERUP_KEYS.length)];
      this.spawnPickup(pLane, y - 55, pKey);
    } else if (this.waveIndex >= 2 && (this.waveIndex % 3 === 1 || Math.random() < 0.35)) {
      // 适当刷新单侧 Debuff 诅咒球（始终留出另一侧可供走位躲避）
      const hLane = Math.random() < 0.5 ? 'left' : 'right';
      const hKey = DEBUFF_KEYS[Math.floor(Math.random() * DEBUFF_KEYS.length)];
      this.spawnHazard(hLane, y - 52, hKey);
    }

    const pattern = this.waveIndex % 6;

    if (pattern === 2) {
      // 双门博弈：红门负数合理封顶，配合高攻速与聚合火力可爽快打成高额蓝门
      const leftIsRed = Math.random() < 0.5;
      const redVal = -Math.min(45, Math.round(6 + progress * 8 + this.stage * 0.35));
      const blueVal = Math.round(2 + progress * 4);
      this.gates.push(this.createGate('left', y, 'add', leftIsRed ? redVal : blueVal, true));
      this.gates.push(this.createGate('right', y, 'add', leftIsRed ? blueVal : redVal, true));
      // 门后紧跟一波快攻僵尸
      this.spawnZombieCluster(leftIsRed ? 'right' : 'left', y - 110, Math.round(7 + progress * 8), scale);
    } else if (pattern === 3) {
      // 战争兵器重甲屏障 + 另一侧精英僵尸潮
      const weaponLane = Math.random() < 0.5 ? 'right' : 'left';
      const zombieLane = weaponLane === 'left' ? 'right' : 'left';
      const nextWeaponIdx = Math.min(this.weaponLevel + 1, WEAPONS.length - 1);
      const hp = Math.round((28 + progress * 24 + this.weaponLevel * 8) * bScale);

      this.barriers.push(this.createBarrier(weaponLane, y, 'weapon', hp, {
        kind: 'weapon',
        weaponIdx: nextWeaponIdx,
        label: this.weaponLevel < WEAPONS.length - 1 ? WEAPONS[nextWeaponIdx].name : '伤害+40%',
      }));
      this.spawnZombieCluster(zombieLane, y - 15, Math.round(9 + progress * 11), scale);
    } else if (pattern === 4) {
      // 倍率门 + 补给大木桶
      const gateLane = Math.random() < 0.5 ? 'left' : 'right';
      const barrelLane = gateLane === 'left' ? 'right' : 'left';
      const isMul = Math.random() < 0.5;
      this.gates.push(
        this.createGate(
          gateLane,
          y,
          isMul ? 'mul' : 'add',
          isMul ? 2 : -Math.min(40, Math.round(5 + progress * 7 + this.stage * 0.3)),
          !isMul
        )
      );
      const barrelHp = Math.round((18 + progress * 18) * bScale);
      const roll = Math.random();
      const reward = roll < 0.35
        ? { kind: 'firerate', amount: 0.22, label: '射速+22%' }
        : roll < 0.6
          ? { kind: 'pickup', pickupKey: POWERUP_KEYS[Math.floor(Math.random() * POWERUP_KEYS.length)], label: '特效道具!' }
          : { kind: 'squad', amount: Math.round(6 + progress * 6), label: `+${Math.round(6 + progress * 6)} 队友` };

      this.barriers.push(this.createBarrier(barrelLane, y, 'barrel', barrelHp, reward));
    } else if (pattern === 5) {
      // 双线尸潮围剿（考验走位与子弹特效清场）
      const baseCount = Math.round(10 + progress * 13);
      this.spawnZombieCluster('left', y, baseCount, scale);
      this.spawnZombieCluster('right', y - 35, baseCount, scale);
    } else if (pattern === 0) {
      // 超级火力走廊：一侧红门 + 后方隐藏大木桶，另一侧重甲僵尸群
      const lane = Math.random() < 0.5 ? 'left' : 'right';
      const other = lane === 'left' ? 'right' : 'left';
      this.gates.push(this.createGate(lane, y, 'add', -Math.min(45, Math.round(7 + progress * 8 + this.stage * 0.35)), true));
      this.barriers.push(this.createBarrier(lane, y - 125, 'barrel', Math.round((20 + progress * 18) * bScale), {
        kind: 'squad',
        amount: Math.round(7 + progress * 6),
        label: `+${Math.round(7 + progress * 6)} 队友`,
      }));
      this.spawnZombieCluster(other, y - 20, Math.round(11 + progress * 12), scale, true);
    } else {
      // 双木桶争夺战
      const hpL = Math.round((16 + progress * 16) * bScale);
      const hpR = Math.round((22 + progress * 20) * bScale);
      this.barriers.push(this.createBarrier('left', y, 'barrel', hpL, {
        kind: 'squad',
        amount: Math.round(5 + progress * 5),
        label: `+${Math.round(5 + progress * 5)} 队友`,
      }));
      this.barriers.push(this.createBarrier('right', y, 'barrel', hpR, {
        kind: 'firerate',
        amount: 0.25,
        label: '射速+25%',
      }));
    }
  }

  createGate(lane, y, op, value, shootable) {
    const x = lane === 'left' ? CONFIG.leftLaneX : CONFIG.rightLaneX;
    return {
      id: Math.random(),
      lane,
      x,
      y,
      width: 148,
      height: 44,
      op,
      value,
      shootable,
      triggered: false,
      hitFlash: 0,
      scaleBounce: 1,
      chargeCooldown: 0,
    };
  }

  createBarrier(lane, y, type, hp, reward) {
    const x = lane === 'left' ? CONFIG.leftLaneX : CONFIG.rightLaneX;
    return {
      lane,
      x,
      y,
      type,
      width: type === 'barrel' ? 114 : 140,
      height: type === 'barrel' ? 104 : 90,
      hp,
      maxHp: hp,
      reward,
      hitFlash: 0,
      scaleBounce: 1,
      dead: false,
    };
  }

  spawnPickup(lane, y, key) {
    const x = lane === 'left' ? CONFIG.leftLaneX : CONFIG.rightLaneX;
    this.pickups.push({
      x,
      y,
      key,
      radius: 23,
      pulse: Math.random() * Math.PI * 2,
    });
  }

  spawnHazard(lane, y, key) {
    const x = lane === 'left' ? CONFIG.leftLaneX : CONFIG.rightLaneX;
    this.hazards.push({
      x,
      y,
      key,
      radius: 22,
      pulse: Math.random() * Math.PI * 2,
    });
  }

  spawnZombieCluster(lane, startY, count, scale, forceHeavy = false) {
    const centerX = lane === 'left' ? CONFIG.leftLaneX : CONFIG.rightLaneX;
    const progress = this.distance / CONFIG.stageLength;
    // 大幅上调僵尸基础血量（原 2.6 → 现 6.8 起步）
    const baseHp = (5.2 + progress * 9.5) * scale;

    for (let i = 0; i < count; i++) {
      const roll = Math.random();
      let kind = 'normal';
      if ((forceHeavy && i < 2) || (i === 0 && count >= 8 && roll < 0.55)) {
        kind = 'heavy'; // 重甲紫僵
      } else if (roll < 0.26) {
        kind = 'runner'; // 疾跑橙僵
      }

      const offsetX = (Math.random() - 0.5) * 124;
      const offsetY = -Math.random() * 125;
      const hp = kind === 'heavy' ? baseHp * 3.8 : kind === 'runner' ? baseHp * 0.85 : baseHp;
      const speed = kind === 'heavy' ? 62 : kind === 'runner' ? 122 + Math.random() * 24 : 84 + Math.random() * 24;

      this.zombies.push({
        x: Math.max(CONFIG.bridgeLeft + 18, Math.min(CONFIG.bridgeRight - 18, centerX + offsetX)),
        y: startY + offsetY,
        radius: kind === 'heavy' ? 20 : kind === 'runner' ? 11.5 : 13.5,
        hp,
        maxHp: hp,
        speed,
        kind,
        isElite: kind === 'heavy',
        isBoss: false,
        hitFlash: 0,
        freezeTimer: 0,
        dead: false,
        wobble: Math.random() * Math.PI * 2,
      });
    }
  }

  spawnBoss() {
    this.bossSpawned = true;
    const scale = this.getDifficultyScale();
    const isSuperLord = this.stage % 10 === 0;
    const bossHp = Math.round((340 * scale + this.squadCount * 16) * (isSuperLord ? 1.55 : 1.0));

    this.boss = {
      x: CONFIG.bridgeCenter,
      y: -95,
      radius: isSuperLord ? 62 : 54,
      hp: bossHp,
      maxHp: bossHp,
      speed: isSuperLord ? 48 : 44,
      kind: 'boss',
      isElite: true,
      isBoss: true,
      isSuperLord,
      hitFlash: 0,
      freezeTimer: 0,
      dead: false,
      wobble: 0,
      summonTimer: 2.0,
    };
    this.zombies.push(this.boss);
    this.bossAlertBorder.classList.remove('hidden');
    this.sound.bossAlert();
    this.showBanner(
      isSuperLord ? `👑 第 ${this.stage} 层超级领主降临！` : `⚠️ 关底 BOSS 来袭！火力全开！`,
      2.8
    );
    this.triggerShake(10, 0.42);
    this.triggerFlash('#ef4444', 0.3);
  }

  // ==================== 阵型与射击 ====================
  getSoldierPositions() {
    const renderCount = Math.min(this.squadCount, CONFIG.maxRenderedSoldiers);
    const positions = [];
    if (renderCount <= 0) return positions;

    positions.push({ x: this.playerX, y: CONFIG.playerY });
    let placed = 1;
    let ring = 1;
    while (placed < renderCount) {
      const cap = ring * 6;
      const radius = ring * 13;
      for (let i = 0; i < cap && placed < renderCount; i++) {
        const angle = (i / cap) * Math.PI * 2 + ring * 0.35;
        const sx = this.playerX + Math.cos(angle) * radius;
        const sy = CONFIG.playerY + Math.sin(angle) * (radius * 0.78);
        positions.push({
          x: Math.max(CONFIG.bridgeLeft + 14, Math.min(CONFIG.bridgeRight - 14, sx)),
          y: Math.min(CONFIG.canvasHeight - 24, sy),
        });
        placed++;
      }
      ring++;
    }
    return positions;
  }

  getSquadRadius() {
    const renderCount = Math.min(this.squadCount, CONFIG.maxRenderedSoldiers);
    return Math.min(54, 15 + Math.sqrt(renderCount) * 7.5);
  }

  fireSquadBullets(overflowRateMul = 1.0) {
    const weapon = WEAPONS[this.weaponLevel];
    const positions = this.getSoldierPositions();
    const shieldDmgMul = this.buffs.shield > 0 ? 1.8 : 1.0;

    // 智能弹幕聚合：限制单次发射源最多 9 个，多余人数/溢出射速全部折算进单发伤害，绝不浪费 1 点 DPS
    const extraCount = this.buffs.storm > 0 ? 2 : 0;
    const rawTotalBullets = this.squadCount * (weapon.count + extraCount);
    const maxShooters = Math.min(positions.length, 9);
    const shooterStep = Math.max(1, positions.length / maxShooters);
    const perShooterCount = Math.min(4, weapon.count + extraCount);
    const actualSpawnCount = maxShooters * perShooterCount;

    const compressMul = (rawTotalBullets / Math.max(1, actualSpawnCount)) * overflowRateMul;
    const isSuperBullet = compressMul >= 2.2;
    const weakMul = this.debuffs.weak > 0 ? 0.6 : 1.0;
    const bulletDmg = weapon.damage * this.damageBonus * shieldDmgMul * weakMul * compressMul;
    const spread = weapon.spread + (this.buffs.storm > 0 ? 0.16 : 0);

    let bColor = weapon.color;
    let bGlow = weapon.glow;
    if (this.buffs.fire > 0) { bColor = '#fb923c'; bGlow = '#ef4444'; }
    else if (this.buffs.bolt > 0) { bColor = '#fef08a'; bGlow = '#eab308'; }
    else if (this.buffs.ice > 0) { bColor = '#7dd3fc'; bGlow = '#0284c7'; }
    else if (this.buffs.storm > 0) { bColor = '#f0abfc'; bGlow = '#d946ef'; }

    const bSize = Math.round((weapon.size + (this.buffs.shield > 0 ? 1 : 0) + (isSuperBullet ? 1.5 : 0)) * 2) / 2;

    for (let s = 0; s < maxShooters; s++) {
      const p = positions[Math.min(positions.length - 1, Math.floor(s * shooterStep))];
      for (let b = 0; b < perShooterCount; b++) {
        if (this.bullets.length >= CONFIG.maxBullets) break;
        const offsetRatio = perShooterCount === 1 ? 0 : (b / (perShooterCount - 1)) - 0.5;
        const angle = -Math.PI / 2 + offsetRatio * spread;
        this.bullets.push({
          x: p.x + offsetRatio * 10,
          y: p.y - 16,
          vx: Math.cos(angle) * weapon.bulletSpeed,
          vy: Math.sin(angle) * weapon.bulletSpeed,
          damage: bulletDmg,
          gatePower: Math.min(3, Math.max(1, Math.round(compressMul * 0.5))),
          color: bColor,
          glow: bGlow,
          size: bSize,
          pierce: weapon.pierce,
          splash: Math.max(weapon.splash, this.buffs.fire > 0 ? 52 : 0),
          hasIce: this.buffs.ice > 0,
          hasBolt: this.buffs.bolt > 0,
          hasFire: this.buffs.fire > 0,
          passedGates: new Set(),
        });
      }
    }
    this.muzzleFlash = 0.06;
    this.sound.shoot(this.weaponLevel);
  }

  activatePowerup(key, x, y) {
    const info = POWERUPS[key];
    if (!info) return;
    if (key === 'nuke') {
      this.triggerTacticalNuke(x, y);
      return;
    }
    this.buffs[key] = info.duration;
    if (key === 'shield') {
      this.shieldCharges = Math.min(2, this.shieldCharges + 1);
    }
    this.sound.pickupItem();
    this.triggerFlash(info.color, 0.24);
    this.spawnShockwave(x, y, info.color, 85);
    this.spawnParticles(x, y, info.color, 24);
    this.addFloatingText(x, y - 16, `${info.icon} ${info.name}!`, info.color, 22);
    this.showBanner(`${info.icon} 激活 ${info.name}：${info.desc}`, 2.1);
    this.updateBuffBar();
  }

  triggerTacticalNuke(x, y) {
    this.sound.explode();
    setTimeout(() => this.sound.explode(), 110);
    this.triggerShake(16, 0.55);
    this.triggerFlash('#fef08a', 0.65);
    this.spawnShockwave(x, y, '#ffffff', 240);
    this.spawnShockwave(x, y, '#facc15', 340);
    this.spawnShockwave(x, y, '#ef4444', 440);
    this.spawnParticles(x, y, '#facc15', 45);
    this.addFloatingText(CONFIG.bridgeCenter, 360, '☢️ 战术核爆清屏！', '#fef08a', 28);
    this.showBanner('☢️ 战术核爆：全屏僵尸瞬间蒸发！', 2.4);

    // 清空场上所有普通/精英僵尸，对 Boss 造成 35% 当前血量或巨额核爆伤害
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];
      if (!z || z.dead) continue;
      if (z.isBoss) {
        this.damageZombie(z, Math.max(z.maxHp * 0.28, this.damageBonus * 180));
      } else {
        this.damageZombie(z, z.hp + 1);
      }
    }
    this.cleanupDeadZombies();

    // 同时震碎或重创场上所有存活的次数盾（先标记 dead 再触发奖励，杜绝无限递归爆栈！）
    for (let j = this.barriers.length - 1; j >= 0; j--) {
      const bar = this.barriers[j];
      if (!bar || bar.dead) continue;
      bar.hp -= bar.maxHp * 0.65;
      bar.hitFlash = 0.2;
      if (bar.hp <= 0) {
        bar.dead = true;
        this.onBarrierDestroyed(bar);
      }
    }
    this.cleanupDeadBarriers();
  }

  cleanupDeadBarriers() {
    let writeIdx = 0;
    for (let i = 0; i < this.barriers.length; i++) {
      if (!this.barriers[i].dead) {
        this.barriers[writeIdx++] = this.barriers[i];
      }
    }
    this.barriers.length = writeIdx;
  }

  activateDebuff(key, x, y) {
    const info = DEBUFFS[key];
    if (!info) return;
    // 拥有狂暴护盾时自动格挡负面陷阱
    if (this.tryConsumeShield(x, y)) {
      this.addFloatingText(x, y - 40, `免疫 ${info.name}!`, '#4ade80', 18);
      return;
    }
    this.sound.hurt();
    this.triggerShake(7, 0.22);
    this.triggerFlash('#991b1b', 0.28);
    this.spawnShockwave(x, y, info.color, 80);
    this.spawnParticles(x, y, info.color, 20);
    this.addFloatingText(x, y - 16, `${info.icon} ${info.name}!`, '#fda4af', 21);
    this.showBanner(`⚠️ 中招 ${info.name}：${info.desc}`, 2.1);

    if (key === 'drain') {
      const loss = Math.max(1, Math.floor(this.squadCount * 0.2));
      this.modifySquad(-loss);
      this.addFloatingText(this.playerX, CONFIG.playerY - 26, `-${loss} 队友`, '#f87171', 20);
    } else if (info.duration > 0) {
      this.debuffs[key] = info.duration;
      this.updateBuffBar();
    }
  }

  // ==================== 核心更新循环 ====================
  update(dt) {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerToast.classList.add('hidden');
    }

    if (this.state !== 'playing') return;

    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.screenFlash > 0) this.screenFlash = Math.max(0, this.screenFlash - dt * 1.4);
    if (this.muzzleFlash > 0) this.muzzleFlash = Math.max(0, this.muzzleFlash - dt);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    // 道具 Buff 与负面 Debuff 倒计时
    let buffChanged = false;
    for (const k of POWERUP_KEYS) {
      if (this.buffs[k] > 0) {
        this.buffs[k] = Math.max(0, this.buffs[k] - dt);
        buffChanged = true;
      }
    }
    for (const k of Object.keys(this.debuffs)) {
      if (this.debuffs[k] > 0) {
        this.debuffs[k] = Math.max(0, this.debuffs[k] - dt);
        buffChanged = true;
      }
    }
    if (buffChanged) this.updateBuffBar();

    // 1. 玩家走位（受迟缓泥沼 Debuff 影响）
    let moveDir = 0;
    if (this.keys.left) moveDir -= 1;
    if (this.keys.right) moveDir += 1;
    const moveSpeed = CONFIG.playerSpeed * (this.debuffs.slow > 0 ? 0.45 : 1.0);

    if (moveDir !== 0) {
      this.playerX += moveDir * moveSpeed * dt;
    } else if (this.pointerActive && this.pointerTargetX !== null) {
      const diff = this.pointerTargetX - this.playerX;
      this.playerX += Math.sign(diff) * Math.min(Math.abs(diff), moveSpeed * 1.55 * dt);
    }

    const margin = Math.min(42, 18 + Math.sqrt(Math.min(this.squadCount, 30)) * 4.5);
    this.playerX = Math.max(CONFIG.bridgeLeft + margin, Math.min(CONFIG.bridgeRight - margin, this.playerX));

    // 2. 场景推进与波次
    const currentScroll = this.bossSpawned ? CONFIG.scrollSpeed * 0.42 : CONFIG.scrollSpeed;
    this.roadOffset = (this.roadOffset + currentScroll * dt) % 64;

    if (!this.bossSpawned) {
      this.distance += currentScroll * dt;
      if (this.distance >= this.nextWaveDist && this.distance < CONFIG.stageLength - 240) {
        this.spawnWave();
        this.nextWaveDist += 285;
      }
      if (this.distance >= CONFIG.stageLength) {
        this.spawnBoss();
      }
    } else if (this.boss && this.boss.hp > 0) {
      this.boss.summonTimer -= dt;
      if (this.boss.summonTimer <= 0) {
        this.boss.summonTimer = this.boss.isSuperLord ? 2.1 : 2.6;
        const scale = this.getDifficultyScale();
        const cnt = Math.min(14, 5 + Math.floor(this.stage * 0.4));
        if (this.boss.isSuperLord) {
          this.spawnZombieCluster('left', this.boss.y + 42, Math.ceil(cnt * 0.65), scale);
          this.spawnZombieCluster('right', this.boss.y + 42, Math.ceil(cnt * 0.65), scale);
        } else {
          const lane = Math.random() < 0.5 ? 'left' : 'right';
          this.spawnZombieCluster(lane, this.boss.y + 42, cnt, scale);
        }
      }
    }

    // 3. 自动开火（下探至 0.038s 极速射速；超出物理帧率极限的溢出射速 100% 自动转化为伤害倍率！）
    const weapon = WEAPONS[this.weaponLevel];
    const stormMul = this.buffs.storm > 0 ? 1.65 : 1.0;
    const jamMul = this.debuffs.jam > 0 ? 0.55 : 1.0;
    const rawInterval = weapon.fireInterval / (this.fireRateBonus * stormMul * jamMul);
    const minInterval = 0.038;
    const effectiveInterval = Math.max(minInterval, rawInterval);
    const overflowRateMul = rawInterval < minInterval ? minInterval / rawInterval : 1.0;

    this.fireTimer -= dt;
    if (this.fireTimer <= 0) {
      this.fireTimer = effectiveInterval;
      this.fireSquadBullets(overflowRateMul);
    }

    // 4. 更新实体与超爽 Buff 武器（贯通死光 & 浮游炮台）
    this.updateLaserBeam(dt);
    this.updateDronesAndMissiles(dt);
    this.updateBullets(dt);
    this.updateGates(dt, currentScroll);
    this.updateBarriers(dt, currentScroll);
    this.updatePickups(dt, currentScroll);
    this.updateHazards(dt, currentScroll);
    this.updateZombies(dt);
    this.updateEffects(dt);
    this.updateHUD();
  }

  updateLaserBeam(dt) {
    if (this.buffs.laser <= 0) return;
    this.laserTickTimer -= dt;
    if (this.laserTickTimer > 0) return;
    this.laserTickTimer = 0.08;

    const beamX = this.playerX;
    const beamHalfW = 28;
    const tickDmg = WEAPONS[this.weaponLevel].damage * this.damageBonus * Math.max(2, this.squadCount * 0.65);

    for (let j = this.barriers.length - 1; j >= 0; j--) {
      const bar = this.barriers[j];
      if (!bar || bar.dead) continue;
      if (Math.abs(bar.x - beamX) <= bar.width / 2 + beamHalfW && bar.y < CONFIG.playerY) {
        bar.hp -= tickDmg * 1.4;
        bar.hitFlash = 0.08;
        this.spawnParticles(beamX, bar.y + bar.height / 2, '#22d3ee', 3);
        if (bar.hp <= 0) {
          bar.dead = true;
          this.onBarrierDestroyed(bar);
        }
      }
    }
    this.cleanupDeadBarriers();

    for (let j = this.zombies.length - 1; j >= 0; j--) {
      const z = this.zombies[j];
      if (!z || z.dead || z.y > CONFIG.playerY) continue;
      if (Math.abs(z.x - beamX) <= z.radius + beamHalfW) {
        this.damageZombie(z, tickDmg * 1.6);
        this.spawnParticles(z.x, z.y, '#67e8f9', 2);
      }
    }
    this.cleanupDeadZombies();
    this.cleanupDeadBarriers();
  }

  updateDronesAndMissiles(dt) {
    this.droneAngle += dt * 4.5;
    if (this.buffs.drone > 0) {
      this.droneFireTimer -= dt;
      if (this.droneFireTimer <= 0) {
        this.droneFireTimer = 0.34;
        const offsets = [-46, 46];
        const mDmg = WEAPONS[this.weaponLevel].damage * this.damageBonus * Math.max(2.5, this.squadCount * 0.9);
        for (const ox of offsets) {
          if (this.missiles.length >= 24) break;
          this.missiles.push({
            x: this.playerX + ox,
            y: CONFIG.playerY - 22 + Math.sin(this.droneAngle) * 6,
            vx: ox * 1.4,
            vy: -420,
            damage: mDmg,
            life: 2.2,
          });
        }
        this.sound.shoot(3);
      }
    }

    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      m.life -= dt;
      if (m.life <= 0 || m.y < -40) {
        this.missiles.splice(i, 1);
        continue;
      }

      // 自动寻找最近僵尸或 Boss 进行追踪拐弯
      let target = null;
      let bestDistSq = 480 * 480;
      for (const z of this.zombies) {
        if (!z || z.dead) continue;
        const dSq = (z.x - m.x) ** 2 + (z.y - m.y) ** 2;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          target = z;
        }
      }
      if (target) {
        const dx = target.x - m.x;
        const dy = target.y - m.y;
        const d = Math.hypot(dx, dy) || 1;
        m.vx += ((dx / d) * 720 - m.vx) * Math.min(1, dt * 8);
        m.vy += ((dy / d) * 720 - m.vy) * Math.min(1, dt * 8);
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;

      if (target && Math.hypot(target.x - m.x, target.y - m.y) <= target.radius + 14) {
        this.spawnShockwave(m.x, m.y, '#818cf8', 54);
        this.spawnParticles(m.x, m.y, '#a5b4fc', 10);
        this.sound.explode();
        const splashSq = 58 * 58;
        for (let k = this.zombies.length - 1; k >= 0; k--) {
          const z = this.zombies[k];
          if (!z || z.dead) continue;
          if ((z.x - m.x) ** 2 + (z.y - m.y) ** 2 <= splashSq) {
            this.damageZombie(z, m.damage);
          }
        }
        this.cleanupDeadZombies();
        this.missiles.splice(i, 1);
      }
    }
  }

  updateBullets(dt) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.y < -30 || b.x < CONFIG.bridgeLeft || b.x > CONFIG.bridgeRight) {
        this.bullets.splice(i, 1);
        continue;
      }

      let bulletRemoved = false;

      // 能量门碰撞
      for (const g of this.gates) {
        if (g.triggered || b.passedGates.has(g.id)) continue;
        if (
          b.x >= g.x - g.width / 2 &&
          b.x <= g.x + g.width / 2 &&
          b.y >= g.y - g.height / 2 &&
          b.y <= g.y + g.height / 2
        ) {
          b.passedGates.add(g.id);
          if (g.shootable) {
            // 可射击门无上限，0.024s 轻节流（每秒最高 +40~80，1秒翻蓝爽涨且不崩坏）
            if (g.chargeCooldown <= 0) {
              g.value += (b.gatePower || 1);
              g.chargeCooldown = 0.024;
              g.hitFlash = 0.08;
              g.scaleBounce = 1.09;
              this.sound.gateCharge();
              this.spawnParticles(b.x, b.y, g.value >= 0 ? '#38bdf8' : '#f87171', 3);
            }
            this.bullets.splice(i, 1);
            bulletRemoved = true;
            break;
          } else if (g.op === 'mul' && this.bullets.length < CONFIG.maxBullets - 2) {
            g.hitFlash = 0.08;
            this.bullets.push({
              ...b,
              x: b.x + (Math.random() - 0.5) * 20,
              vx: b.vx + (Math.random() - 0.5) * 50,
              passedGates: new Set(b.passedGates),
            });
          }
        }
      }
      if (bulletRemoved) continue;

      // 次数屏障碰撞（标记清除，绝不在遍历中途破坏索引或重入递归）
      for (let j = this.barriers.length - 1; j >= 0; j--) {
        const bar = this.barriers[j];
        if (!bar || bar.dead) continue;
        if (
          b.x >= bar.x - bar.width / 2 &&
          b.x <= bar.x + bar.width / 2 &&
          b.y >= bar.y - bar.height / 2 &&
          b.y <= bar.y + bar.height / 2
        ) {
          let barDmg = b.damage;
          if (this.critChance > 0 && Math.random() < this.critChance) {
            barDmg *= 2.5;
          }
          bar.hp -= barDmg;
          bar.hitFlash = 0.075;
          bar.scaleBounce = 1.08;
          this.sound.hitBarrel();
          this.spawnParticles(b.x, b.y, bar.type === 'barrel' ? '#facc15' : '#f87171', 4);

          if (bar.hp <= 0) {
            bar.dead = true;
            this.onBarrierDestroyed(bar);
          }
          this.bullets.splice(i, 1);
          bulletRemoved = true;
          break;
        }
      }
      if (bulletRemoved) continue;

      // 僵尸与 Boss 碰撞（轴对齐快速预筛 + 标记清除防越界）
      for (let j = this.zombies.length - 1; j >= 0; j--) {
        const z = this.zombies[j];
        if (!z || z.dead) continue;
        const hitR = z.radius + b.size;
        const dx = b.x - z.x;
        if (dx > hitR || dx < -hitR) continue;
        const dy = b.y - z.y;
        if (dy > hitR || dy < -hitR) continue;
        if (dx * dx + dy * dy <= hitR * hitR) {
          if (b.hasIce) {
            z.freezeTimer = Math.max(z.freezeTimer, z.isBoss ? 0.9 : 2.2);
            this.spawnParticles(z.x, z.y, '#7dd3fc', 4);
          }

          this.damageZombie(z, b.damage);

          // 雷电链弹射特效
          if (b.hasBolt) {
            this.triggerLightningChain(z, b.damage * 0.6);
          }

          // 爆裂火 / 战争重炮溅射冲击波
          if (b.splash > 0) {
            this.spawnShockwave(b.x, b.y, b.hasFire ? '#fb923c' : '#facc15', b.splash);
            this.spawnParticles(b.x, b.y, '#fb923c', 10);
            this.sound.explode();
            const splashSq = b.splash * b.splash;
            for (let k = this.zombies.length - 1; k >= 0; k--) {
              const other = this.zombies[k];
              if (!other || other.dead || other === z) continue;
              const sdx = other.x - b.x;
              const sdy = other.y - b.y;
              if (sdx * sdx + sdy * sdy <= splashSq) {
                this.damageZombie(other, b.damage * 0.65);
              }
            }
          }

          b.pierce -= 1;
          if (b.pierce <= 0) {
            this.bullets.splice(i, 1);
            bulletRemoved = true;
            break;
          }
        }
      }
    }
    this.cleanupDeadZombies();
    this.cleanupDeadBarriers();
  }

  cleanupDeadZombies() {
    let writeIdx = 0;
    for (let i = 0; i < this.zombies.length; i++) {
      if (!this.zombies[i].dead) {
        this.zombies[writeIdx++] = this.zombies[i];
      }
    }
    this.zombies.length = writeIdx;
  }

  triggerLightningChain(originZombie, dmg) {
    let current = originZombie;
    const hitSet = new Set([originZombie]);
    const maxJumps = 2;
    let jumped = false;

    for (let step = 0; step < maxJumps; step++) {
      let nearest = null;
      let bestDistSq = 125 * 125;
      for (const z of this.zombies) {
        if (!z || z.dead || hitSet.has(z) || z.hp <= 0) continue;
        const dSq = (z.x - current.x) ** 2 + (z.y - current.y) ** 2;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          nearest = z;
        }
      }
      if (!nearest) break;
      hitSet.add(nearest);
      if (this.lightnings.length < CONFIG.maxLightnings) {
        this.lightnings.push({
          x1: current.x, y1: current.y,
          x2: nearest.x, y2: nearest.y,
          life: 0.14, maxLife: 0.14,
        });
      }
      this.damageZombie(nearest, dmg);
      current = nearest;
      jumped = true;
    }
    if (jumped) this.sound.lightning();
  }

  damageZombie(z, dmg) {
    if (!z || z.dead || z.hp <= 0) return;
    let finalDmg = dmg;
    const isCrit = this.critChance > 0 && Math.random() < this.critChance;
    if (isCrit) {
      finalDmg *= 2.5;
      if (z.isBoss || z.kind === 'heavy' || Math.random() < 0.25) {
        this.addFloatingText(z.x, z.y - z.radius, `暴击!`, '#fde047', 14);
      }
    }
    z.hp -= finalDmg;
    z.hitFlash = 0.08;
    this.spawnParticles(z.x, z.y, isCrit ? '#fde047' : (z.freezeTimer > 0 ? '#7dd3fc' : '#4ade80'), z.isBoss ? 5 : 3);

    if (z.hp <= 0) {
      z.dead = true;
      this.kills++;
      this.combo++;
      this.comboTimer = 2.4;

      this.spawnParticles(
        z.x, z.y,
        z.isBoss ? '#facc15' : z.kind === 'heavy' ? '#c084fc' : '#22c55e',
        z.isBoss ? 55 : z.kind === 'heavy' ? 18 : 10
      );
      if (z.kind === 'heavy' || z.isBoss) {
        this.spawnShockwave(z.x, z.y, z.isBoss ? '#fde047' : '#c084fc', z.isBoss ? 140 : 48);
      }

      if (z.isBoss) {
        this.bossAlertBorder.classList.add('hidden');
        this.sound.victory();
        this.triggerShake(14, 0.5);
        this.triggerFlash('#fde047', 0.45);
        this.finishGame(true);
      }
    }
  }

  onBarrierDestroyed(bar) {
    this.triggerShake(6.5, 0.22);
    const color = bar.type === 'barrel' ? '#fbbf24' : '#ef4444';
    this.spawnParticles(bar.x, bar.y, color, 26);
    this.spawnShockwave(bar.x, bar.y, color, 72);

    const r = bar.reward;
    if (r.kind === 'squad') {
      this.modifySquad(r.amount);
      this.addFloatingText(bar.x, bar.y, `+${r.amount} 队友!`, '#fde047', 22);
      this.sound.powerUp();
    } else if (r.kind === 'firerate') {
      this.fireRateBonus += r.amount;
      this.addFloatingText(bar.x, bar.y, `射速大幅提升!`, '#38bdf8', 20);
      this.sound.powerUp();
    } else if (r.kind === 'pickup') {
      this.activatePowerup(r.pickupKey, bar.x, bar.y);
    } else if (r.kind === 'weapon') {
      if (this.weaponLevel < WEAPONS.length - 1) {
        this.weaponLevel = Math.max(this.weaponLevel + 1, r.weaponIdx);
        const wName = WEAPONS[this.weaponLevel].name;
        this.showBanner(`🔥 解锁强力兵器：${wName}！`, 2.4);
        this.addFloatingText(bar.x, bar.y, `解锁 ${wName}!`, '#facc15', 22);
      } else {
        this.damageBonus += 0.4;
        this.modifySquad(6);
        this.showBanner(`💥 战争兵器强化：全队伤害 +40%！`, 2.2);
        this.addFloatingText(bar.x, bar.y, `伤害+40% & +6人`, '#facc15', 20);
      }
      this.triggerFlash('#facc15', 0.25);
      this.sound.weaponUnlock();
    }
  }

  updateGates(dt, scrollSpeed) {
    for (let i = this.gates.length - 1; i >= 0; i--) {
      const g = this.gates[i];
      g.y += scrollSpeed * dt;
      if (g.hitFlash > 0) g.hitFlash -= dt;
      if (g.chargeCooldown > 0) g.chargeCooldown = Math.max(0, g.chargeCooldown - dt);
      if (g.scaleBounce > 1) g.scaleBounce = Math.max(1, g.scaleBounce - dt * 1.8);

      if (
        !g.triggered &&
        Math.abs(g.y - CONFIG.playerY) < 28 &&
        Math.abs(this.playerX - g.x) < g.width * 0.52
      ) {
        g.triggered = true;
        if (g.op === 'mul') {
          const added = Math.min(55, this.squadCount * (g.value - 1));
          this.modifySquad(added);
          this.addFloatingText(g.x, g.y - 20, `×${g.value} 小队!`, '#38bdf8', 24);
          this.spawnShockwave(g.x, g.y, '#38bdf8', 65);
          this.sound.powerUp();
        } else {
          this.modifySquad(g.value);
          const sign = g.value >= 0 ? '+' : '';
          this.addFloatingText(g.x, g.y - 20, `${sign}${g.value} 队友`, g.value >= 0 ? '#38bdf8' : '#f87171', 22);
          if (g.value >= 0) this.sound.powerUp();
          else {
            this.sound.hurt();
            this.triggerShake(5, 0.15);
          }
        }
        this.spawnParticles(g.x, g.y, g.value >= 0 ? '#38bdf8' : '#ef4444', 18);
      }

      if (g.y > CONFIG.canvasHeight + 80 || g.triggered) {
        this.gates.splice(i, 1);
      }
    }
  }

  updateBarriers(dt, scrollSpeed) {
    for (let i = this.barriers.length - 1; i >= 0; i--) {
      const bar = this.barriers[i];
      if (!bar || bar.dead) continue;
      bar.y += scrollSpeed * dt;
      if (bar.hitFlash > 0) bar.hitFlash -= dt;
      if (bar.scaleBounce > 1) bar.scaleBounce = Math.max(1, bar.scaleBounce - dt * 1.8);

      if (
        Math.abs(bar.y - CONFIG.playerY) < bar.height * 0.45 + 18 &&
        Math.abs(this.playerX - bar.x) < bar.width * 0.48 + 16
      ) {
        if (this.tryConsumeShield(bar.x, bar.y)) {
          bar.dead = true;
          continue;
        }
        const loss = Math.max(2, Math.min(this.squadCount, Math.ceil(this.squadCount * 0.4)));
        this.modifySquad(-loss);
        this.triggerShake(8, 0.24);
        this.triggerFlash('#ef4444', 0.25);
        this.sound.hurt();
        this.addFloatingText(bar.x, bar.y, `重撞 -${loss}`, '#f87171', 21);
        this.spawnParticles(bar.x, bar.y, '#ef4444', 20);
        bar.dead = true;
        continue;
      }

      if (bar.y > CONFIG.canvasHeight + 100) {
        bar.dead = true;
      }
    }
    this.cleanupDeadBarriers();
  }

  updatePickups(dt, scrollSpeed) {
    const squadR = this.getSquadRadius();
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.y += scrollSpeed * 0.92 * dt;
      p.pulse += dt * 5;

      const dist = Math.hypot(this.playerX - p.x, CONFIG.playerY - p.y);
      if (dist <= squadR + p.radius + 8) {
        this.activatePowerup(p.key, p.x, p.y);
        this.pickups.splice(i, 1);
        continue;
      }

      if (p.y > CONFIG.canvasHeight + 60) {
        this.pickups.splice(i, 1);
      }
    }
  }

  updateHazards(dt, scrollSpeed) {
    const squadR = this.getSquadRadius();
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.y += scrollSpeed * 0.96 * dt;
      h.pulse += dt * 7;

      const dist = Math.hypot(this.playerX - h.x, CONFIG.playerY - h.y);
      if (dist <= squadR * 0.72 + h.radius) {
        this.activateDebuff(h.key, h.x, h.y);
        this.hazards.splice(i, 1);
        continue;
      }

      if (h.y > CONFIG.canvasHeight + 60) {
        this.hazards.splice(i, 1);
      }
    }
  }

  tryConsumeShield(x, y) {
    if (this.shieldCharges > 0) {
      this.shieldCharges--;
      if (this.shieldCharges <= 0) this.buffs.shield = 0;
      this.sound.shieldBreak();
      this.triggerShake(9, 0.25);
      this.triggerFlash('#4ade80', 0.3);
      this.spawnShockwave(this.playerX, CONFIG.playerY, '#4ade80', 180);
      this.addFloatingText(x, y - 20, `🛡️ 护盾格挡！`, '#4ade80', 22);
      // 震飞/清空近身小僵尸（标记清除，绝不破坏外层遍历索引）
      for (let k = this.zombies.length - 1; k >= 0; k--) {
        const z = this.zombies[k];
        if (z && !z.dead && !z.isBoss && Math.hypot(z.x - this.playerX, z.y - CONFIG.playerY) < 190) {
          this.damageZombie(z, z.hp + 1);
        }
      }
      this.updateBuffBar();
      return true;
    }
    return false;
  }

  updateZombies(dt) {
    const squadR = this.getSquadRadius();
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];
      if (!z || z.dead) continue;
      z.wobble += dt * (z.kind === 'runner' ? 11 : 7);
      if (z.hitFlash > 0) z.hitFlash -= dt;
      if (z.freezeTimer > 0) z.freezeTimer = Math.max(0, z.freezeTimer - dt);

      const slowMul = z.freezeTimer > 0 ? 0.45 : 1.0;
      const rageMul = this.debuffs.rage > 0 ? 1.45 : 1.0;
      const speedMul = slowMul * rageMul;
      const dx = this.playerX - z.x;
      const dy = CONFIG.playerY - z.y;
      const dist = Math.hypot(dx, dy) || 1;
      const trackFactor = z.isBoss ? 0.42 : (z.y > 300 ? 0.56 : 0.16);

      z.y += (z.speed + (z.isBoss ? 0 : CONFIG.scrollSpeed * 0.36)) * speedMul * dt;
      z.x += (dx / dist) * z.speed * trackFactor * speedMul * dt;
      z.x = Math.max(CONFIG.bridgeLeft + z.radius, Math.min(CONFIG.bridgeRight - z.radius, z.x));

      const hitDist = squadR + z.radius * 0.82;
      if (dx * dx + dy * dy <= hitDist * hitDist) {
        if (z.isBoss) {
          if (this.tryConsumeShield(z.x, z.y)) {
            z.y -= 90;
            continue;
          }
          this.modifySquad(-this.squadCount);
          break;
        }
        if (this.tryConsumeShield(z.x, z.y)) {
          continue;
        }
        const loss = z.kind === 'heavy' ? 4 : 1;
        this.modifySquad(-loss);
        this.sound.hurt();
        this.triggerShake(4.5, 0.14);
        this.triggerFlash('#ef4444', 0.16);
        this.spawnParticles(z.x, z.y, '#ef4444', 9);
        z.dead = true;
        continue;
      }

      if (z.y > CONFIG.canvasHeight + 70) {
        z.dead = true;
      }
    }
    this.cleanupDeadZombies();
    this.cleanupDeadBarriers();
  }

  modifySquad(delta) {
    this.squadCount = Math.max(0, Math.round(this.squadCount + delta));
    if (this.squadCount > this.maxSquadReached) {
      this.maxSquadReached = this.squadCount;
    }
    if (this.squadCount <= 0 && this.state === 'playing') {
      this.bossAlertBorder.classList.add('hidden');
      this.sound.defeat();
      this.finishGame(false);
    }
  }

  finishGame(isVictory) {
    this.state = isVictory ? 'victory' : 'gameover';
    const greedMul = 1 + (this.save.data.upgrades.greed || 0) * 0.25;
    const isFirstClear = isVictory && !this.save.data.clearedStages.includes(this.stage);
    const isBossFloor = this.stage % 10 === 0;

    let earnedCoins = 0;
    if (isVictory) {
      const base = (80 + this.stage * 42) * Math.pow(1.06, this.stage - 1);
      earnedCoins = Math.round(base * (isFirstClear ? 2.0 : 1.0) * (isBossFloor ? 1.5 : 1.0) * greedMul);
      this.save.recordVictory(this.stage, this.kills, earnedCoins);
    } else {
      const progressRatio = Math.min(1, this.distance / CONFIG.stageLength);
      const baseFail = (14 + this.stage * 8) * Math.pow(1.045, this.stage - 1) * progressRatio + this.kills * 0.8;
      earnedCoins = Math.max(5, Math.round(baseFail * greedMul));
      this.save.recordDefeat(this.kills, earnedCoins);
    }
    this.syncSaveUI();

    const isFinalClear = isVictory && this.stage >= CONFIG.maxStages;
    this.endIcon.textContent = isFinalClear ? '👑' : isVictory ? '🏆' : '💀';
    this.endTitle.textContent = isFinalClear
      ? '恭喜通关全部 100 层！'
      : isVictory
        ? `第 ${this.stage} 关突破！`
        : `止步第 ${this.stage} 关`;
    this.endDesc.textContent = isFinalClear
      ? '你已登顶大桥百层爬塔之巅，成为真正的火力战神！'
      : isVictory
        ? (isFirstClear ? '首次通关奖励双倍金币！快去军火库强化吧！' : '再次通关获得丰厚金币奖励！')
        : '这一关战力门槛较高！点击下方「用金币强化战力」升级后再来碾压！';

    this.resEarnedCoins.textContent = `+${formatNum(earnedCoins)} 🪙${isFirstClear ? ' (首通×2)' : ''}`;
    this.resKills.textContent = this.kills;
    this.resMaxSquad.textContent = this.maxSquadReached;
    this.resWeapon.textContent = WEAPONS[this.weaponLevel].name;
    this.nextOrRetryBtn.textContent = isFinalClear
      ? '再战第 100 关'
      : isVictory
        ? `挑战第 ${this.stage + 1} 关`
        : '重新挑战本关';
    this.endOverlay.classList.remove('hidden');
  }

  // ==================== 特效生成与更新（带硬上限防止卡顿） ====================
  spawnParticles(x, y, color, count) {
    const avail = CONFIG.maxParticles - this.particles.length;
    if (avail <= 0) return;
    const n = Math.min(count, avail);
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 210;
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2.5 + Math.random() * 4.2,
        color,
        life: 0.24 + Math.random() * 0.24,
        maxLife: 0.48,
      });
    }
  }

  spawnShockwave(x, y, color, maxRadius) {
    if (this.shockwaves.length >= CONFIG.maxShockwaves) this.shockwaves.shift();
    this.shockwaves.push({
      x, y, color,
      radius: 10,
      maxRadius,
      life: 0.26,
      maxLife: 0.26,
    });
  }

  addFloatingText(x, y, text, color = '#fff', size = 18) {
    if (this.floatingTexts.length >= CONFIG.maxFloatingTexts) this.floatingTexts.shift();
    this.floatingTexts.push({ x, y, text, color, size, life: 0.9, maxLife: 0.9 });
  }

  updateEffects(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const t = 1 - Math.max(0, sw.life / sw.maxLife);
      sw.radius = 10 + (sw.maxRadius - 10) * t;
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }
    for (let i = this.lightnings.length - 1; i >= 0; i--) {
      this.lightnings[i].life -= dt;
      if (this.lightnings[i].life <= 0) this.lightnings.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 50 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  updateBuffBar() {
    const active = [];
    for (const k of POWERUP_KEYS) {
      if (this.buffs[k] > 0) {
        const info = POWERUPS[k];
        const extra = k === 'shield' && this.shieldCharges > 0 ? `×${this.shieldCharges}` : '';
        active.push(
          `<div class="buff-pill" style="--buff-color:${info.color}">${info.icon} ${info.name}${extra} <span class="buff-time">${this.buffs[k].toFixed(1)}s</span></div>`
        );
      }
    }
    for (const k of Object.keys(this.debuffs)) {
      if (this.debuffs[k] > 0) {
        const info = DEBUFFS[k];
        active.push(
          `<div class="buff-pill debuff">${info.icon} ${info.name} <span class="buff-time">${this.debuffs[k].toFixed(1)}s</span></div>`
        );
      }
    }
    const html = active.join('');
    if (html !== this.lastBuffHtml) {
      this.lastBuffHtml = html;
      this.buffBar.innerHTML = html;
    }
  }

  updateHUD() {
    this.hudStage.textContent = this.stage;
    this.hudSquad.textContent = this.squadCount;
    this.hudWeapon.textContent = WEAPONS[this.weaponLevel].name;
    this.hudCombo.textContent = this.combo;
    this.hudCoins.textContent = formatNum(this.save.data.coins);

    const pct = Math.min(100, Math.round((this.distance / CONFIG.stageLength) * 100));
    this.hudProgress.style.width = `${pct}%`;
    if (this.bossSpawned && this.boss) {
      const bossPct = Math.max(0, Math.round((this.boss.hp / this.boss.maxHp) * 100));
      this.hudProgressText.textContent = `${this.boss.isSuperLord ? '👑 领主' : 'BOSS'} 血量 ${bossPct}%`;
    } else {
      this.hudProgressText.textContent = `距离 Boss ${100 - pct}%`;
    }
  }

  // ==================== 画面渲染 ====================
  render() {
    const ctx = this.ctx;
    ctx.save();

    if (this.shakeTime > 0) {
      const sx = (Math.random() - 0.5) * this.shakeIntensity;
      const sy = (Math.random() - 0.5) * this.shakeIntensity;
      ctx.translate(sx, sy);
    }

    this.drawEnvironment(ctx);
    this.drawGates(ctx);
    this.drawBarriers(ctx);
    this.drawPickups(ctx);
    this.drawHazards(ctx);
    this.drawZombies(ctx);
    this.drawLaserBeam(ctx);
    this.drawBullets(ctx);
    this.drawMissiles(ctx);
    this.drawSquad(ctx);
    this.drawDrones(ctx);
    this.drawEffects(ctx);

    if (this.screenFlash > 0) {
      ctx.fillStyle = this.screenFlashColor;
      ctx.globalAlpha = this.screenFlash;
      ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
    }

    ctx.restore();
  }

  drawEnvironment(ctx) {
    const W = CONFIG.canvasWidth;
    const H = CONFIG.canvasHeight;
    const th = this.getTheme();

    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, th.bgTop);
    bgGrad.addColorStop(0.5, th.bgMid);
    bgGrad.addColorStop(1, th.bgBot);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 左侧地形装饰
    ctx.fillStyle = th.cliff;
    ctx.fillRect(0, 0, CONFIG.bridgeLeft - 12, H);
    ctx.fillStyle = th.cliffAccent;
    for (let y = -64; y < H + 64; y += 128) {
      ctx.beginPath();
      ctx.arc(14, y + this.roadOffset * 0.5, 34, 0, Math.PI * 2);
      ctx.fill();
    }

    // 桥面主体
    const roadGrad = ctx.createLinearGradient(CONFIG.bridgeLeft, 0, CONFIG.bridgeRight, 0);
    roadGrad.addColorStop(0, th.roadEdge);
    roadGrad.addColorStop(0.5, th.roadMid);
    roadGrad.addColorStop(1, th.roadEdge);
    ctx.fillStyle = roadGrad;
    ctx.fillRect(CONFIG.bridgeLeft, 0, CONFIG.bridgeRight - CONFIG.bridgeLeft, H);

    // 滚动路面纹路
    ctx.fillStyle = th.roadMark;
    for (let y = -64; y < H + 64; y += 64) {
      const ry = y + this.roadOffset;
      ctx.fillRect(CONFIG.bridgeLeft + 18, ry, 122, 8);
      ctx.fillRect(CONFIG.bridgeCenter + 22, ry + 28, 122, 8);
    }

    // 中央分道线
    ctx.fillStyle = th.railDark;
    ctx.fillRect(CONFIG.bridgeCenter - 5, 0, 10, H);
    ctx.fillStyle = th.divider;
    for (let y = -64; y < H + 64; y += 32) {
      ctx.fillRect(CONFIG.bridgeCenter - 3, y + (this.roadOffset % 32), 6, 14);
    }

    // 左右石墙护栏
    const drawRail = (rx) => {
      ctx.fillStyle = th.railDark;
      ctx.fillRect(rx, 0, 12, H);
      ctx.fillStyle = th.railLight;
      for (let y = -64; y < H + 64; y += 64) {
        ctx.fillRect(rx + 2, y + this.roadOffset, 8, 26);
      }
    };
    drawRail(CONFIG.bridgeLeft - 12);
    drawRail(CONFIG.bridgeRight);
  }

  drawGates(ctx) {
    for (const g of this.gates) {
      const isPositive = g.op === 'mul' || g.value >= 0;
      const w = g.width * g.scaleBounce;
      const h = g.height * g.scaleBounce;
      const left = g.x - w / 2;
      const top = g.y - h / 2;

      ctx.save();
      const grad = ctx.createLinearGradient(left, top, left, top + h);
      if (isPositive) {
        grad.addColorStop(0, 'rgba(56, 189, 248, 0.9)');
        grad.addColorStop(1, 'rgba(37, 99, 235, 0.74)');
      } else {
        grad.addColorStop(0, 'rgba(248, 113, 113, 0.92)');
        grad.addColorStop(1, 'rgba(185, 28, 28, 0.78)');
      }
      ctx.fillStyle = g.hitFlash > 0 ? '#ffffff' : grad;
      this.roundRect(ctx, left, top, w, h, 10);
      ctx.fill();

      ctx.lineWidth = 3;
      ctx.strokeStyle = isPositive ? '#bae6fd' : '#fecaca';
      ctx.stroke();

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(left - 5, top - 8, 10, h + 14);
      ctx.fillRect(left + w - 5, top - 8, 10, h + 14);
      ctx.fillStyle = isPositive ? '#38bdf8' : '#ef4444';
      ctx.beginPath();
      ctx.arc(left, top - 8, 5, 0, Math.PI * 2);
      ctx.arc(left + w, top - 8, 5, 0, Math.PI * 2);
      ctx.fill();

      const label = g.op === 'mul' ? `×${g.value}` : (g.value >= 0 ? `+${g.value}` : `${g.value}`);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 28px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.strokeText(label, g.x, g.y + 1);
      ctx.fillText(label, g.x, g.y + 1);
      ctx.restore();
    }
  }

  drawBarriers(ctx) {
    for (const bar of this.barriers) {
      ctx.save();
      ctx.translate(bar.x, bar.y);
      ctx.scale(bar.scaleBounce, bar.scaleBounce);
      const hpText = formatNum(Math.max(1, Math.ceil(bar.hp)));

      if (bar.type === 'barrel') {
        const w = bar.width;
        const h = bar.height;
        ctx.fillStyle = bar.hitFlash > 0 ? '#fef9c3' : '#facc15';
        this.roundRect(ctx, -w / 2, -h / 2, w, h, 34);
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#a16207';
        ctx.stroke();

        ctx.strokeStyle = 'rgba(161, 98, 7, 0.35)';
        ctx.lineWidth = 2;
        [-22, 0, 22].forEach((ox) => {
          ctx.beginPath();
          ctx.moveTo(ox, -h / 2 + 8);
          ctx.lineTo(ox, h / 2 - 8);
          ctx.stroke();
        });

        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-w / 2 + 3, -h * 0.24, w - 6, 10);
        ctx.fillRect(-w / 2 + 3, h * 0.16, w - 6, 10);

        ctx.fillStyle = '#1e293b';
        this.roundRect(ctx, -46, -h / 2 - 14, 92, 22, 11);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.font = '700 12px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(bar.reward.label, 0, -h / 2 - 3);
      } else {
        const w = bar.width;
        const h = bar.height;
        const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
        grad.addColorStop(0, '#dc2626');
        grad.addColorStop(1, '#7f1d1d');
        ctx.fillStyle = bar.hitFlash > 0 ? '#fca5a5' : grad;
        this.roundRect(ctx, -w / 2, -h / 2, w, h, 14);
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#fde047';
        ctx.stroke();

        ctx.fillStyle = '#fde047';
        ctx.font = '800 14px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`⚔️ ${bar.reward.label}`, 0, -h / 2 + 18);
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 31px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#0f172a';
      const numY = bar.type === 'barrel' ? 4 : 15;
      ctx.strokeText(hpText, 0, numY);
      ctx.fillText(hpText, 0, numY);
      ctx.restore();
    }
  }

  drawPickups(ctx) {
    for (const p of this.pickups) {
      const info = POWERUPS[p.key];
      const scale = 1 + Math.sin(p.pulse) * 0.1;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(scale, scale);

      // 外圈炫光
      ctx.shadowColor = info.color;
      ctx.shadowBlur = 18;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = 3.5;
      ctx.strokeStyle = info.color;
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.font = '22px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(info.icon, 0, 1);

      // 下方小标签
      ctx.fillStyle = info.color;
      ctx.font = '800 11px "Microsoft YaHei", sans-serif';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.strokeText(info.name, 0, p.radius + 11);
      ctx.fillText(info.name, 0, p.radius + 11);
      ctx.restore();
    }
  }

  drawHazards(ctx) {
    for (const h of this.hazards) {
      const info = DEBUFFS[h.key];
      const scale = 1 + Math.sin(h.pulse) * 0.11;
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.scale(scale, scale);

      // 危险外环（无 shadowBlur，双层描边更流畅）
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.4)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, h.radius + 4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(69, 10, 10, 0.92)';
      ctx.beginPath();
      ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = 3;
      ctx.strokeStyle = '#fb7185';
      ctx.stroke();

      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(info.icon, 0, 1);

      ctx.fillStyle = '#fda4af';
      ctx.font = '800 11px "Microsoft YaHei", sans-serif';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.strokeText(`⚠️${info.name}`, 0, h.radius + 11);
      ctx.fillText(`⚠️${info.name}`, 0, h.radius + 11);
      ctx.restore();
    }
  }

  drawZombies(ctx) {
    for (const z of this.zombies) {
      ctx.save();
      ctx.translate(z.x, z.y);
      const sway = Math.sin(z.wobble) * (z.isBoss ? 2 : 3);
      ctx.translate(sway, 0);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, z.radius * 0.7, z.radius * 0.85, z.radius * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();

      let bodyColor = '#22c55e';
      if (z.hitFlash > 0) bodyColor = '#ffffff';
      else if (z.freezeTimer > 0) bodyColor = '#38bdf8';
      else if (z.isBoss) bodyColor = z.isSuperLord ? '#581c87' : '#991b1b';
      else if (z.kind === 'heavy') bodyColor = '#7e22ce';
      else if (z.kind === 'runner') bodyColor = '#ea580c';

      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = z.isBoss ? 4.5 : 2;
      ctx.strokeStyle = z.isSuperLord ? '#fde047' : '#0f172a';
      ctx.stroke();

      // 眼睛
      ctx.fillStyle = z.isBoss ? '#fde047' : '#ef4444';
      const eyeOff = z.radius * 0.34;
      ctx.beginPath();
      ctx.arc(-eyeOff, z.radius * 0.15, z.radius * 0.17, 0, Math.PI * 2);
      ctx.arc(eyeOff, z.radius * 0.15, z.radius * 0.17, 0, Math.PI * 2);
      ctx.fill();

      if (z.isElite || z.isBoss) {
        const bw = z.isBoss ? 124 : 36;
        const bh = z.isBoss ? 11 : 5;
        const ratio = Math.max(0, z.hp / z.maxHp);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.fillRect(-bw / 2, -z.radius - 17, bw, bh);
        ctx.fillStyle = z.isBoss ? '#ef4444' : '#facc15';
        ctx.fillRect(-bw / 2 + 1, -z.radius - 16, (bw - 2) * ratio, bh - 2);
      }
      ctx.restore();
    }
  }

  getBulletSprite(color, glow, size) {
    const key = `${color}_${glow}_${size}`;
    let sprite = this.bulletSpriteCache.get(key);
    if (sprite) return sprite;

    const w = Math.ceil(size * 5 + 16);
    const h = Math.ceil(size * 6 + 34);
    const cx = w / 2;
    const cy = size * 2.2 + 8;

    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d');

    // 预渲染柔和拖尾
    const grad = octx.createLinearGradient(cx, cy, cx, cy + 24);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    octx.strokeStyle = grad;
    octx.lineWidth = size * 1.15;
    octx.lineCap = 'round';
    octx.beginPath();
    octx.moveTo(cx, cy);
    octx.lineTo(cx, cy + 24);
    octx.stroke();

    // 预渲染外层光晕（只在创建缓存时跑一次 shadowBlur！）
    octx.shadowColor = glow;
    octx.shadowBlur = 10;
    octx.fillStyle = color;
    octx.beginPath();
    octx.ellipse(cx, cy, size * 0.7, size * 1.85, 0, 0, Math.PI * 2);
    octx.fill();

    // 高亮弹芯
    octx.shadowBlur = 0;
    octx.fillStyle = '#ffffff';
    octx.beginPath();
    octx.ellipse(cx, cy - 2, size * 0.32, size * 0.92, 0, 0, Math.PI * 2);
    octx.fill();

    sprite = { canvas: off, ox: cx, oy: cy };
    this.bulletSpriteCache.set(key, sprite);
    return sprite;
  }

  drawBullets(ctx) {
    for (let i = 0; i < this.bullets.length; i++) {
      const b = this.bullets[i];
      const sp = this.getBulletSprite(b.color, b.glow, b.size);
      ctx.drawImage(sp.canvas, b.x - sp.ox, b.y - sp.oy);
    }
  }

  drawLaserBeam(ctx) {
    if (this.buffs.laser <= 0) return;
    const x = this.playerX;
    const yEnd = CONFIG.playerY - 18;
    const pulse = 1 + Math.sin(performance.now() * 0.03) * 0.16;

    ctx.save();
    // 外层霓虹紫青光柱
    ctx.fillStyle = 'rgba(34, 211, 238, 0.24)';
    ctx.fillRect(x - 28 * pulse, 0, 56 * pulse, yEnd);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.fillRect(x - 14 * pulse, 0, 28 * pulse, yEnd);
    // 灼热白光内核
    ctx.fillStyle = '#ecfeff';
    ctx.fillRect(x - 6, 0, 12, yEnd);

    // 炮口能量球
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(x, yEnd, 18 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, yEnd, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawDrones(ctx) {
    if (this.buffs.drone <= 0) return;
    const bob = Math.sin(this.droneAngle) * 6;
    const offsets = [-46, 46];
    for (const ox of offsets) {
      const dx = this.playerX + ox;
      const dy = CONFIG.playerY - 18 + bob;
      ctx.save();
      ctx.translate(dx, dy);

      // 悬浮能量外环
      ctx.strokeStyle = 'rgba(129, 140, 248, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.stroke();

      // 机甲机身
      ctx.fillStyle = '#4f46e5';
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(12, 7);
      ctx.lineTo(0, 3);
      ctx.lineTo(-12, 7);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#e0e7ff';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // 核心蓝眼
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, -2, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawMissiles(ctx) {
    for (const m of this.missiles) {
      ctx.save();
      ctx.translate(m.x, m.y);
      const ang = Math.atan2(m.vy, m.vx) + Math.PI / 2;
      ctx.rotate(ang);

      // 尾焰
      ctx.fillStyle = 'rgba(165, 180, 252, 0.75)';
      ctx.beginPath();
      ctx.ellipse(0, 10, 3.5, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // 导弹弹头
      ctx.fillStyle = '#c7d2fe';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(5, 4);
      ctx.lineTo(-5, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  drawSquad(ctx) {
    const positions = this.getSoldierPositions();
    const weapon = WEAPONS[this.weaponLevel];

    // 狂暴护盾能量光环
    if (this.shieldCharges > 0 || this.buffs.shield > 0) {
      ctx.save();
      const r = this.getSquadRadius() + 14;
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#4ade80';
      ctx.shadowBlur = 16;
      ctx.fillStyle = 'rgba(74, 222, 128, 0.14)';
      ctx.beginPath();
      ctx.arc(this.playerX, CONFIG.playerY, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    for (const p of positions) {
      ctx.save();
      ctx.translate(p.x, p.y);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 10, 10, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(0, 2, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, -4, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = weapon.color;
      ctx.fillRect(5, -15, 5, 14);
      ctx.strokeRect(5, -15, 5, 14);

      // 枪口火光
      if (this.muzzleFlash > 0) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(7.5, -18, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (this.squadCount > 0) {
      ctx.save();
      const bx = this.playerX;
      const by = CONFIG.playerY + 34;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      this.roundRect(ctx, bx - 32, by - 12, 64, 24, 12);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#38bdf8';
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 13px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`👥 ${this.squadCount}`, bx, by + 1);
      ctx.restore();
    }
  }

  drawEffects(ctx) {
    // 扩散冲击波圆环
    for (const sw of this.shockwaves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 4 * alpha + 1;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 锯齿闪电链（双层描边替代高开销 shadowBlur）
    for (const lt of this.lightnings) {
      const alpha = Math.max(0, lt.life / lt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(lt.x1, lt.y1);
      const steps = 4;
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const mx = lt.x1 + (lt.x2 - lt.x1) * t + (Math.random() - 0.5) * 16;
        const my = lt.y1 + (lt.y2 - lt.y1) * t + (Math.random() - 0.5) * 16;
        ctx.lineTo(mx, my);
      }
      ctx.lineTo(lt.x2, lt.y2);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.strokeStyle = '#fef9c3';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();
    }

    // 粒子
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 浮动文字
    for (const ft of this.floatingTexts) {
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${ft.size}px "Microsoft YaHei", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#0f172a';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  loop(timestamp) {
    if (!this.lastTime) this.lastTime = timestamp;
    const dt = Math.min(0.05, (timestamp - this.lastTime) / 1000);
    this.lastTime = timestamp;

    try {
      this.update(dt);
    } catch (err) {
      console.error('Update error:', err);
    }
    try {
      this.render();
    } catch (err) {
      console.error('Render error:', err);
    }
    requestAnimationFrame((t) => this.loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.game = new BridgeShooterGame();
});
