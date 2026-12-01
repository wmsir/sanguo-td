import { BUILDING_DEFS, BUILDING_LIST } from '../data/buildings';
import { CAMPAIGNS } from '../data/campaigns';
import { COMBO_DEFS } from '../data/combos';
import { HERO_DEFS, HERO_LIST } from '../data/heroes';
import { STRATAGEM_POOL } from '../data/stratagems';
import { sound } from '../engine/audio';
import { GameEngine } from '../engine/game';
import { saveStore } from '../engine/storage';
import { assets } from '../render/assets';
import { BuildingId, ComboId, HeroId } from '../types';

const TUTORIAL_STEPS = [
  { badge: '军师指引 1/4', text: '点击下方【屯田粮仓】（或直接拖上战场），建立红警粮草经济！' },
  { badge: '军师指引 2/4', text: '切换左侧【三国名将】页签，派遣关羽 / 张飞 / 刘备上阵迎敌！' },
  { badge: '军师指引 3/4', text: '点击场上名将，可在右下角一键切换【固守】抗线或【突击】冲锋推营！' },
  { badge: '军师指引 4/4', text: '交战攒满右下角【合体战意 100%】即可一键释放名将合体大招！' }
];

export class HudManager {
  private activeTab: 'buildings' | 'heroes' = 'buildings';
  private lastDeckKey = '';
  private lastComboKey = '';
  private lastInspKey = '';
  private lastRatesKey = '';
  private lastQuickKey = '';
  private lastStratKey = '';
  private tutorialStep = saveStore.data.tutorialDone ? 99 : 0;
  private resetConfirmArmed = false;

  // Cached DOM refs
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

  private elTabBuildings = document.getElementById('tab-buildings') as HTMLButtonElement;
  private elTabHeroes = document.getElementById('tab-heroes') as HTMLButtonElement;
  private elCardDeck = document.getElementById('card-deck')!;
  private elComboTxt = document.getElementById('combo-energy-txt')!;
  private elComboFill = document.getElementById('combo-energy-fill')!;
  private elComboSlots = document.getElementById('combo-slots')!;

  private elTutorialBar = document.getElementById('tutorial-bar')!;
  private elTutBadge = document.getElementById('tut-step-badge')!;
  private elTutText = document.getElementById('tut-text')!;
  private elStratStrip = document.getElementById('stratagem-strip')!;
  private elQuickSkills = document.getElementById('quick-skills')!;
  private elBtnFullscreen = document.getElementById('btn-fullscreen') as HTMLButtonElement;

  private elInspector = document.getElementById('inspector')!;
  private elInspAvatar = document.getElementById('insp-avatar') as HTMLImageElement;
  private elInspTitle = document.getElementById('insp-title')!;
  private elInspBadge = document.getElementById('insp-badge')!;
  private elInspSub = document.getElementById('insp-sub')!;
  private elInspHpFill = document.getElementById('insp-hp-fill')!;
  private elInspHpTxt = document.getElementById('insp-hp-txt')!;
  private elInspRageRow = document.getElementById('insp-rage-row')!;
  private elInspRageFill = document.getElementById('insp-rage-fill')!;
  private elInspRageTxt = document.getElementById('insp-rage-txt')!;
  private elInspActions = document.getElementById('insp-actions')!;
  private elToast = document.getElementById('stage-toast')!;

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

  constructor(private game: GameEngine) {
    this.bindStaticControls();
    this.buildTitleHeroStrip();
    this.buildCodex();
    this.buildCampaignList();
    this.syncSettingsUi();
    this.updateTitleRecord();
    this.syncSystemPause();
    this.game.onModalStateChange = () => {
      this.buildCampaignList();
      this.updateTitleRecord();
      this.syncModals();
    };
    this.game.onActionEvent = (evt) => this.handleTutorialAction(evt);
  }

  isTitleVisible(): boolean {
    return !this.elTitleScreen.classList.contains('hidden');
  }

