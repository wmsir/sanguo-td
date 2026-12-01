import { BUILDING_DEFS, BUILDING_LIST } from '../data/buildings';
import { CAMPAIGNS } from '../data/campaigns';
import { COMBO_DEFS } from '../data/combos';
import { HERO_DEFS, HERO_LIST } from '../data/heroes';
import { STRATAGEM_POOL } from '../data/stratagems';
import { sound } from '../engine/audio';
import { GameEngine, STAGE_H, VIEW_W } from '../engine/game';
import {
  isOnlinePvpMode,
  isPvpMode,
  PVP_EMOTES,
  RAID_LIST
} from '../engine/pvpProtocol';
import { saveStore } from '../engine/storage';
import { ConnectionStatus, MultiplayerManager } from '../net/p2p';
import { assets } from '../render/assets';
import { BuildingId, ComboId, HeroId } from '../types';

const MOBILE_PREFS_KEY = 'sanguo_td_mobile_prefs_v2';

export interface MobilePrefs {
  autoFollow: boolean;
  powerSave: boolean;
}

export function loadMobilePrefs(): MobilePrefs {
  try {
    const raw = window.localStorage.getItem(MOBILE_PREFS_KEY);
    if (!raw) return { autoFollow: true, powerSave: false };
    const parsed = JSON.parse(raw) as Partial<MobilePrefs>;
    return {
      autoFollow: parsed.autoFollow !== undefined ? Boolean(parsed.autoFollow) : true,
      powerSave: Boolean(parsed.powerSave)
    };
  } catch {
    return { autoFollow: true, powerSave: false };
  }
}