  private syncSystemPause(): void {
    const anyBlockingModal =
      !this.elTitleScreen.classList.contains('hidden') ||
      !this.elModalCamp.classList.contains('hidden') ||
      !this.elModalCodex.classList.contains('hidden') ||
      !this.elModalSettings.classList.contains('hidden');
    this.game.systemPaused = anyBlockingModal;
  }

  private enterBattle(campaignId?: string): void {
    sound.unlock();
    sound.startBgm();
    this.elTitleScreen.classList.add('hidden');
    this.elModalCamp.classList.add('hidden');
    this.elModalSettings.classList.add('hidden');
    this.elModalCodex.classList.add('hidden');
    if (campaignId) {
      const camp = CAMPAIGNS.find((c) => c.id === campaignId);
      if (camp) this.game.startCampaign(camp, true);
    } else {
      sound.playDrum();
    }
    this.syncSystemPause();
    this.syncTutorialBanner();
  }

  switchTab(tab: 'buildings' | 'heroes'): void {
    this.activeTab = tab;
    this.elTabBuildings.classList.toggle('active', tab === 'buildings');
    this.elTabHeroes.classList.toggle('active', tab === 'heroes');
    this.lastDeckKey = '';
  }

  selectSlotByIndex(idx: number): void {
    if (this.activeTab === 'buildings') {
      const b = BUILDING_LIST[idx];
      if (b) this.selectBuildingCard(b.id);
    } else {
      const h = HERO_LIST[idx];
      if (h) this.selectHeroCard(h.id);
    }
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
    // Title Screen buttons
    document.getElementById('btn-title-start')!.addEventListener('click', () => {
      const campId = saveStore.data.lastCampaignId || 'hulao';
      this.enterBattle(campId);
    });
    document.getElementById('btn-title-sandbox')!.addEventListener('click', () => {
      this.enterBattle('sandbox');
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

    // Tutorial skip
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
      this.game.timeScale = this.game.timeScale === 1 ? 2 : 1;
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
        // Ignore on unsupported iOS Safari
      }
      sound.playClick();
    });

    document.getElementById('btn-all-guard')!.addEventListener('click', () => {
      sound.unlock();
      this.game.setAllHeroesStance('guard');
      this.lastInspKey = '';
    });

    document.getElementById('btn-all-assault')!.addEventListener('click', () => {
      sound.unlock();
      this.game.setAllHeroesStance('assault');
      this.lastInspKey = '';
    });

    document.getElementById('btn-settings')!.addEventListener('click', () => {
      sound.unlock();
      this.resetConfirmArmed = false;
      this.elBtnResetSave.textContent = '重置全部战绩存档';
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

    document.getElementById('btn-back-title')!.addEventListener('click', () => {
      this.elModalSettings.classList.add('hidden');
      this.elTitleScreen.classList.remove('hidden');
      this.updateTitleRecord();
      this.syncSystemPause();
      sound.playClick();
    });

    this.elBtnResetSave.addEventListener('click', () => {
      if (!this.resetConfirmArmed) {
        this.resetConfirmArmed = true;
        this.elBtnResetSave.textContent = '再次点击确认清空存档';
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

    document.getElementById('insp-close')!.addEventListener('click', () => {
      this.game.inspect = null;
      sound.playClick();
    });

    document.getElementById('btn-campaigns')!.addEventListener('click', () => {
      sound.unlock();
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
      this.elModalCodex.classList.remove('hidden');
      this.syncSystemPause();
      sound.playClick();
    });
    document.getElementById('close-codex')!.addEventListener('click', () => {
      this.elModalCodex.classList.add('hidden');
      this.syncSystemPause();
    });

    document.getElementById('btn-retry')!.addEventListener('click', () => {
      this.game.startCampaign(this.game.campaign, true);
      this.elModalResult.classList.add('hidden');
      this.syncTutorialBanner();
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
  }

  private buildTitleHeroStrip(): void {
    const base = import.meta.env.BASE_URL || './';
    const backdrop = document.querySelector<HTMLElement>('.title-backdrop');
    if (backdrop) {
      backdrop.style.backgroundImage = `linear-gradient(180deg, rgba(14, 9, 6, 0.72) 0%, rgba(16, 10, 7, 0.88) 100%), url('${base}assets/map/battlefield_base.jpg')`;
    }
    this.elTitleHeroes.innerHTML = HERO_LIST.map(
      (h) => `
      <div class="title-hero-chip" title="${h.name} · ${h.title}">
        <img src="${base}assets/portraits/${h.id}.png" alt="${h.name}" />
        <span>${h.name}</span>
      </div>
    `
    ).join('');
  }

  private updateTitleRecord(): void {
    const t = saveStore.data.totals;
    const totalStars = CAMPAIGNS.reduce((acc, c) => acc + saveStore.getRecord(c.id).stars, 0);
    const maxStars = CAMPAIGNS.length * 3;
    if (t.wins === 0 && t.kills === 0) {
      this.elTitleRecord.textContent = '首次出征 · 推荐从【虎牢关前哨】开始，或直接进入【自由演武场】体验全八将';
    } else {
      this.elTitleRecord.innerHTML = `累计战绩：<span>⭐ ${totalStars}/${maxStars}</span> · <span>胜场 ${t.wins}</span> · <span>歼敌 ${t.kills}</span> · <span>元素反应 ${t.reactions}</span> · <span>合体技 ${t.combos}</span>`;
    }
  }

  private buildCampaignList(): void {
    this.elCampList.innerHTML = '';
    for (const c of CAMPAIGNS) {
      const rec = saveStore.getRecord(c.id);
      const starStr = '★'.repeat(rec.stars) + '☆'.repeat(3 - rec.stars);
      const timeStr = rec.bestTimeSec !== null ? ` · 最快 ${rec.bestTimeSec}s` : '';
      const btn = document.createElement('button');
      btn.className = `camp-card${this.game.campaign.id === c.id ? ' current' : ''}`;
      btn.innerHTML = `
        <div class="camp-head-row">
          <div class="camp-title">${c.name}</div>
          <span class="camp-stars">${starStr}</span>
        </div>
        <span class="camp-badge">${c.difficulty} · 敌营 ${c.enemyFortressHp} 耐久${timeStr}</span>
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
        <h3>五大元素反应链</h3>
        <ul>
          <li><b>风 + 火 → 烈焰燎原</b>：3×3爆燃并引燃荒草/火油地，风吹可扩散火海。</li>
          <li><b>水 + 雷 → 感电连锁</b>：跨路线弹跳闪电（4~6次）并附加眩晕。</li>
          <li><b>水 + 火 → 滚烫蒸汽</b>：无视防御高伤并施加【破甲】(+35%受伤害)。</li>
          <li><b>风 + 雷 → 雷暴聚怪</b>：震退并聚拢敌军，配合AoE收割。</li>
          <li><b>破甲 + 【突击】→ 斩将破阵</b>：突击武将命中破甲目标造成 +45% 斩杀暴击！</li>
        </ul>
      </div>
      <div class="codex-sec">
        <h3>五大名将羁绊与合体技</h3>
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
        <h3>红警基地与进阶兵法</h3>
        <ul>
          <li><b>阻挡上限机制</b>：拒马与张飞可阻挡 3~4 名近战敌军，后排谋士仅阻挡 1 名，注意前排抗线！</li>
          <li><b>火船引燃火油</b>：周瑜大招与【东风焚赤壁】沿途自动点燃所有荒草火油地。</li>
          <li><b>粮包手点奖励</b>：点击地图掉落的【粮草包】额外获得 <b>+20%</b> 粮草！</li>
          <li><b>多端操作</b>：支持点选部署或直接<b>拖拽卡片</b>到战场格位。</li>
        </ul>
      </div>
    `;
  }

  syncModals(): void {
    // Stratagem picker
    if (this.game.awaitingStratagem && this.game.stratagemChoices.length > 0) {
      this.elStratChoices.innerHTML = '';
      for (const s of this.game.stratagemChoices) {
        const card = document.createElement('button');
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

    // End result
    if (this.game.outcome !== 'playing') {
      const won = this.game.outcome === 'won';
      this.elResultStars.textContent = won
        ? '★'.repeat(this.game.lastStars) + '☆'.repeat(3 - this.game.lastStars)
        : '';
      this.elResultStars.classList.toggle('hidden', !won);
      this.elResultTitle.textContent = won ? '大获全胜！' : '主城失守';
      this.elResultDesc.textContent = won
        ? `成功平定【${this.game.campaign.name}】，耗时 ${Math.round(this.game.getElapsedSec())} 秒，获得 ${this.game.lastStars} 星评价！`
        : `防线已被击溃，建议前置拒马与张飞阻挡敌骑、及时切换【固守】并引爆元素反应！`;
      this.elResultStats.innerHTML = `
        <span>歼敌：<b>${this.game.totalKills}</b></span>
        <span>元素反应：<b>${this.game.totalReactions}</b></span>
        <span>合体技：<b>${this.game.totalCombosUsed}</b></span>
      `;
      const hasNext = won && CAMPAIGNS.some((c) => c.index === this.game.campaign.index + 1);
      this.elBtnNextCamp.classList.toggle('hidden', !hasNext);
      this.elModalResult.classList.remove('hidden');
      this.syncTutorialBanner();
    } else {
      this.elModalResult.classList.add('hidden');
    }
  }

  update(): void {
    // Update Title Screen Asset Loading Progress if visible
    if (this.isTitleVisible()) {
      const prog = Math.round(assets.getProgress() * 100);
      this.elTitleLoadFill.style.width = `${prog}%`;
      if (prog >= 100) {
        this.elTitleLoadTxt.textContent = '全部 29 项写实 2.5D 战场材质与名将立绘已就绪 ✓';
        this.elTitleLoadWrap.classList.add('done');
      } else {
        this.elTitleLoadTxt.textContent = `正在加载写实战场资源... ${prog}%`;
      }
    }

    // Sync Speed & Pause button states cleanly (including keyboard shortcuts)
    const spdTxt = `${this.game.timeScale}x`;
    if (this.elBtnSpeed.textContent !== spdTxt) {
      this.elBtnSpeed.textContent = spdTxt;
      this.elBtnSpeed.classList.toggle('active', this.game.timeScale === 2);
    }
    const pauseTxt = this.game.paused ? '▶' : '⏸';
    if (this.elBtnPause.textContent !== pauseTxt) {
      this.elBtnPause.textContent = pauseTxt;
      this.elBtnPause.classList.toggle('active', this.game.paused);
    }

    // Top resource & live income rates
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
    this.elTechLabel.textContent = `主营 T${this.game.techLevel}`;
    if (techCost) {
      this.elTechCost.textContent = `升T${techCost.next} ${techCost.grain}粮/${techCost.iron}铁`;
      this.elBtnTech.disabled = this.game.grain < techCost.grain || this.game.iron < techCost.iron;
    } else {
      this.elTechCost.textContent = '已满阶';
      this.elBtnTech.disabled = true;
    }

    this.elCampName.textContent = this.game.campaign.name;
    const remEnemies = this.game.getRemainingWaveEnemies();
    this.elWave.textContent = `第 ${this.game.currentWaveIdx + 1}/${this.game.campaign.waves.length} 波 · 剩${remEnemies}敌`;
    this.elOwnBar.style.width = `${Math.max(0, (this.game.ownHp / this.game.ownMaxHp) * 100)}%`;
    this.elOwnTxt.textContent = String(Math.round(this.game.ownHp));
    this.elEnemyBar.style.width = `${Math.max(0, (this.game.enemyFortressHp / this.game.enemyFortressMaxHp) * 100)}%`;
    this.elEnemyTxt.textContent = String(Math.round(this.game.enemyFortressHp));

    // Toast
    if (this.game.toastTimer > 0 && !this.isTitleVisible()) {
      this.elToast.textContent = this.game.toastText;
      this.elToast.classList.remove('hidden');
    } else {
      this.elToast.classList.add('hidden');
    }

    // Combo Energy
    const pct = Math.floor(this.game.comboEnergy);
    this.elComboTxt.textContent = `${pct}%`;
    this.elComboFill.style.width = `${pct}%`;

    this.updateQuickSkills();
    this.updateStratagemStrip();
    this.updateDeck();
    this.updateComboSlots();
    this.updateInspector();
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
      btn.className = 'quick-skill-btn';
      btn.title = `一键释放 ${def.name} · ${def.skillName}`;
      btn.innerHTML = `
        <img src="${base}assets/portraits/${h.defId}.png" alt="${def.name}" />
        <div class="qs-text">
          <b>${def.name}</b>
          <span>${def.skillName}</span>
        </div>
      `;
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
        return s ? `<span class="strat-pill" title="${s.desc}">✦ ${s.name}</span>` : '';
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
        : HERO_LIST.map((h) => {
            const chk = this.game.canPlaceHero(h.id);
            return `${h.id}:${chk.ok ? 1 : chk.reason}`;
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
    } else {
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

  private updateComboSlots(): void {
    const combos = this.game.getActiveCombos();
    const readyEnergy = this.game.comboEnergy >= 100;
    const sig = combos
      .map((c) => `${c.def.id}:${c.activeCount}/${c.def.heroes.length}:${readyEnergy && c.fullReady ? 'R' : 'W'}`)
      .join('|');
    if (sig === this.lastComboKey) return;
    this.lastComboKey = sig;

    this.elComboSlots.innerHTML = '';
    for (const item of combos) {
      const btn = document.createElement('button');
      const isReady = readyEnergy && item.fullReady;
      btn.className = `combo-btn${item.fullReady ? ' linked' : ''}${isReady ? ' ready' : ''}`;
      btn.title = `${item.def.name}（${item.def.heroes.map((id) => HERO_DEFS[id].name).join('+')}）：${item.def.ultDesc}`;
      btn.textContent = item.fullReady
        ? `${item.def.name}`
        : `${item.def.name}(${item.activeCount}/${item.def.heroes.length})`;
      btn.addEventListener('click', () => {
        sound.unlock();
        this.game.triggerComboUltimate(item.def.id as ComboId);
      });
      this.elComboSlots.appendChild(btn);
    }
  }

  private updateInspector(): void {
    if (!this.game.inspect) {
      this.elInspector.classList.add('hidden');
      this.lastInspKey = '';
      return;
    }

    if (this.game.inspect.kind === 'building') {
      const b = this.game.buildings.find((x) => x.uid === this.game.inspect!.uid);
      if (!b) {
        this.game.inspect = null;
        this.elInspector.classList.add('hidden');
        return;
      }
      const def = BUILDING_DEFS[b.defId];
      const base = import.meta.env.BASE_URL || './';
      this.elInspector.classList.remove('hidden');
      this.elInspAvatar.src = `${base}assets/portraits/bld_${b.defId}.png`;
      this.elInspTitle.textContent = def.name;
      this.elInspBadge.textContent = `Lv.${b.level}`;
      this.elInspSub.textContent = def.desc;
      this.elInspHpFill.style.width = `${Math.max(0, (b.hp / b.maxHp) * 100)}%`;
      this.elInspHpTxt.textContent = `${Math.round(b.hp)}/${b.maxHp}`;
      this.elInspRageRow.classList.add('hidden');

      const upG = b.level < 3 ? def.upgradeGrain[b.level - 1] : 0;
      const upI = b.level < 3 ? def.upgradeIron[b.level - 1] : 0;
      const repairCost = b.hp < b.maxHp ? Math.max(10, Math.round((b.maxHp - b.hp) * 0.08)) : 0;
      const canUp = b.level < 3 && this.game.techLevel >= b.level + 1 && this.game.grain >= upG && this.game.iron >= upI;
      const key = `b:${b.uid}:${b.level}:${canUp}:${repairCost}:${this.game.grain >= repairCost}`;
      if (key === this.lastInspKey) return;
      this.lastInspKey = key;

      this.elInspActions.innerHTML = '';
      if (b.level < 3) {
        const upBtn = document.createElement('button');
        upBtn.className = 'insp-btn gold';
        upBtn.disabled = !canUp;
        upBtn.textContent = `升级 (${upG}粮/${upI}铁)`;
        upBtn.addEventListener('click', () => {
          this.game.upgradeBuilding(b.uid);
          this.lastInspKey = '';
        });
        this.elInspActions.appendChild(upBtn);
      }

      const repBtn = document.createElement('button');
      repBtn.className = 'insp-btn';
      repBtn.disabled = b.hp >= b.maxHp || this.game.grain < repairCost;
      repBtn.textContent = b.hp >= b.maxHp ? '满耐久' : `修理 (${repairCost}粮)`;
      repBtn.addEventListener('click', () => {
        this.game.repairBuilding(b.uid);
        this.lastInspKey = '';
      });
      this.elInspActions.appendChild(repBtn);

      const sellBtn = document.createElement('button');
      sellBtn.className = 'insp-btn primary';
      sellBtn.textContent = '变卖 (返还70%)';
      sellBtn.addEventListener('click', () => {
        this.game.sellBuilding(b.uid);
      });
      this.elInspActions.appendChild(sellBtn);
    } else {
      const h = this.game.heroes.find((x) => x.uid === this.game.inspect!.uid);
      if (!h) {
        this.game.inspect = null;
        this.elInspector.classList.add('hidden');
        return;
      }
      const def = HERO_DEFS[h.defId];
      const base = import.meta.env.BASE_URL || './';
      this.elInspector.classList.remove('hidden');
      this.elInspAvatar.src = `${base}assets/portraits/${h.defId}.png`;
      this.elInspTitle.textContent = `${def.name} · ${def.title}`;
      this.elInspBadge.textContent = h.stance === 'guard' ? '【固守】' : '【突击】';
      this.elInspSub.textContent = h.stance === 'guard' ? def.guardDesc : def.assaultDesc;
      this.elInspHpFill.style.width = `${Math.max(0, (h.hp / h.maxHp) * 100)}%`;
      this.elInspHpTxt.textContent = `${Math.round(h.hp)}/${h.maxHp}`;
      this.elInspRageRow.classList.remove('hidden');
      this.elInspRageFill.style.width = `${Math.min(100, h.rage)}%`;
      this.elInspRageTxt.textContent = `${Math.floor(h.rage)}/100`;

      const ready = h.rage >= 100;
      const key = `h:${h.uid}:${h.stance}:${ready}:${h.autoSkill}`;
      if (key === this.lastInspKey) return;
      this.lastInspKey = key;

      this.elInspActions.innerHTML = '';
      const stanceBtn = document.createElement('button');
      stanceBtn.className = 'insp-btn gold';
      stanceBtn.textContent = h.stance === 'guard' ? '切为【突击】' : '切为【固守】';
      stanceBtn.addEventListener('click', () => {
        this.game.toggleHeroStance(h.uid);
        this.lastInspKey = '';
      });
      this.elInspActions.appendChild(stanceBtn);

      const skillBtn = document.createElement('button');
      skillBtn.className = 'insp-btn primary';
      skillBtn.disabled = !ready;
      skillBtn.textContent = ready ? `释放: ${def.skillName}` : `${def.skillName} (蓄怒中)`;
      skillBtn.addEventListener('click', () => {
        this.game.triggerHeroSkill(h.uid);
        this.lastInspKey = '';
      });
      this.elInspActions.appendChild(skillBtn);

      const autoBtn = document.createElement('button');
      autoBtn.className = 'insp-btn';
      autoBtn.textContent = `自动放技: ${h.autoSkill ? '开' : '关'}`;
      autoBtn.addEventListener('click', () => {
        this.game.toggleHeroAutoSkill(h.uid);
        this.lastInspKey = '';
      });
      this.elInspActions.appendChild(autoBtn);

      const retBtn = document.createElement('button');
      retBtn.className = 'insp-btn';
      retBtn.textContent = '撤退整备 (返50%)';
      retBtn.addEventListener('click', () => {
        this.game.retreatHero(h.uid);
      });
      this.elInspActions.appendChild(retBtn);
    }
  }
}