export function saveMobilePrefs(prefs: MobilePrefs): void {
  try {
    window.localStorage.setItem(MOBILE_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors in private browsing
  }
}

const TUTORIAL_STEPS = [
  { badge: '指引 1/4', text: '按住下方【屯田粮仓】向上拖到空地（自动上浮不挡视线）建经济！' },
  { badge: '指引 2/4', text: '切换左侧【名将】页签，拖出关羽 / 张飞 / 刘备上阵迎敌！' },
  { badge: '指引 3/4', text: '轻点场上名将，就近弹出快捷操作环一键切换【固守/突击】与放技！' },
  { badge: '指引 4/4', text: '划屏扫荡粮草，蓄满右下角【⚡合体技】即可一键引爆合体大招！' }
];

export class MobileHudManager {
  private activeTab: 'buildings' | 'heroes' | 'raids' = 'buildings';
  private mpDifficulty: 'normal' | 'hard' = 'normal';
  private mp = new MultiplayerManager();
  private lastDeckKey = '';
  private lastComboKey = '';
  private lastInspKey = '';
  private lastRatesKey = '';
  private lastQuickKey = '';
  private lastStratKey = '';
  private lastEmoteKey = '';
  private lastStreakShown = 0;
  private tutorialStep = saveStore.data.tutorialDone ? 99 : 0;
  private resetConfirmArmed = false;

  prefs: MobilePrefs = loadMobilePrefs();
  private autoFollowPausedSec = 0;

  // Stage / Canvas refs for anchoring Contextual Pill next to selected unit
  private canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  private stageWrap = document.getElementById('stage-wrap') as HTMLElement;

  // Top HUD refs
  private elGrain = document.getElementById('hud-grain')!;
  private elGrainRate = document.getElementById('hud-grain-rate')!;
  private elIron = document.getElementById('hud-iron')!;
  private elIronRate = document.getElementById('hud-iron-rate')!;
  private elBtnTech = document.getElementById('btn-tech') as HTMLButtonElement;
  private elTechLabel = document.getElementById('tech-label')!;
  private elTechCost = document.getElementById('tech-cost')!;
  private elCampName = document.getElementById('hud-campaign-name')!;
  private elWave = document.getElementById('hud-wave')!;
  private elOwnBar = document.getElementById('bar-own-hp')!;
  private elOwnTxt = document.getElementById('txt-own-hp')!;
  private elEnemyBar = document.getElementById('bar-enemy-hp')!;
  private elEnemyTxt = document.getElementById('txt-enemy-hp')!;
  private elBtnSpeed = document.getElementById('btn-speed') as HTMLButtonElement;
  private elBtnPause = document.getElementById('btn-pause') as HTMLButtonElement;

  // Mini-Radar Auto-Follow Toggle
  private elBtnAutoFollow = document.getElementById('btn-auto-follow') as HTMLButtonElement;
  private elAutoFollowLabel = document.getElementById('auto-follow-label')!;

  // Bottom Deck refs
  private elDockTabs = document.getElementById('dock-tabs')!;
  private elTabBuildings = document.getElementById('tab-buildings') as HTMLButtonElement;
  private elTabHeroes = document.getElementById('tab-heroes') as HTMLButtonElement;
  private elTabRaids = document.getElementById('tab-raids') as HTMLButtonElement;
  private elCardDeck = document.getElementById('card-deck')!;

  // Floating Right-Thumb Cluster refs
  private elBtnAllGuard = document.getElementById('btn-all-guard') as HTMLButtonElement;
  private elBtnAllAssault = document.getElementById('btn-all-assault') as HTMLButtonElement;
  private elBtnArtillery = document.getElementById('btn-cmd-artillery') as HTMLButtonElement;
  private elCdArtillery = document.getElementById('cd-artillery')!;
  private elBtnReinforce = document.getElementById('btn-cmd-reinforce') as HTMLButtonElement;
  private elCdReinforce = document.getElementById('cd-reinforce')!;
  private elBtnComboMain = document.getElementById('btn-combo-main') as HTMLButtonElement;
  private elComboMainLabel = document.getElementById('combo-main-label')!;
  private elComboTxt = document.getElementById('combo-energy-txt')!;
  private elComboFill = document.getElementById('combo-energy-fill')!;
  private elComboSlots = document.getElementById('combo-slots')!;

  // PvP Rival Bar & Emote Popup
  private elBtnPvp = document.getElementById('btn-pvp') as HTMLButtonElement;
  private elRivalBar = document.getElementById('rival-bar')!;
  private elRivalName = document.getElementById('rival-name')!;
  private elRivalMeta = document.getElementById('rival-meta')!;
  private elRivalPing = document.getElementById('rival-ping')!;
  private elRivalHpFill = document.getElementById('rival-hp-fill')!;
  private elRivalHpTxt = document.getElementById('rival-hp-txt')!;
  private elRivalEmotes = document.getElementById('rival-emotes')!;
  private elEmotePopup = document.getElementById('emote-popup')!;

  // Multiplayer Modal
  private elModalMp = document.getElementById('modal-multiplayer')!;
  private elMpTabAi = document.getElementById('mp-tab-ai') as HTMLButtonElement;
  private elMpTabOnline = document.getElementById('mp-tab-online') as HTMLButtonElement;
  private elMpPanelAi = document.getElementById('mp-panel-ai')!;
  private elMpPanelOnline = document.getElementById('mp-panel-online')!;
  private elBtnAiNormal = document.getElementById('btn-ai-normal') as HTMLButtonElement;
  private elBtnAiHard = document.getElementById('btn-ai-hard') as HTMLButtonElement;
  private elBtnMpCreate = document.getElementById('btn-mp-create') as HTMLButtonElement;
  private elBtnMpCancel = document.getElementById('btn-mp-cancel') as HTMLButtonElement;
  private elMpRoomCodeBox = document.getElementById('mp-room-code-box')!;
  private elMpRoomCode = document.getElementById('mp-room-code')!;
  private elBtnMpCopy = document.getElementById('btn-mp-copy') as HTMLButtonElement;
  private elMpRoomInput = document.getElementById('mp-room-input') as HTMLInputElement;
  private elBtnMpJoin = document.getElementById('btn-mp-join') as HTMLButtonElement;
  private elMpStatusDot = document.getElementById('mp-status-dot')!;
  private elMpStatusText = document.getElementById('mp-status-text')!;
  private elMpPingBadge = document.getElementById('mp-ping-badge')!;
  private elBtnMpDisconnect = document.getElementById('btn-mp-disconnect') as HTMLButtonElement;

  // Stage Overlays
  private elTutorialBar = document.getElementById('tutorial-bar')!;
  private elTutBadge = document.getElementById('tut-step-badge')!;
  private elTutText = document.getElementById('tut-text')!;
  private elStratStrip = document.getElementById('stratagem-strip')!;
  private elBtnEarlyWave = document.getElementById('btn-early-wave') as HTMLButtonElement;
  private elStreakBadge = document.getElementById('streak-badge')!;
  private elQuickSkills = document.getElementById('quick-skills')!;
  private elBtnFullscreen = document.getElementById('btn-fullscreen') as HTMLButtonElement;
  private elToast = document.getElementById('stage-toast')!;

  // Floating Contextual Action Pill (near tapped unit)
  private elInspector = document.getElementById('inspector')!;
  private elInspAvatar = document.getElementById('insp-avatar') as HTMLImageElement;
  private elInspTitle = document.getElementById('insp-title')!;
  private elInspBadge = document.getElementById('insp-badge')!;
  private elInspHpFill = document.getElementById('insp-hp-fill')!;
  private elInspHpTxt = document.getElementById('insp-hp-txt')!;
  private elInspRageWrap = document.getElementById('insp-rage-wrap')!;
  private elInspRageFill = document.getElementById('insp-rage-fill')!;
  private elInspRageTxt = document.getElementById('insp-rage-txt')!;
  private elInspAutoBtn = document.getElementById('insp-auto-btn') as HTMLButtonElement;
  private elInspActions = document.getElementById('insp-actions')!;
  private elInspArrow = document.getElementById('insp-arrow')!;

  // Title Screen
  private elTitleScreen = document.getElementById('title-screen')!;
  private elTitleHeroes = document.getElementById('title-heroes-strip')!;
  private elTitleLoadWrap = document.getElementById('title-load-wrap')!;
  private elTitleLoadFill = document.getElementById('title-load-fill')!;
  private elTitleLoadTxt = document.getElementById('title-load-txt')!;
  private elTitleRecord = document.getElementById('title-record')!;

  // Modals
  private elModalCamp = document.getElementById('modal-campaigns')!;
  private elCampList = document.getElementById('campaign-list')!;
  private elModalSettings = document.getElementById('modal-settings')!;
  private elOptVolume = document.getElementById('opt-volume') as HTMLInputElement;
  private elOptVolumeTxt = document.getElementById('opt-volume-txt')!;
  private elOptBgm = document.getElementById('opt-bgm') as HTMLButtonElement;
  private elOptSfx = document.getElementById('opt-sfx') as HTMLButtonElement;
  private elOptAutoFollow = document.getElementById('opt-auto-follow') as HTMLButtonElement;
  private elOptPowerSave = document.getElementById('opt-power-save') as HTMLButtonElement;
  private elBtnResetSave = document.getElementById('btn-reset-save') as HTMLButtonElement;
  private elModalStrat = document.getElementById('modal-stratagem')!;
  private elStratChoices = document.getElementById('stratagem-choices')!;
  private elModalCodex = document.getElementById('modal-codex')!;
  private elCodexBody = document.getElementById('codex-body')!;
  private elModalResult = document.getElementById('modal-result')!;
  private elResultStars = document.getElementById('result-stars')!;
  private elResultTitle = document.getElementById('result-title')!;
  private elResultDesc = document.getElementById('result-desc')!;
  private elResultStats = document.getElementById('result-stats')!;
  private elBtnNextCamp = document.getElementById('btn-next-campaign') as HTMLButtonElement;

  onStartCardDrag?: (ev: PointerEvent, kind: 'building' | 'hero', id: BuildingId | HeroId) => void;
  onAutoFollowToggle?: (enabled: boolean) => void;
  onPowerSaveToggle?: (enabled: boolean) => void;

  constructor(private game: GameEngine) {
    this.hideDesktopSwitchInNativeShell();
    this.bindStaticControls();
    this.bindMultiplayer();
    this.buildRivalEmotes();
    this.buildTitleHeroStrip();
    this.buildCodex();
    this.buildCampaignList();
    this.syncSettingsUi();
    this.syncAutoFollowButton(0);
    this.updateTitleRecord();
    this.syncSystemPause();

    this.game.onModalStateChange = () => {
      this.buildCampaignList();
      this.updateTitleRecord();
      this.syncPvpChrome();
      this.syncModals();
    };
    this.game.onActionEvent = (evt) => this.handleTutorialAction(evt);
  }

  private hideDesktopSwitchInNativeShell(): void {
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    if (cap?.isNativePlatform?.()) {
      document.getElementById('link-desktop-edition')?.classList.add('hidden');
    }
  }

  isTitleVisible(): boolean {
    return !this.elTitleScreen.classList.contains('hidden');
  }

  setAutoFollowPausedSec(sec: number): void {
    this.autoFollowPausedSec = Math.max(0, sec);
    this.syncAutoFollowButton(this.autoFollowPausedSec);
  }

  private syncAutoFollowButton(pausedSec: number): void {
    const enabled = this.prefs.autoFollow;
    const isPaused = enabled && pausedSec > 0.1;
    this.elBtnAutoFollow.classList.toggle('active', enabled);
    this.elBtnAutoFollow.classList.toggle('paused', isPaused);
    this.elBtnAutoFollow.setAttribute('aria-pressed', String(enabled));
    this.elAutoFollowLabel.textContent = !enabled
      ? '手动'
      : isPaused
      ? `${Math.ceil(pausedSec)}s`
      : '跟焦';
  }

  private toggleAutoFollow(): void {
    this.prefs.autoFollow = !this.prefs.autoFollow;
    saveMobilePrefs(this.prefs);
    this.autoFollowPausedSec = 0;
    this.syncAutoFollowButton(0);
    this.syncSettingsUi();
    this.onAutoFollowToggle?.(this.prefs.autoFollow);
    this.game.showToast(
      this.prefs.autoFollow ? '🎥 智能前线跟焦：已开启' : '🎥 智能前线跟焦：已切换手动拖屏',
      1.8
    );
  }

  private togglePowerSave(): void {
    this.prefs.powerSave = !this.prefs.powerSave;
    saveMobilePrefs(this.prefs);
    this.syncSettingsUi();
    this.onPowerSaveToggle?.(this.prefs.powerSave);
    this.game.showToast(
      this.prefs.powerSave ? '🔋 省电流畅模式：已开启（粒子减半）' : '🔋 省电流畅模式：已关闭（全特效）',
      2.0
    );
  }

  private syncSystemPause(): void {
    const anyBlockingModal =
      !this.elTitleScreen.classList.contains('hidden') ||
      !this.elModalCamp.classList.contains('hidden') ||
      !this.elModalCodex.classList.contains('hidden') ||
      !this.elModalSettings.classList.contains('hidden') ||
      !this.elModalMp.classList.contains('hidden');
    this.game.systemPaused = anyBlockingModal;
  }

  private enterBattle(campaignId?: string): void {
    sound.unlock();
    sound.startBgm();
    if (this.mp.status !== 'idle') {
      this.mp.disconnect(true);
      this.updateMpStatusUi('idle', '未连接 · 可创建房间或输入好友房间号加入');
    }
    this.elTitleScreen.classList.add('hidden');
    this.elModalCamp.classList.add('hidden');
    this.elModalSettings.classList.add('hidden');
    this.elModalCodex.classList.add('hidden');
    this.elModalMp.classList.add('hidden');
    if (campaignId) {
      const camp = CAMPAIGNS.find((c) => c.id === campaignId);
      if (camp) this.game.startCampaign(camp, true);
    } else {
      sound.playDrum();
    }
    this.syncPvpChrome();
    this.syncSystemPause();
    this.syncTutorialBanner();
  }

  private enterPvpBattle(
    mode: 'pvp_ai' | 'pvp_host' | 'pvp_guest',
    opts?: { difficulty?: 'normal' | 'hard'; rivalName?: string }
  ): void {
    sound.unlock();
    sound.startBgm();
    this.elTitleScreen.classList.add('hidden');
    this.elModalCamp.classList.add('hidden');
    this.elModalSettings.classList.add('hidden');
    this.elModalCodex.classList.add('hidden');
    this.elModalMp.classList.add('hidden');
    this.elModalResult.classList.add('hidden');
    this.game.startPvpMatch(mode, opts);
    this.syncPvpChrome();
    this.syncSystemPause();
    this.syncTutorialBanner();
  }

  private syncPvpChrome(): void {
    const inPvp = isPvpMode(this.game.pvpMode);
    this.elTabRaids.classList.toggle('hidden', !inPvp);
    this.elDockTabs.classList.toggle('has-raids', inPvp);
    this.elRivalBar.classList.toggle('hidden', !inPvp);
    this.stageWrap.classList.toggle('pvp-active', inPvp);
    this.elBtnPvp.classList.toggle('live', inPvp);
    if (!inPvp && this.activeTab === 'raids') {
      this.switchTab('buildings');
    }
    this.lastDeckKey = '';
  }

  switchTab(tab: 'buildings' | 'heroes' | 'raids'): void {
    if (tab === 'raids' && !isPvpMode(this.game.pvpMode)) return;
    this.activeTab = tab;
    this.elTabBuildings.classList.toggle('active', tab === 'buildings');
    this.elTabHeroes.classList.toggle('active', tab === 'heroes');
    this.elTabRaids.classList.toggle('active', tab === 'raids');
    if (tab === 'raids') {
      this.game.selection = null;
    }
    this.lastDeckKey = '';
  }

  private handleTutorialAction(evt: 'build' | 'hero' | 'stance' | 'combo' | 'tech'): void {
    if (this.tutorialStep >= TUTORIAL_STEPS.length || this.game.campaign.id !== 'hulao') return;
    if (this.tutorialStep === 0 && evt === 'build') {
      this.tutorialStep = 1;
      this.syncTutorialBanner();
    } else if (this.tutorialStep === 1 && evt === 'hero') {
      this.tutorialStep = 2;
      this.syncTutorialBanner();
    } else if (this.tutorialStep === 2 && evt === 'stance') {
      this.tutorialStep = 3;
      this.syncTutorialBanner();
    } else if (this.tutorialStep === 3 && evt === 'combo') {
      this.tutorialStep = 99;
      saveStore.markTutorialDone();
      this.syncTutorialBanner();
    }
  }

  private syncTutorialBanner(): void {
    const show =
      !this.isTitleVisible() &&
      this.game.campaign.id === 'hulao' &&
      this.tutorialStep < TUTORIAL_STEPS.length &&
      this.game.outcome === 'playing';
    this.elTutorialBar.classList.toggle('hidden', !show);
    if (show) {
      const step = TUTORIAL_STEPS[this.tutorialStep];
      this.elTutBadge.textContent = step.badge;
      this.elTutText.textContent = step.text;
    }
  }

  private bindStaticControls(): void {
    // Prevent stage UI overlay touches from leaking into canvas pan/click
    for (const el of [this.elInspector, document.getElementById('thumb-cluster')!, this.elRivalBar]) {
      el.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    }

    // Title Screen buttons
    document.getElementById('btn-title-start')!.addEventListener('click', () => {
      const campId = saveStore.data.lastCampaignId || 'hulao';
      this.enterBattle(campId);
    });
    document.getElementById('btn-title-sandbox')!.addEventListener('click', () => {
      this.enterBattle('sandbox');
    });
    document.getElementById('btn-title-endless')!.addEventListener('click', () => {
      this.enterBattle('endless');
    });
    document.getElementById('btn-title-pvp')!.addEventListener('click', () => {
      this.openMultiplayerModal();
    });
    this.elBtnPvp.addEventListener('click', () => {
      this.openMultiplayerModal();
    });
    this.elBtnEarlyWave.addEventListener('click', () => {
      sound.unlock();
      this.game.callWaveEarly();
    });
    this.elBtnArtillery.addEventListener('click', () => {
      sound.unlock();
      this.game.armCommanderSkill('artillery');
    });
    this.elBtnReinforce.addEventListener('click', () => {
      sound.unlock();
      this.game.armCommanderSkill('reinforce');
    });

    // Primary 1-tap Right-Thumb Combo Ultimate Button
    this.elBtnComboMain.addEventListener('click', () => {
      sound.unlock();
      const combos = this.game.getActiveCombos();
      const ready = combos.find((c) => c.fullReady && this.game.comboEnergy >= 100);
      if (ready) {
        this.game.triggerComboUltimate(ready.def.id as ComboId);
        this.lastComboKey = '';
        return;
      }
      const linked = combos.find((c) => c.fullReady);
      if (linked) {
        this.game.showToast(
          `⚡ 战意 ${Math.floor(this.game.comboEnergy)}% · 满 100% 一键释放【${linked.def.name}】`,
          2.0
        );
      } else {
        this.game.showToast('⚡ 派遣羁绊名将（如刘关张、周瑜+诸葛亮）激活合体大招！', 2.2);
      }
      sound.playClick();
    });

    // Top-Right Mini-Radar Auto-Follow Toggle
    this.elBtnAutoFollow.addEventListener('click', (ev) => {
      ev.stopPropagation();
      sound.unlock();
      this.toggleAutoFollow();
      sound.playClick();
    });

    document.getElementById('btn-title-campaigns')!.addEventListener('click', () => {
      sound.unlock();
      this.buildCampaignList();
      this.elModalCamp.classList.remove('hidden');
      this.syncSystemPause();
      sound.playClick();
    });
    document.getElementById('btn-title-codex')!.addEventListener('click', () => {
      sound.unlock();
      this.elModalCodex.classList.remove('hidden');
      this.syncSystemPause();
      sound.playClick();
    });

    document.getElementById('tut-skip')!.addEventListener('click', () => {
      this.tutorialStep = 99;
      saveStore.markTutorialDone();
      this.syncTutorialBanner();
      sound.playClick();
    });

    this.elBtnTech.addEventListener('click', () => {
      sound.unlock();
      this.game.upgradeTech();
    });

    this.elBtnSpeed.addEventListener('click', () => {
      sound.unlock();
      this.game.cycleTimeScale();
      sound.playClick();
    });

    this.elBtnPause.addEventListener('click', () => {
      sound.unlock();
      this.game.paused = !this.game.paused;
      sound.playClick();
    });

    this.elBtnFullscreen.addEventListener('click', () => {
      sound.unlock();
      try {
        if (!document.fullscreenElement) {
          void document.documentElement.requestFullscreen?.();
        } else {
          void document.exitFullscreen?.();
        }
      } catch {
        // Ignore on iOS Safari
      }
      sound.playClick();
    });

    this.elBtnAllGuard.addEventListener('click', () => {
      sound.unlock();
      this.game.setAllHeroesStance('guard');
      this.lastInspKey = '';
    });

    this.elBtnAllAssault.addEventListener('click', () => {
      sound.unlock();
      this.game.setAllHeroesStance('assault');
      this.lastInspKey = '';
    });

    // Settings / War-Room Menu Modal
    document.getElementById('btn-settings')!.addEventListener('click', () => {
      sound.unlock();
      this.resetConfirmArmed = false;
      this.elBtnResetSave.textContent = '重置战绩存档';
      this.syncSettingsUi();
      this.elModalSettings.classList.remove('hidden');
      this.syncSystemPause();
      sound.playClick();
    });
    document.getElementById('close-settings')!.addEventListener('click', () => {
      this.elModalSettings.classList.add('hidden');
      this.syncSystemPause();
      sound.playClick();
    });

    this.elOptVolume.addEventListener('input', () => {
      const val = Number(this.elOptVolume.value) / 100;
      sound.setVolume(val);
      this.elOptVolumeTxt.textContent = `${this.elOptVolume.value}%`;
    });

    this.elOptBgm.addEventListener('click', () => {
      sound.unlock();
      sound.setBgmMuted(!sound.isBgmMuted());
      this.syncSettingsUi();
      sound.playClick();
    });

    this.elOptSfx.addEventListener('click', () => {
      sound.unlock();
      sound.setSfxMuted(!sound.isSfxMuted());
      this.syncSettingsUi();
      sound.playClick();
    });

    this.elOptAutoFollow.addEventListener('click', () => {
      sound.unlock();
      this.toggleAutoFollow();
      sound.playClick();
    });

    this.elOptPowerSave.addEventListener('click', () => {
      sound.unlock();
      this.togglePowerSave();
      sound.playClick();
    });

    document.getElementById('btn-back-title')!.addEventListener('click', () => {
      if (this.mp.status !== 'idle') {
        this.mp.disconnect(true);
        this.updateMpStatusUi('idle', '未连接 · 可创建房间或输入好友房间号加入');
      }
      this.elModalSettings.classList.add('hidden');
      this.elTitleScreen.classList.remove('hidden');
      this.updateTitleRecord();
      this.syncSystemPause();
      sound.playClick();
    });

    this.elBtnResetSave.addEventListener('click', () => {
      if (!this.resetConfirmArmed) {
        this.resetConfirmArmed = true;
        this.elBtnResetSave.textContent = '再点一次确认清空';
        return;
      }
      saveStore.resetAll();
      this.tutorialStep = 0;
      this.resetConfirmArmed = false;
      this.elBtnResetSave.textContent = '已清空存档 ✓';
      this.buildCampaignList();
      this.updateTitleRecord();
      sound.playClick();
    });

    // Bottom Dock Category Tabs
    this.elTabBuildings.addEventListener('click', () => {
      sound.unlock();
      this.switchTab('buildings');
      sound.playClick();
    });

    this.elTabHeroes.addEventListener('click', () => {
      sound.unlock();
      this.switchTab('heroes');
      sound.playClick();
    });

    this.elTabRaids.addEventListener('click', () => {
      sound.unlock();
      this.switchTab('raids');
      sound.playClick();
    });

    // Contextual Pill Close & Auto-Skill Toggle
    document.getElementById('insp-close')!.addEventListener('click', () => {
      this.game.inspect = null;
      sound.playClick();
    });

    this.elInspAutoBtn.addEventListener('click', () => {
      if (this.game.inspect?.kind === 'hero') {
        this.game.toggleHeroAutoSkill(this.game.inspect.uid);
        this.lastInspKey = '';
      }
    });

    // Campaigns & Codex (accessible from Settings War-Room Menu + Title Screen)
    document.getElementById('btn-campaigns')!.addEventListener('click', () => {
      sound.unlock();
      this.elModalSettings.classList.add('hidden');
      this.buildCampaignList();
      this.elModalCamp.classList.remove('hidden');
      this.syncSystemPause();
      sound.playClick();
    });
    document.getElementById('close-campaigns')!.addEventListener('click', () => {
      this.elModalCamp.classList.add('hidden');
      this.syncSystemPause();
    });

    document.getElementById('btn-codex')!.addEventListener('click', () => {
      sound.unlock();
      this.elModalSettings.classList.add('hidden');
      this.elModalCodex.classList.remove('hidden');
      this.syncSystemPause();
      sound.playClick();
    });
    document.getElementById('close-codex')!.addEventListener('click', () => {
      this.elModalCodex.classList.add('hidden');
      this.syncSystemPause();
    });

    document.getElementById('btn-retry')!.addEventListener('click', () => {
      if (this.game.pvpMode === 'pvp_ai') {
        this.enterPvpBattle('pvp_ai', { difficulty: this.game.pvpDifficulty });
      } else if (this.game.pvpMode === 'pvp_host' || this.game.pvpMode === 'pvp_guest') {
        if (this.mp.isConnected) {
          this.mp.sendCommand({ type: 'rematch', sentAt: Date.now() });
          this.enterPvpBattle(this.game.pvpMode, { rivalName: this.game.rivalState.commanderName });
        } else {
          this.elModalResult.classList.add('hidden');
          this.openMultiplayerModal('online');
        }
      } else {
        this.game.startCampaign(this.game.campaign, true);
        this.elModalResult.classList.add('hidden');
        this.syncTutorialBanner();
      }
    });

    document.getElementById('btn-open-campaigns')!.addEventListener('click', () => {
      this.elModalResult.classList.add('hidden');
      this.buildCampaignList();
      this.elModalCamp.classList.remove('hidden');
      this.syncSystemPause();
    });

    this.elBtnNextCamp.addEventListener('click', () => {
      const next = CAMPAIGNS.find((c) => c.index === this.game.campaign.index + 1);
      if (next) {
        this.game.startCampaign(next, true);
      }
      this.elModalResult.classList.add('hidden');
      this.syncTutorialBanner();
    });
  }

  private openMultiplayerModal(initialTab?: 'ai' | 'online'): void {
    sound.unlock();
    this.elModalSettings.classList.add('hidden');
    this.elModalMp.classList.remove('hidden');
    if (initialTab) {
      this.switchMpTab(initialTab);
    }
    this.syncSystemPause();
    sound.playClick();
  }

  private switchMpTab(tab: 'ai' | 'online'): void {
    this.elMpTabAi.classList.toggle('active', tab === 'ai');
    this.elMpTabOnline.classList.toggle('active', tab === 'online');
    this.elMpPanelAi.classList.toggle('hidden', tab !== 'ai');
    this.elMpPanelOnline.classList.toggle('hidden', tab !== 'online');
  }

  private buildRivalEmotes(): void {
    this.elRivalEmotes.innerHTML = '';
    for (const em of PVP_EMOTES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'emote-btn';
      btn.textContent = em.shortLabel;
      btn.addEventListener('click', () => {
        sound.unlock();
        this.game.sendEmote(em.id);
      });
      this.elRivalEmotes.appendChild(btn);
    }
  }

  private updateMpStatusUi(status: ConnectionStatus, message: string): void {
    this.elMpStatusDot.className = `mp-dot ${status}`;
    this.elMpStatusText.textContent = message;

    const isWaitingOrCreating = status === 'creating' || status === 'waiting';
    const isConnected = status === 'connected';
    const isJoining = status === 'joining';

    this.elBtnMpCreate.disabled = isWaitingOrCreating || isJoining || isConnected;
    this.elBtnMpJoin.disabled = isWaitingOrCreating || isJoining || isConnected;
    this.elBtnMpCancel.classList.toggle('hidden', !isWaitingOrCreating);
    this.elBtnMpDisconnect.classList.toggle('hidden', !isConnected);
    this.elMpPingBadge.classList.toggle('hidden', !isConnected);

    if (this.mp.roomCode && (isWaitingOrCreating || isConnected)) {
      this.elMpRoomCode.textContent = this.mp.roomCode;
      this.elMpRoomCodeBox.classList.remove('hidden');
    } else if (status === 'idle' || status === 'disconnected' || status === 'error') {
      this.elMpRoomCodeBox.classList.add('hidden');
    }
  }

  private bindMultiplayer(): void {
    this.game.onSendPvpCommand = (cmd) => {
      this.mp.sendCommand(cmd);
    };
    this.game.onSyncPvpState = (state) => {
      this.mp.sendStateThrottled(state, 180);
    };

    this.mp.onStatusChange = (status, msg) => {
      this.updateMpStatusUi(status, msg);
    };

    this.mp.onPingUpdate = (pingMs) => {
      this.game.pvpPingMs = pingMs;
      this.elMpPingBadge.textContent = `${pingMs} ms`;
    };

    this.mp.onConnected = (info) => {
      this.updateMpStatusUi('connected', `已直连房间 ${info.roomCode}，正在进入 1v1 战场！`);
      const mode = info.role === 'host' ? 'pvp_host' : 'pvp_guest';
      const rivalName = info.role === 'host' ? '好友统帅 (客)' : '房主统帅 (主)';
      this.mp.sendCommand({
        type: 'ready',
        playerName: info.role === 'host' ? '手游房主' : '手游挑战者',
        sentAt: Date.now()
      });
      this.enterPvpBattle(mode, { rivalName });
    };

    this.mp.onCommand = (cmd) => {
      this.game.receiveRemoteCommand(cmd);
    };

    this.mp.onStateSync = (sync) => {
      this.game.receiveRemoteState(sync);
    };

    this.mp.onDisconnected = (reason) => {
      this.game.pvpPingMs = 0;
      this.updateMpStatusUi('disconnected', reason);
      if (isOnlinePvpMode(this.game.pvpMode) && this.game.outcome === 'playing') {
        this.game.showToast(`⚠ 联机已断开：${reason}`, 4.0);
      }
    };

    this.mp.onError = (message) => {
      this.elMpStatusText.textContent = message;
    };

    document.getElementById('close-multiplayer')!.addEventListener('click', () => {
      this.elModalMp.classList.add('hidden');
      this.syncSystemPause();
      sound.playClick();
    });

    this.elMpTabAi.addEventListener('click', () => {
      this.switchMpTab('ai');
      sound.playClick();
    });

    this.elMpTabOnline.addEventListener('click', () => {
      this.switchMpTab('online');
      sound.playClick();
    });

    this.elBtnAiNormal.addEventListener('click', () => {
      this.mpDifficulty = 'normal';
      this.elBtnAiNormal.classList.add('active');
      this.elBtnAiHard.classList.remove('active');
      sound.playClick();
    });

    this.elBtnAiHard.addEventListener('click', () => {
      this.mpDifficulty = 'hard';
      this.elBtnAiHard.classList.add('active');
      this.elBtnAiNormal.classList.remove('active');
      sound.playClick();
    });

    document.getElementById('btn-start-pvp-ai')!.addEventListener('click', () => {
      if (this.mp.status !== 'idle') {
        this.mp.disconnect(true);
        this.updateMpStatusUi('idle', '未连接 · 可创建房间或输入好友房间号加入');
      }
      this.enterPvpBattle('pvp_ai', { difficulty: this.mpDifficulty });
    });

    this.elBtnMpCreate.addEventListener('click', async () => {
      sound.unlock();
      sound.playClick();
      try {
        const code = await this.mp.createRoom();
        this.elMpRoomCode.textContent = code;
        this.elMpRoomCodeBox.classList.remove('hidden');
      } catch {
        // Handled by onStatusChange
      }
    });

    this.elBtnMpCancel.addEventListener('click', () => {
      this.mp.disconnect(true);
      this.updateMpStatusUi('idle', '已取消房间 · 可重新创建或加入好友房间');
      sound.playClick();
    });

    this.elBtnMpCopy.addEventListener('click', async () => {
      const code = this.mp.roomCode || this.elMpRoomCode.textContent || '';
      if (!code) return;
      try {
        await navigator.clipboard.writeText(code);
        this.elBtnMpCopy.textContent = '✓ 已复制';
        setTimeout(() => {
          this.elBtnMpCopy.textContent = '📋 复制';
        }, 1600);
      } catch {
        this.elMpStatusText.textContent = `请手动复制房间号：${code}`;
      }
      sound.playClick();
    });

    const triggerJoin = async () => {
      sound.unlock();
      sound.playClick();
      const raw = this.elMpRoomInput.value.trim();
      if (!raw) {
        this.updateMpStatusUi('error', '请先输入好友的 6 位房间号（如 SG-A7K2）');
        return;
      }
      try {
        await this.mp.joinRoom(raw);
      } catch {
        // Handled by onStatusChange
      }
    };

    this.elBtnMpJoin.addEventListener('click', () => {
      void triggerJoin();
    });
    this.elMpRoomInput.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        void triggerJoin();
      }
    });

    this.elBtnMpDisconnect.addEventListener('click', () => {
      this.mp.disconnect(false);
      this.updateMpStatusUi('idle', '已断开联机连接');
      sound.playClick();
    });
  }

  private syncSettingsUi(): void {
    const volPct = Math.round(sound.getVolume() * 100);
    this.elOptVolume.value = String(volPct);
    this.elOptVolumeTxt.textContent = `${volPct}%`;
    const bgmOn = !sound.isBgmMuted();
    const sfxOn = !sound.isSfxMuted();
    this.elOptBgm.textContent = bgmOn ? '开启' : '已静音';
    this.elOptBgm.classList.toggle('active', bgmOn);
    this.elOptSfx.textContent = sfxOn ? '开启' : '已静音';
    this.elOptSfx.classList.toggle('active', sfxOn);
    this.elOptAutoFollow.textContent = this.prefs.autoFollow ? '开启' : '关闭';
    this.elOptAutoFollow.classList.toggle('active', this.prefs.autoFollow);
    this.elOptPowerSave.textContent = this.prefs.powerSave ? '开启' : '关闭';
    this.elOptPowerSave.classList.toggle('active', this.prefs.powerSave);
  }

  private buildTitleHeroStrip(): void {
    const base = import.meta.env.BASE_URL || './';
    const backdrop = document.querySelector<HTMLElement>('.title-backdrop');
    if (backdrop) {
      backdrop.style.backgroundImage = `linear-gradient(180deg, rgba(14, 9, 6, 0.72) 0%, rgba(16, 10, 7, 0.9) 100%), url('${base}assets/map/battlefield_base.jpg')`;
    }
    this.elTitleHeroes.innerHTML = HERO_LIST.map(
      (h) => `
      <div class="title-hero-chip">
        <img src="${base}assets/portraits/${h.id}.png" alt="${h.name}" />
        <span>${h.name}</span>
      </div>
    `
    ).join('');
  }

  private updateTitleRecord(): void {
    const t = saveStore.data.totals;
    const starCampaigns = CAMPAIGNS.filter((c) => !c.isEndless);
    const totalStars = starCampaigns.reduce((acc, c) => acc + saveStore.getRecord(c.id).stars, 0);
    const maxStars = starCampaigns.length * 3;
    const bestEndless = saveStore.data.bestEndlessWave;
    if (t.wins === 0 && t.kills === 0 && bestEndless === 0) {
      this.elTitleRecord.textContent =
        '首次出征 · 推荐【虎牢关前哨】，或体验【跨端 1v1 联机】与【无尽守关】！';
    } else {
      const endlessTag = bestEndless > 0 ? ` · <span>无尽 第${bestEndless}波</span>` : '';
      this.elTitleRecord.innerHTML = `战绩：<span>⭐ ${totalStars}/${maxStars}</span>${endlessTag} · <span>胜 ${t.wins}</span> · <span>歼敌 ${t.kills}</span> · <span>反应 ${t.reactions}</span>`;
    }
  }

  private buildCampaignList(): void {
    this.elCampList.innerHTML = '';
    for (const c of CAMPAIGNS) {
      const rec = saveStore.getRecord(c.id);
      const starStr = c.isEndless
        ? `🏆 第${saveStore.data.bestEndlessWave}波`
        : '★'.repeat(rec.stars) + '☆'.repeat(3 - rec.stars);
      const timeStr = rec.bestTimeSec !== null ? ` · ${rec.bestTimeSec}s` : '';
      const badgeText = c.isEndless
        ? `${c.difficulty} · 全12名将 · 无限波次`
        : `${c.difficulty} · 敌营 ${c.enemyFortressHp}${timeStr}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `camp-card${this.game.campaign.id === c.id ? ' current' : ''}`;
      btn.innerHTML = `
        <div class="camp-head-row">
          <div class="camp-title">${c.name}</div>
          <span class="camp-stars">${starStr}</span>
        </div>
        <span class="camp-badge">${badgeText}</span>
        <div class="camp-sub">${c.subtitle}</div>
      `;
      btn.addEventListener('click', () => {
        this.enterBattle(c.id);
      });
      this.elCampList.appendChild(btn);
    }
  }

  private buildCodex(): void {
    const base = import.meta.env.BASE_URL || './';
    this.elCodexBody.innerHTML = `
      <div class="codex-sec">
        <h3>元素反应链与【魅惑】控制</h3>
        <ul>
          <li><b>风 + 火 → 烈焰燎原</b>：3×3爆燃并引燃荒草/火油地，风吹扩散火海。</li>
          <li><b>水 + 雷 → 感电连锁</b>：跨路线弹跳闪电（4~6次）并附加眩晕。</li>
          <li><b>水 + 火 → 滚烫蒸汽</b>：无视防御高伤并施加【破甲】(+35%受伤害)。</li>
          <li><b>风 + 雷 → 雷暴聚怪</b>：震退并聚拢敌军，配合AoE收割。</li>
          <li><b>貂蝉【魅惑】</b>：敌军移速 -75%、伤害 -60%、受到伤害 +25%！</li>
          <li><b>破甲 + 【突击】→ 斩将破阵</b>：突击名将命中破甲目标 +45% 斩杀暴击！</li>
        </ul>
      </div>
      <div class="codex-sec">
        <h3>八大名将羁绊与合体技（12 位名将）</h3>
        <ul class="codex-combo-list">
          ${COMBO_DEFS.map(
            (c) => `<li>
              <div class="codex-combo-head">
                <span class="codex-mini-avatars">${c.heroes
                  .map((id) => `<img src="${base}assets/portraits/${id}.png" alt="${HERO_DEFS[id].name}" />`)
                  .join('')}</span>
                <b>${c.name} · ${c.ultName}</b>
              </div>
              <div class="codex-combo-desc">${c.ultDesc}</div>
            </li>`
          ).join('')}
        </ul>
      </div>
      <div class="codex-sec">
        <h3>手游触控实战秘籍</h3>
        <ul>
          <li><b>上浮拖拽布阵</b>：按住底部卡牌向上拖动，目标落点自动位于手指上方，视野零遮挡。</li>
          <li><b>划屏扫荡资源</b>：手指滑过战场即可沿途自动收取粮草与中线军需宝箱（额外 +20% 粮草）。</li>
          <li><b>就近快捷操作环</b>：轻点场上名将或建筑，直接在身旁弹出【攻守/大招/换位/升级/修理】大按钮。</li>
          <li><b>智能前线跟焦</b>：右上雷达自带【🎥 跟焦】，手划看图后暂停 5 秒再平滑恢复追踪战线。</li>
        </ul>
      </div>
    `;
  }

  syncModals(): void {
    if (this.game.awaitingStratagem && this.game.stratagemChoices.length > 0) {
      this.elStratChoices.innerHTML = '';
      for (const s of this.game.stratagemChoices) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'strat-card';
        card.innerHTML = `
          <div class="strat-title">${s.name}</div>
          <span class="strat-tag">${s.tag}</span>
          <div class="strat-desc">${s.desc}</div>
        `;
        card.addEventListener('click', () => {
          sound.unlock();
          this.game.pickStratagem(s.id);
        });
        this.elStratChoices.appendChild(card);
      }
      this.elModalStrat.classList.remove('hidden');
    } else {
      this.elModalStrat.classList.add('hidden');
    }

    if (this.game.outcome !== 'playing') {
      const won = this.game.outcome === 'won';
      const inPvp = isPvpMode(this.game.pvpMode);
      const isEndless = Boolean(this.game.campaign.isEndless);
      this.elResultStars.textContent =
        won && !inPvp && !isEndless ? '★'.repeat(this.game.lastStars) + '☆'.repeat(3 - this.game.lastStars) : '';
      this.elResultStars.classList.toggle('hidden', !won || inPvp || isEndless);
      this.elResultTitle.textContent = inPvp
        ? won
          ? '1v1 对决大获全胜！'
          : '1v1 对决惜败'
        : isEndless
        ? `无尽烽火 · 止步第 ${this.game.endlessWaveNum} 波`
        : won
        ? '大获全胜！'
        : '主城失守';
      this.elResultDesc.textContent = inPvp
        ? this.game.pvpOutcomeReason ||
          (won
            ? `历时 ${Math.round(this.game.getElapsedSec())} 秒压制对手，累计奇袭 ${this.game.raidsSent} 次！`
            : `历时 ${Math.round(this.game.getElapsedSec())} 秒防线被破，调整奇袭与固守节奏再战！`)
        : isEndless
        ? `成功坚守至第 ${this.game.endlessWaveNum} 波（最高纪录：第 ${saveStore.data.bestEndlessWave} 波），历时 ${Math.round(this.game.getElapsedSec())} 秒！`
        : won
        ? `平定【${this.game.campaign.name}】，耗时 ${Math.round(this.game.getElapsedSec())} 秒，获得 ${this.game.lastStars} 星！`
        : '防线失守，前置拒马与张飞挡骑兵、善用就近操作环切换攻守！';
      this.elResultStats.innerHTML = inPvp
        ? `
        <span>奇袭：<b>${this.game.raidsSent}</b></span>
        <span>产粮：<b>+${this.game.raidIncomeGrain.toFixed(1)}/s</b></span>
        <span>歼敌：<b>${this.game.totalKills}</b></span>
        <span>敌城残血：<b>${Math.round(this.game.rivalState.citadelHp)}</b></span>
      `
        : isEndless
        ? `
        <span>波次：<b>第 ${this.game.endlessWaveNum} 波</b></span>
        <span>纪录：<b>第 ${saveStore.data.bestEndlessWave} 波</b></span>
        <span>歼敌：<b>${this.game.totalKills}</b></span>
        <span>反应：<b>${this.game.totalReactions}</b></span>
      `
        : `
        <span>歼敌：<b>${this.game.totalKills}</b></span>
        <span>元素反应：<b>${this.game.totalReactions}</b></span>
        <span>合体技：<b>${this.game.totalCombosUsed}</b></span>
      `;
      const hasNext =
        !inPvp && !isEndless && won && CAMPAIGNS.some((c) => c.index === this.game.campaign.index + 1);
      this.elBtnNextCamp.classList.toggle('hidden', !hasNext);
      this.elModalResult.classList.remove('hidden');
      this.syncTutorialBanner();
    } else {
      this.elModalResult.classList.add('hidden');
    }
  }

  update(): void {
    if (this.isTitleVisible()) {
      const prog = Math.round(assets.getProgress() * 100);
      this.elTitleLoadFill.style.width = `${prog}%`;
      if (prog >= 100) {
        this.elTitleLoadTxt.textContent = '写实 2.5D 战场材质与 12 名将已就绪 ✓';
        this.elTitleLoadWrap.classList.add('done');
      } else {
        this.elTitleLoadTxt.textContent = `正在加载写实战场资源... ${prog}%`;
      }
    }

    // Speed & Pause buttons
    const spdTxt = `${this.game.timeScale}x`;
    if (this.elBtnSpeed.textContent !== spdTxt) {
      this.elBtnSpeed.textContent = spdTxt;
      this.elBtnSpeed.classList.toggle('active', this.game.timeScale > 1);
    }
    const pauseTxt = this.game.paused ? '▶' : '⏸';
    if (this.elBtnPause.textContent !== pauseTxt) {
      this.elBtnPause.textContent = pauseTxt;
      this.elBtnPause.classList.toggle('active', this.game.paused);
    }

    // Resources & income
    this.elGrain.textContent = String(Math.floor(this.game.grain));
    this.elIron.textContent = String(Math.floor(this.game.iron));

    const rates = this.game.getIncomeRates();
    const rateKey = `${rates.grainPerSec}|${rates.ironPerSec}`;
    if (rateKey !== this.lastRatesKey) {
      this.lastRatesKey = rateKey;
      this.elGrainRate.textContent = `+${rates.grainPerSec}/s`;
      this.elIronRate.textContent = `+${rates.ironPerSec}/s`;
    }

    const techCost = this.game.getTechUpgradeCost();
    this.elTechLabel.textContent = `T${this.game.techLevel}${techCost ? '⬆' : ''}`;
    if (techCost) {
      this.elTechCost.textContent = `${techCost.grain}/${techCost.iron}`;
      this.elBtnTech.disabled = this.game.grain < techCost.grain || this.game.iron < techCost.iron;
    } else {
      this.elTechCost.textContent = '满';
      this.elBtnTech.disabled = true;
    }

    this.elCampName.textContent = this.game.campaign.name.slice(0, 4);
    const remEnemies = this.game.getRemainingWaveEnemies();
    if (isPvpMode(this.game.pvpMode)) {
      this.elWave.textContent = `对决W${this.game.pvpWaveNumber}`;
    } else if (this.game.campaign.isEndless) {
      this.elWave.textContent = `无尽${this.game.endlessWaveNum}波·${remEnemies}`;
    } else {
      this.elWave.textContent = `${this.game.currentWaveIdx + 1}/${this.game.campaign.waves.length}波·${remEnemies}`;
    }

    this.elOwnBar.style.width = `${Math.max(0, (this.game.ownHp / this.game.ownMaxHp) * 100)}%`;
    this.elOwnTxt.textContent = String(Math.round(this.game.ownHp));
    this.elEnemyBar.style.width = `${Math.max(0, (this.game.enemyFortressHp / this.game.enemyFortressMaxHp) * 100)}%`;
    this.elEnemyTxt.textContent = String(Math.round(this.game.enemyFortressHp));

    // Early wave & streak
    const showEarly = !this.isTitleVisible() && this.game.canCallWaveEarly();
    this.elBtnEarlyWave.classList.toggle('hidden', !showEarly);

    const streak = this.game.reactionStreak;
    if (streak >= 2 && !this.isTitleVisible()) {
      this.elStreakBadge.classList.remove('hidden');
      if (streak !== this.lastStreakShown) {
        this.lastStreakShown = streak;
        this.elStreakBadge.textContent = `🔥 连携 ×${streak}`;
        this.elStreakBadge.classList.remove('pop');
        void this.elStreakBadge.offsetWidth;
        this.elStreakBadge.classList.add('pop');
      }
    } else {
      this.lastStreakShown = 0;
      this.elStreakBadge.classList.add('hidden');
    }

    // Global Stance active indicator
    if (this.game.heroes.length > 0) {
      const assaultCount = this.game.heroes.filter((h) => h.stance === 'assault').length;
      const mostlyAssault = assaultCount > this.game.heroes.length / 2;
      this.elBtnAllGuard.classList.toggle('active', !mostlyAssault);
      this.elBtnAllAssault.classList.toggle('active', mostlyAssault);
    }

    // Commander Tactical Skills (Artillery / Reinforce)
    const artCd = this.game.commanderCooldowns.artillery;
    this.elCdArtillery.textContent = artCd > 0.05 ? `${Math.ceil(artCd)}s` : '就绪';
    this.elBtnArtillery.classList.toggle('cooling', artCd > 0.05);
    this.elBtnArtillery.classList.toggle('armed', this.game.activeCommanderSkill === 'artillery');

    const reinCd = this.game.commanderCooldowns.reinforce;
    this.elCdReinforce.textContent = reinCd > 0.05 ? `${Math.ceil(reinCd)}s` : '就绪';
    this.elBtnReinforce.classList.toggle('cooling', reinCd > 0.05);
    this.elBtnReinforce.classList.toggle('armed', this.game.activeCommanderSkill === 'reinforce');

    // PvP Rival Bar & Emote Popup
    if (isPvpMode(this.game.pvpMode)) {
      const r = this.game.rivalState;
      this.elRivalName.textContent = r.commanderName;
      this.elRivalMeta.textContent = `T${r.techLevel}·奇袭${r.raidsSent}`;
      this.elRivalPing.textContent = isOnlinePvpMode(this.game.pvpMode)
        ? this.game.pvpPingMs > 0
          ? `${this.game.pvpPingMs}ms`
          : 'P2P'
        : 'AI';
      const rPct = Math.max(0, Math.min(100, (r.citadelHp / Math.max(1, r.citadelMaxHp)) * 100));
      this.elRivalHpFill.style.width = `${rPct}%`;
      this.elRivalHpTxt.textContent = String(Math.round(r.citadelHp));
    }

    const em = this.game.activeEmotePopup;
    const emKey = em ? `${em.from}|${em.text}` : '';
    if (emKey !== this.lastEmoteKey) {
      this.lastEmoteKey = emKey;
      if (em && !this.isTitleVisible()) {
        this.elEmotePopup.textContent = `${em.from === 'rival' ? `${this.game.rivalState.commanderName}：` : '我方：'}${em.text}`;
        this.elEmotePopup.className = `emote-popup${em.from === 'rival' ? ' from-rival' : ''}`;
      } else {
        this.elEmotePopup.classList.add('hidden');
      }
    }

    // Toast
    if (this.game.toastTimer > 0 && !this.isTitleVisible()) {
      this.elToast.textContent = this.game.toastText;
      this.elToast.classList.remove('hidden');
    } else {
      this.elToast.classList.add('hidden');
    }

    // Right-Thumb Combo Ultimate Meter & Popout
    const pct = Math.floor(this.game.comboEnergy);
    this.elComboFill.style.height = `${Math.min(100, pct)}%`;

    this.updateQuickSkills();
    this.updateStratagemStrip();
    this.updateDeck();
    this.updateComboCluster(pct);
    this.updateContextualPill();
  }

  private updateQuickSkills(): void {
    const readyHeroes = this.game.heroes.filter((h) => h.rage >= 100);
    const sig = readyHeroes.map((h) => `${h.uid}:${h.defId}`).join('|');
    if (sig === this.lastQuickKey) return;
    this.lastQuickKey = sig;

    this.elQuickSkills.innerHTML = '';
    const base = import.meta.env.BASE_URL || './';
    for (const h of readyHeroes) {
      const def = HERO_DEFS[h.defId];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quick-skill-btn';
      btn.innerHTML = `
        <img src="${base}assets/portraits/${h.defId}.png" alt="${def.name}" />
        <div class="qs-text">
          <b>${def.name}</b>
          <span>${def.skillName}</span>
        </div>
      `;
      btn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      btn.addEventListener('click', () => {
        sound.unlock();
        this.game.triggerHeroSkill(h.uid);
        this.lastQuickKey = '';
        this.lastInspKey = '';
      });
      this.elQuickSkills.appendChild(btn);
    }
  }

  private updateStratagemStrip(): void {
    const ids = Array.from(this.game.pickedStratagems);
    const sig = ids.join('|');
    if (sig === this.lastStratKey) return;
    this.lastStratKey = sig;

    if (ids.length === 0) {
      this.elStratStrip.classList.add('hidden');
      this.elStratStrip.innerHTML = '';
      return;
    }
    this.elStratStrip.classList.remove('hidden');
    this.elStratStrip.innerHTML = ids
      .map((id) => {
        const s = STRATAGEM_POOL.find((x) => x.id === id);
        return s ? `<span class="strat-pill">✦ ${s.name}</span>` : '';
      })
      .join('');
  }

  private updateDeck(): void {
    const selKey = this.game.selection
      ? `${this.game.selection.kind}:${this.game.selection.id}`
      : 'none';

    const stateSig =
      this.activeTab === 'buildings'
        ? BUILDING_LIST.map((b) => {
            const chk = this.game.canPlaceBuilding(b.id);
            return `${b.id}:${chk.ok ? 1 : chk.reason}`;
          }).join('|')
        : this.activeTab === 'heroes'
        ? HERO_LIST.map((h) => {
            const chk = this.game.canPlaceHero(h.id);
            return `${h.id}:${chk.ok ? 1 : chk.reason}`;
          }).join('|')
        : RAID_LIST.map((r) => {
            const chk = this.game.canSendRaid(r.id);
            return `${r.id}:${chk.ok ? 1 : chk.reason}`;
          }).join('|');

    const fullKey = `${this.activeTab}|${selKey}|${stateSig}`;
    if (fullKey === this.lastDeckKey) return;
    this.lastDeckKey = fullKey;

    this.elCardDeck.innerHTML = '';
    const base = import.meta.env.BASE_URL || './';

    if (this.activeTab === 'buildings') {
      for (const b of BUILDING_LIST) {
        const check = this.game.canPlaceBuilding(b.id);
        const isSel = this.game.selection?.kind === 'building' && this.game.selection.id === b.id;
        const card = this.createCardElement(
          `${base}assets/portraits/bld_${b.id}.png`,
          b.name,
          b.roleTag,
          `${b.grainCost}粮${b.ironCost > 0 ? ` ${b.ironCost}铁` : ''}`,
          isSel,
          check.ok ? undefined : check.reason,
          () => this.selectBuildingCard(b.id),
          (ev) => {
            if (check.ok) this.onStartCardDrag?.(ev, 'building', b.id);
          }
        );
        this.elCardDeck.appendChild(card);
      }
    } else if (this.activeTab === 'heroes') {
      for (const h of HERO_LIST) {
        const check = this.game.canPlaceHero(h.id);
        const isSel = this.game.selection?.kind === 'hero' && this.game.selection.id === h.id;
        const elemTag =
          h.element === 'wind'
            ? '风'
            : h.element === 'fire'
            ? '火'
            : h.element === 'water'
            ? '水'
            : h.element === 'lightning'
            ? '雷'
            : h.element === 'support'
            ? '统帅'
            : '破甲';
        const card = this.createCardElement(
          `${base}assets/portraits/${h.id}.png`,
          h.name,
          `T${h.tier}·${elemTag}`,
          `${h.grainCost}粮 ${h.ironCost}铁`,
          isSel,
          check.ok ? undefined : check.reason,
          () => this.selectHeroCard(h.id),
          (ev) => {
            if (check.ok) this.onStartCardDrag?.(ev, 'hero', h.id);
          }
        );
        this.elCardDeck.appendChild(card);
      }
    } else {
      for (const r of RAID_LIST) {
        const check = this.game.canSendRaid(r.id);
        const imgPath = r.iconKey.startsWith('boss_')
          ? `${base}assets/bosses/${r.iconKey}.png`
          : `${base}assets/units/${r.iconKey}.png`;
        const card = this.createCardElement(
          imgPath,
          r.shortName,
          r.incomeBadge,
          `${r.grainCost}粮 ${r.ironCost}铁`,
          false,
          check.ok ? undefined : check.reason,
          () => {
            this.game.sendRaid(r.id);
            this.lastDeckKey = '';
          },
          () => undefined
        );
        card.classList.add('raid-card');
        this.elCardDeck.appendChild(card);
      }
    }
  }

  private createCardElement(
    imgSrc: string,
    name: string,
    tag: string,
    cost: string,
    selected: boolean,
    lockReason: string | undefined,
    onClick: () => void,
    onPointerDragStart: (ev: PointerEvent) => void
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `unit-card${selected ? ' selected' : ''}${lockReason ? ' locked' : ''}`;
    btn.innerHTML = `
      <div class="card-thumb-wrap">
        <img class="card-thumb" src="${imgSrc}" alt="${name}" loading="eager" draggable="false" />
        <span class="card-tag">${tag}</span>
      </div>
      <div class="card-meta">
        <span class="card-name">${name}</span>
        <span class="card-cost">${cost}</span>
      </div>
      ${lockReason ? `<div class="card-status">${lockReason}</div>` : ''}
    `;
    btn.addEventListener('pointerdown', (ev) => {
      if (ev.button === 0) {
        sound.unlock();
        onPointerDragStart(ev);
      }
    });
    btn.addEventListener('click', () => {
      sound.unlock();
      onClick();
    });
    return btn;
  }

  private selectBuildingCard(id: BuildingId): void {
    const check = this.game.canPlaceBuilding(id);
    if (!check.ok) {
      this.game.showToast(check.reason ?? '无法建造');
      return;
    }
    if (this.game.selection?.kind === 'building' && this.game.selection.id === id) {
      this.game.selection = null;
    } else {
      this.game.selection = { kind: 'building', id };
      this.game.inspect = null;
    }
    sound.playClick();
  }

  private selectHeroCard(id: HeroId): void {
    const check = this.game.canPlaceHero(id);
    if (!check.ok) {
      this.game.showToast(check.reason ?? '无法派遣');
      return;
    }
    if (this.game.selection?.kind === 'hero' && this.game.selection.id === id) {
      this.game.selection = null;
    } else {
      this.game.selection = { kind: 'hero', id };
      this.game.inspect = null;
    }
    sound.playClick();
  }

  private updateComboCluster(pct: number): void {
    const combos = this.game.getActiveCombos();
    const readyEnergy = this.game.comboEnergy >= 100;
    const readyCombos = combos.filter((c) => c.fullReady && readyEnergy);
    const linkedCombos = combos.filter((c) => c.fullReady);

    const sig = `${pct}|${readyCombos.map((c) => c.def.id).join(',')}|${linkedCombos.map((c) => c.def.id).join(',')}`;
    if (sig === this.lastComboKey) return;
    this.lastComboKey = sig;

    const isReady = readyCombos.length > 0;
    this.elBtnComboMain.classList.toggle('ready', isReady);
    this.elBtnComboMain.classList.toggle('linked', linkedCombos.length > 0);

    if (isReady) {
      this.elComboMainLabel.textContent = readyCombos[0].def.name;
      this.elComboTxt.textContent = '一键释放';
    } else if (linkedCombos.length > 0) {
      this.elComboMainLabel.textContent = linkedCombos[0].def.name;
      this.elComboTxt.textContent = `${pct}%`;
    } else {
      this.elComboMainLabel.textContent = '合体技';
      this.elComboTxt.textContent = `${pct}%`;
    }

    // Pop out secondary chips only when 2+ combos are simultaneously ready
    if (readyCombos.length > 1) {
      this.elComboSlots.classList.remove('hidden');
      this.elComboSlots.innerHTML = '';
      for (const item of readyCombos) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'combo-chip';
        chip.textContent = `⚡${item.def.name}`;
        chip.addEventListener('click', () => {
          sound.unlock();
          this.game.triggerComboUltimate(item.def.id as ComboId);
          this.lastComboKey = '';
        });
        this.elComboSlots.appendChild(chip);
      }
    } else {
      this.elComboSlots.classList.add('hidden');
      this.elComboSlots.innerHTML = '';
    }
  }

  private positionContextualPill(worldX: number, worldY: number): void {
    const cRect = this.canvas.getBoundingClientRect();
    const sRect = this.stageWrap.getBoundingClientRect();
    if (cRect.width <= 0 || sRect.width <= 0) return;

    const sx = (worldX - this.game.cameraX) * this.game.cameraZoom;
    const sy = (worldY - this.game.cameraY) * this.game.cameraZoom;
    const anchorX = cRect.left - sRect.left + (sx / VIEW_W) * cRect.width;
    const anchorY = cRect.top - sRect.top + (sy / STAGE_H) * cRect.height;

    const pillW = this.elInspector.offsetWidth || 260;
    const pillH = this.elInspector.offsetHeight || 76;

    const pad = 8;
    const topSafe = 46;
    const left = Math.max(pad, Math.min(sRect.width - pillW - pad, anchorX - pillW / 2));

    let top = anchorY - pillH - 28;
    let placeBelow = false;
    if (top < topSafe) {
      top = anchorY + 26;
      placeBelow = true;
    }
    top = Math.max(topSafe, Math.min(sRect.height - pillH - pad, top));

    this.elInspector.style.left = `${Math.round(left)}px`;
    this.elInspector.style.top = `${Math.round(top)}px`;
    this.elInspector.classList.toggle('below', placeBelow);

    const arrowX = Math.max(18, Math.min(pillW - 18, anchorX - left));
    this.elInspArrow.style.left = `${Math.round(arrowX)}px`;
  }

  private updateContextualPill(): void {
    if (!this.game.inspect) {
      this.elInspector.classList.add('hidden');
      this.lastInspKey = '';
      return;
    }

    const base = import.meta.env.BASE_URL || './';

    if (this.game.inspect.kind === 'building') {
      const b = this.game.buildings.find((x) => x.uid === this.game.inspect!.uid);
      if (!b) {
        this.game.inspect = null;
        this.elInspector.classList.add('hidden');
        return;
      }
      const def = BUILDING_DEFS[b.defId];
      this.elInspector.classList.remove('hidden');
      this.elInspAvatar.src = `${base}assets/portraits/bld_${b.defId}.png`;
      this.elInspTitle.textContent = def.name;
      this.elInspBadge.textContent = `Lv.${b.level}`;
      this.elInspHpFill.style.width = `${Math.max(0, (b.hp / b.maxHp) * 100)}%`;
      this.elInspHpTxt.textContent = `${Math.round(b.hp)}/${b.maxHp}`;
      this.elInspRageWrap.classList.add('hidden');
      this.elInspAutoBtn.classList.add('hidden');

      const upG = b.level < 3 ? def.upgradeGrain[b.level - 1] : 0;
      const upI = b.level < 3 ? def.upgradeIron[b.level - 1] : 0;
      const repairCost = b.hp < b.maxHp ? Math.max(10, Math.round((b.maxHp - b.hp) * 0.08)) : 0;
      const canUp =
        b.level < 3 && this.game.techLevel >= b.level + 1 && this.game.grain >= upG && this.game.iron >= upI;
      const key = `b:${b.uid}:${b.level}:${canUp}:${repairCost}:${this.game.grain >= repairCost}`;

      if (key !== this.lastInspKey) {
        this.lastInspKey = key;
        this.elInspActions.innerHTML = '';

        // [⬆升级]
        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'ctx-btn gold';
        upBtn.disabled = !canUp;
        upBtn.innerHTML =
          b.level < 3
            ? `<span>⬆升级</span><small>${upG}粮${upI > 0 ? `/${upI}铁` : ''}</small>`
            : `<span>⬆满级</span><small>Lv.3</small>`;
        upBtn.addEventListener('click', () => {
          this.game.upgradeBuilding(b.uid);
          this.lastInspKey = '';
        });
        this.elInspActions.appendChild(upBtn);

        // [🔧修]
        const repBtn = document.createElement('button');
        repBtn.type = 'button';
        repBtn.className = 'ctx-btn repair';
        repBtn.disabled = b.hp >= b.maxHp || this.game.grain < repairCost;
        repBtn.innerHTML =
          b.hp >= b.maxHp
            ? `<span>🔧修</span><small>满血</small>`
            : `<span>🔧修</span><small>${repairCost}粮</small>`;
        repBtn.addEventListener('click', () => {
          this.game.repairBuilding(b.uid);
          this.lastInspKey = '';
        });
        this.elInspActions.appendChild(repBtn);

        // [💰卖]
        const sellBtn = document.createElement('button');
        sellBtn.type = 'button';
        sellBtn.className = 'ctx-btn danger';
        sellBtn.innerHTML = `<span>💰卖</span><small>返70%</small>`;
        sellBtn.addEventListener('click', () => {
          this.game.sellBuilding(b.uid);
        });
        this.elInspActions.appendChild(sellBtn);
      }

      this.positionContextualPill(b.x, b.y);
      return;
    }

    // Hero contextual pill
    const h = this.game.heroes.find((x) => x.uid === this.game.inspect!.uid);
    if (!h) {
      this.game.inspect = null;
      this.elInspector.classList.add('hidden');
      return;
    }
    const def = HERO_DEFS[h.defId];
    this.elInspector.classList.remove('hidden');
    this.elInspAvatar.src = `${base}assets/portraits/${h.defId}.png`;
    this.elInspTitle.textContent = def.name;
    this.elInspBadge.textContent = h.stance === 'guard' ? '🛡固守' : '⚔突击';
    this.elInspHpFill.style.width = `${Math.max(0, (h.hp / h.maxHp) * 100)}%`;
    this.elInspHpTxt.textContent = `${Math.round(h.hp)}/${h.maxHp}`;
    this.elInspRageWrap.classList.remove('hidden');
    this.elInspRageFill.style.width = `${Math.min(100, h.rage)}%`;
    this.elInspRageTxt.textContent = `${Math.floor(h.rage)}%`;
    this.elInspAutoBtn.classList.remove('hidden');
    this.elInspAutoBtn.textContent = `自动:${h.autoSkill ? '开' : '关'}`;
    this.elInspAutoBtn.classList.toggle('on', h.autoSkill);

    const ready = h.rage >= 100;
    const moveCd = Math.ceil(this.game.heroMoveCooldowns[h.uid] ?? 0);
    const isMoving = this.game.repositionHeroUid === h.uid;
    const rageBucket = ready ? 100 : Math.floor(h.rage / 10) * 10;
    const key = `h:${h.uid}:${h.stance}:${ready}:${rageBucket}:${moveCd}:${isMoving}`;

    if (key !== this.lastInspKey) {
      this.lastInspKey = key;
      this.elInspActions.innerHTML = '';

      // [🛡守 / ⚔攻]
      const stanceBtn = document.createElement('button');
      stanceBtn.type = 'button';
      stanceBtn.className = `ctx-btn ${h.stance === 'guard' ? 'assault' : 'guard'}`;
      stanceBtn.innerHTML =
        h.stance === 'guard'
          ? `<span>⚔攻</span><small>切突击</small>`
          : `<span>🛡守</span><small>切固守</small>`;
      stanceBtn.addEventListener('click', () => {
        this.game.toggleHeroStance(h.uid);
        this.lastInspKey = '';
      });
      this.elInspActions.appendChild(stanceBtn);

      // [🔥大招]
      const skillBtn = document.createElement('button');
      skillBtn.type = 'button';
      skillBtn.className = `ctx-btn primary${ready ? ' ready' : ''}`;
      skillBtn.disabled = !ready;
      skillBtn.innerHTML = ready
        ? `<span>🔥大招</span><small>${def.skillName.slice(0, 4)}</small>`
        : `<span>🔥大招</span><small>${Math.floor(h.rage)}%</small>`;
      skillBtn.addEventListener('click', () => {
        this.game.triggerHeroSkill(h.uid);
        this.lastInspKey = '';
      });
      this.elInspActions.appendChild(skillBtn);

      // [📍换位]
      const moveBtn = document.createElement('button');
      moveBtn.type = 'button';
      moveBtn.className = `ctx-btn cyan${isMoving ? ' active' : ''}`;
      moveBtn.disabled = moveCd > 0;
      moveBtn.innerHTML = isMoving
        ? `<span>📍选格</span><small>点空地</small>`
        : moveCd > 0
        ? `<span>📍换位</span><small>${moveCd}s</small>`
        : `<span>📍换位</span><small>0消耗</small>`;
      moveBtn.addEventListener('click', () => {
        this.game.startRepositionHero(h.uid);
        this.lastInspKey = '';
      });
      this.elInspActions.appendChild(moveBtn);

      // [撤退]
      const retBtn = document.createElement('button');
      retBtn.type = 'button';
      retBtn.className = 'ctx-btn danger';
      retBtn.innerHTML = `<span>↩撤退</span><small>返50%</small>`;
      retBtn.addEventListener('click', () => {
        this.game.retreatHero(h.uid);
      });
      this.elInspActions.appendChild(retBtn);
    }

    this.positionContextualPill(h.x, h.y);
  }
}
