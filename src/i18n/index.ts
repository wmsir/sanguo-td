import { saveStore } from '../engine/storage';

export type Locale = 'zh-CN' | 'en-US';

const DICTIONARY: Record<Locale, Record<string, string>> = {
  'zh-CN': {
    // Title, brand & studio
    'app.title': '烽火三国：阵防奇谋',
    'app.subtitle': '三国即时战阵策略 · 商业典藏版',
    'app.studio': '烽火三国工作室',
    'app.version': '版本 {version}',
    'app.edition': 'Steam 商业典藏版',

    // Lobby buttons
    'lobby.quickResume': '继续征程',
    'lobby.startBattle': '出征开战',
    'lobby.armory': '神兵宝库',
    'lobby.codex': '武将兵法图鉴',
    'lobby.achievements': '功勋成就殿',
    'lobby.settings': '系统设置',
    'lobby.audio': '音效混音',
    'lobby.account': '主公账号',
    'lobby.multiplayer': '联机对战',
    'lobby.exit': '退出游戏',
    'lobby.fullscreen': '全屏切换',
    'lobby.langToggle': '中 / EN',
    'lobby.steamCloud': 'Steam 云存档',
    'lobby.cloudSynced': '云端与本地存档已同步',

    // 5 Modes
    'mode.defense': '战役守关',
    'mode.defenseDesc': '四大经典三国战役，排兵布阵触发五行元素连携',
    'mode.development': '发展争霸',
    'mode.developmentDesc': '二十六格双基地沙盘，兴屯建城、古阵调度与细作博弈',
    'mode.siege': '名城攻防',
    'mode.siegeDesc': '合肥、陈仓、樊城、西城四大名城非对称攻守大战',
    'mode.pvp': '1v1 奇袭对战',
    'mode.pvpDesc': '零服务器跨端联机或人机对抗，发兵奇袭与合体压制',
    'mode.trial': '无尽与试炼',
    'mode.trialDesc': '无尽烽火极限守关与群雄无双速通试炼',
    'mode.endless': '无尽烽火',

    // 3 Difficulties
    'diff.easy': '休闲',
    'diff.normal': '铁血',
    'diff.hard': '霸主',
    'diff.easyLabel': '休闲 · 初出茅庐',
    'diff.normalLabel': '铁血 · 百战沙场',
    'diff.hardLabel': '霸主 · 天下无双',
    'diff.easyDesc': '敌军攻势缓和，适合熟悉五行连携与兵种克制。',
    'diff.normalDesc': '标准三国战场平衡，战利品收益 +25%，体验完整攻防博弈。',
    'diff.hardDesc': '敌将骁勇且兵法多变，战利品 +50%，赢取霸主成就勋章！',

    // Settings Modal
    'settings.title': '系统设置',
    'settings.tabAudio': '音频混音',
    'settings.tabDisplay': '画面显示',
    'settings.tabAccess': '辅助操控',
    'settings.tabSave': '存档管理',
    'settings.tabCredits': '制作人员',
    'settings.masterVol': '主音量',
    'settings.bgmVol': '背景音乐',
    'settings.sfxVol': '战场音效',
    'settings.voiceVol': '武将语音',
    'settings.bgmMute': '音乐静音',
    'settings.sfxMute': '音效静音',
    'settings.voiceMute': '语音静音',
    'settings.quality': '画质渲染档位',
    'settings.qualityUltra': '极致典藏 (Ultra)',
    'settings.qualityHigh': '高清流畅 (High)',
    'settings.qualityMedium': '均衡节能 (Medium)',
    'settings.fullscreen': '全屏独占显示',
    'settings.screenShake': '战鼓震屏特效',
    'settings.damageNumbers': '浮空伤害数字',
    'settings.showFps': '显示实时帧率 (FPS)',
    'settings.colorblindMode': '色弱高对比色板',
    'settings.language': '界面语言',
    'settings.autoCollect': '自动拾取粮草与铁矿',
    'settings.exportSaveFile': '导出存档文件 (.json)',
    'settings.importSaveFile': '导入存档文件 (.json)',
    'settings.backupCode': '跨设备存档备份码',
    'settings.exportBackupCode': '复制备份码',
    'settings.importBackupCode': '恢复备份码',
    'settings.backupPlaceholder': '粘贴 SGTD1: 开头存档备份码...',
    'settings.resetSave': '重置当前存档',
    'settings.resetConfirm': '确定清空当前全部战役星级、神兵收藏与成就记录吗？此操作不可撤销。',
    'settings.steamCloudDir': 'Steam 自动云存档目录',
    'settings.creditsTitle': '烽火三国：阵防奇谋',
    'settings.creditsStudio': '出品与研发：烽火三国工作室',
    'settings.creditsTech': '技术架构：TypeScript · Canvas 2D · Tauri v2 · WebRTC P2P',
    'settings.creditsThanks': '感谢每一位驰骋三国沙场的主公！',
    'settings.close': '关闭',
    'settings.saveAndClose': '保存并返回',

    // Pause Menu
    'pause.title': '战局暂歇',
    'pause.resume': '继续征战',
    'pause.restart': '重整旗鼓',
    'pause.settings': '系统设置',
    'pause.achievements': '功勋成就',
    'pause.retreat': '班师回营',
    'pause.exit': '退出游戏',

    // Achievements Hall
    'ach.title': '功勋成就殿',
    'ach.subtitle': '二十四项三国传奇功勋，Steam 成就全程同步',
    'ach.progress': '已达成 {unlocked} / {total}（{pct}%）',
    'ach.points': '功勋总点：{earned} / {total}',
    'ach.filterAll': '全部',
    'ach.cat.campaign': '经典战役',
    'ach.cat.tactics': '兵法连携',
    'ach.cat.development': '双基地谍战',
    'ach.cat.siege': '名城攻防',
    'ach.cat.mastery': '无双典藏',
    'ach.rarity.bronze': '青铜',
    'ach.rarity.silver': '白银',
    'ach.rarity.gold': '鎏金',
    'ach.rarity.legendary': '传奇',
    'ach.unlocked': '已解锁',
    'ach.locked': '未解锁',
    'ach.secret': '隐藏奇谋成就',
    'ach.toastHeader': '功勋成就解锁',

    // Victory / Defeat Modal
    'result.victory': '大获全胜',
    'result.defeat': '败走麦城',
    'result.kills': '歼敌数',
    'result.reactions': '五行联动',
    'result.combos': '武将合体',
    'result.clearTime': '破敌耗时',
    'result.lootTitle': '战利品清点',
    'result.mvp': '本战首功',
    'result.nextStage': '挥师下一关',
    'result.retry': '再战一回',
    'result.backLobby': '返回军营',

    // Troop Quick-Command & Formations
    'tactics.formationTitle': '三国古阵调度',
    'tactics.formation.crane': '鹤翼阵',
    'tactics.formation.fish': '鱼鳞阵',
    'tactics.formation.arrow': '锋矢阵',
    'tactics.formation.square': '方圆阵',
    'tactics.quickCmdTitle': '三军快捷军令',
    'tactics.cmdCharge': '全军突击',
    'tactics.cmdHold': '固守防线',
    'tactics.cmdRally': '战旗集结',
    'tactics.cmdScout': '派遣细作',
    'tactics.warMap': '沙盘军情图',

    // v3.1 Procedural Historical War Maps (Development Mode)
    'lobby.devMapLabel': '历史作战地形',
    'lobby.devMapRandom': '每局随机地形',
    'lobby.devMapReroll': '重随地形',
    'lobby.devMapHint': '每局随机生成非对称三国古战图，含绝壁峡谷、曲水渡口与山脊沙洲',
    'hud.mapSeed': '图号 #{seed}',
    'hud.warMapTerrain': '战区古图',
    'hud.mapArchetype': '战区：{name}',
    'hud.outpostPoint': '战略要隘',
    'hud.bridgeCrossing': '古渡浮桥',
    'hud.voidCliff': '绝壁天险',
    'hud.voidDeepWater': '深江急流',
    'hud.voidRavine': '密林幽谷',
    'devMap.random': '随机古战图',
    'devMap.jiange_gorge': '剑阁葫芦峡',
    'devMap.guandu_bend': '官渡曲水渡',
    'devMap.qishan_ridge': '祁山双峰道',
    'devMap.hanzhong_basin': '汉中斜谷道',
    'devMap.chibi_shoals': '赤壁江洲营',
    'devMap.yiling_forests': '夷陵连营谷',

    // v3.2 True 2D RTS Exploration, Unknown Enemy Spawn & Unified Army Orders
    'hud.enemyBaseUnknown': '❓ 敌营未知 · 派兵探索',
    'hud.enemyBaseFound': '🎯 已发现敌营：{corner}',
    'spawn.nw': '西北',
    'spawn.ne': '东北',
    'spawn.sw': '西南',
    'spawn.se': '东南',
    'spawn.w': '正西',
    'spawn.e': '正东',
    'rts.selectAllArmy': '全军集结',
    'rts.attackMove': '进攻行军',
    'rts.holdPosition': '原地固守',
    'rts.defendBase': '回防主城',
    'rts.attackEnemyBase': '总攻敌营',
    'rts.mixedSquadCount': '已选 {heroes}将 {soldiers}兵',
    'rts.tapTargetHint': '点击地图目标点或敌军下达行军/进攻军令',
    'rts.buildZoneHint': '仅可在主城或已占据点附近建造',

    // v3.3 Symmetric Fog-of-War Mutual Recon Status
    'recon.hidden': '🛡 我营隐蔽',
    'recon.hiddenTip': '敌军尚未探明我营方位，善用营哨军犬拦截敌方斥候可延缓敌军进攻！',
    'recon.scoutSpotted': '👁 敌斥候逼近！',
    'recon.discovered': '⚠ 我营已暴露',
    'recon.mustering': '⚔ 敌军集结中 ({sec}s)',
    'recon.gracePeace': '🌾 开局发育期',

    // v3.4 Impassable Sea Coastlines, Barracks Engineer Prerequisite & Class Selection Hotkeys
    'hud.voidDeepSea': '🌊 浩瀚沧海 · 天险海域不可逾越',
    'hud.voidDeepSeaShort': '浩瀚沧海',
    'barracks.needForUpgrade': '需先建造【行军兵营】训练工程兵',
    'barracks.engineerReady': '行军兵营落成！首位工程士兵已出营',
    'barracks.allDestroyed': '行军兵营全毁，重建后恢复工程兵升阶',
    'rts.selectCavalry': 'Alt+1 全选骑兵',
    'rts.selectInfantry': 'Alt+2 全选步兵',
    'rts.selectRanged': 'Alt+3 全选弓弩谋士',
    'rts.selectHeroes': 'Alt+4 全选名将',
    'rts.selectAllField': 'Ctrl+A 全选野战大军',

    // v3.5 Grand Strategy: Territory Granary Cap, Sovereign Capture, Counter-Recon & All-Mode RTS
    'granaryCap.badge': '粮仓 {current}/{max}',
    'granaryCap.reached': '🌾 粮仓已达上限 ({current}/{max})！攻占领地要隘可扩展上限（每处 +1）',
    'granaryCap.expanded': '🚩 领地拓疆！粮仓上限提升至 {max} 座（基础 {base} + 领地 +{bonus}）',
    'granaryCap.lost': '⚠ 失守领地要隘，粮仓上限回落至 {max} 座',
    'granaryCap.tooltip': '基础上限 {base} 座 + 已占领地 {captured}/{total}（每夺一处要隘 +1 粮仓上限）',
    'sovereign.title': '擒王决胜',
    'sovereign.playerLord': '我军主公',
    'sovereign.enemyLord': '敌军主公',
    'sovereign.statusGuarded': '亲卫护驾',
    'sovereign.statusVulnerable': '护卫溃散 · 可擒拿',
    'sovereign.statusCapturing': '活捉主公中 {pct}%',
    'sovereign.statusCaptured': '主公已被活捉',
    'sovereign.playerDanger': '🚨 主公遇险！速调精兵回师护驾！',
    'sovereign.enemyRescue': '🛡 敌军主公遇袭，敌部急调兵马回师护驾！',
    'sovereign.captureVictory': '👑 活捉敌军主公！擒贼擒王，大获全胜！',
    'sovereign.captureDefeat': '💀 我军主公被擒，三军溃散！',
    'counterRecon.title': '军犬反侦察',
    'counterRecon.hounds': '营哨军犬：{player} · 敌营军犬：{enemy}',
    'counterRecon.watchtowerReveal': '🔥 烽火箭塔显形！潜行敌探已暴露！',
    'counterRecon.interceptBounty': '🐕 截杀敌探赏金！粮草 +{grain} · 铁矿 +{iron}',
    'counterRecon.enemyIntercept': '⚠ 我方细作遭敌营军犬截杀！',
    'counterRecon.dogDeployTip': '部署营哨军犬巡逻主营，嗅探潜行密探并截杀敌方斥候',
    'rts.allModeTitle': '全模式键鼠三军调度',
    'rts.allModeHint': '全模式通用：左键框选 · Ctrl+A全军 · Alt+1~4分兵 · 右键进攻防守 · G固守 · Shift+D回防 · K强攻',
    'rts.zoomFloorHint': '已锁定舒适视野缩放比例，全局清晰可控',

    // v3.6 Destructible Bridges & Flying Sky War Kites (天工火鸢)
    'bridge.title': '战略桥梁',
    'bridge.intact': '🌉 完好通行',
    'bridge.damaged': '⚠ 桥体受损',
    'bridge.destroyed': '🔥 断桥阻绝',
    'bridge.repairing': '🔨 工程兵抢修中 {pct}%',
    'bridge.collapseToast': '🌉 {name}轰然坍塌！地面兵马受阻，速派工程兵修桥或遣天工火鸢越江！',
    'bridge.repairedToast': '🔨 {name}已抢修贯通，三军复可渡江！',
    'bridge.needEngineer': '⛺ 需先建造【行军兵营】训练工程兵方可抢修桥梁！',
    'bridge.repairBtn': '🔨 派工程兵修桥 ({grain}粮/{iron}铁)',
    'bridge.attackBtn': '🔥 集火炸毁断桥',
    'skyKite.name': '🦅 天工火鸢',
    'skyKite.shortName': '天工火鸢',
    'skyKite.cap': '🦅 天工火鸢 {current}/{max}',
    'skyKite.capFull': '🦅 天工火鸢已达编队上限 ({current}/{max})！',
    'skyKite.techGate': '🔒 需同时建造【行军兵营】与【铁匠工坊】解锁天工火鸢',
    'skyKite.desc': '墨家天工木鸢载火越江穿山，无视断桥绝壁俯冲轰炸；惧箭塔、弓弩与远程谋士防空齐射',
    'skyKite.antiAirHint': '🏹 箭塔、弓手与远程名将可防空齐射拦截天工火鸢',
    'skyKite.selectHotkey': 'Alt+5 全选天工火鸢',
    'skyKite.launchToast': '🦅 天工火鸢升空出击！无视山海断桥直袭敌阵！',

    // v3.6 / v3.7 Asymmetric Mandates (天命任务) & 3-Faction Diplomacy (合纵连横)
    'mandate.title': '天命任务',
    'mandate.random': '🎲 随机天命',
    'mandate.peacekeeper': '🕊 太平盛世',
    'mandate.peacekeeperDesc': '10 分钟止戈和平 + 至少缔结 1 份同盟/互市，满 10:00 霸业大限即可登基胜出',
    'mandate.conqueror': '⚔ 拓土开疆',
    'mandate.conquerorDesc': '占领 5 座城池据点并稳守至 10:00 霸业大限，威加海内即刻大捷',
    'mandate.prosperity': '🏘 富国安民',
    'mandate.prosperityDesc': '发展至 100 万人口并保持商路互市，满 10:00 霸业大限即达盛世登基',
    'mandate.sovereign_hunt': '👑 擒贼擒王',
    'mandate.sovereign_huntDesc': '10:00 霸业总攻后生擒敌方主公；10:00 前击破御阵可先夺破阵重赏并削弱敌营护卫',
    'mandate.progress': '天命进度：{current}/{target}（{pct}%）',
    'mandate.completed': '🏆 达成【{name}】天命任务！大业告成，威震三国！',
    'mandate.minTimeLock': '⏳ 胜负大限锁定中（剩余 {time}）',
    'mandate.victoryUnlocked': '🏆 10:00 霸业大限已解封！达成天命或擒王即可定鼎三国！',
    'mandate.phaseLabel': '第 {phase} 阶段 · {name}',
    'mandate.earlyBreachBounty': '💥 10:00 前先破御阵！夺得破阵重赏 +{grain}粮 / +{iron}铁 / +{coins}钱，敌营护卫受创！',
    'diplomacy.title': '合纵连横',
    'diplomacy.war': '⚔ 交战',
    'diplomacy.neutral': '⚖ 中立',
    'diplomacy.truce': '🕊 停战 ({sec}s)',
    'diplomacy.allied': '🤝 同盟',
    'diplomacy.giftBtn': '🌾 赠粮修好 (-{grain}粮 / +{goodwill}好感)',
    'diplomacy.truceBtn': '🕊 议和停战 (-{coins}钱 / {sec}s)',
    'diplomacy.allyBtn': '🤝 歃血结盟 (需好感 {min})',
    'diplomacy.warBtn': '🔥 宣战决裂',
    'diplomacy.allyFormed': '🤝 与【{name}】歃血为盟！两军互不侵犯并共享视野！',
    'diplomacy.truceSigned': '🕊 与【{name}】缔结停战盟约，持续 {sec} 秒！',
    'diplomacy.warDeclared': '🔥 战鼓擂响！已向【{name}】正式宣战！',
    'diplomacy.factionWei': '曹魏霸府',
    'diplomacy.factionWu': '江东孙吴',
    'diplomacy.factionPlayer': '汉室义军',
    'diplomacy.population': '人口 {pop}/{cap}',

    // v3.6.1 Custom Player Sovereign / Lord Name
    'lordName.label': '主公名号',
    'lordName.placeholder': '输入自定义主公名号（最多12字）',
    'lordName.savedToast': '👑 主公名号已更新为【{name}】！',
    'lordName.defaultName': '无双主公',
    'lordName.randomBtn': '🎲 随机封号',

    // v3.7 Opening Victory Charter, Faction Dependencies, Elimination Defeat & World Events
    'charter.title': '📜 发展模式 · 霸业天命诏书',
    'charter.subtitle': '开局明示我方天命、三方势力依存与 10 分钟霸业大限',
    'charter.yourMandate': '我方天命任务',
    'charter.minTimeRule': '⏳ 霸业大限：至少激战满 10:00（600秒）方可达成最终胜利',
    'charter.dependenciesTitle': '🔗 势力依存与合纵制约',
    'charter.defeatRulesTitle': '💀 败北与灭国判定',
    'charter.confirmBtn': '⚔ 领旨出征',
    'charter.reopenBtn': '📜 胜负诏书',
    'dependency.title': '势力依存关系',
    'dependency.active': '✅ 已激活',
    'dependency.inactive': '⏸ 未激活',
    'dependency.tradeSynergy': '🌾 商路互市',
    'dependency.coalitionBuffer': '🛡 合纵联防',
    'dependency.rivalClash': '⚔ 霸业竞逐',
    'dependency.allianceRequired': '须至少缔结 1 份停战/同盟方可完成此天命',
    'defeat.eliminated': '💀 全军覆没 · 社稷灭亡',
    'defeat.eliminatedDetail': '我方主城倾覆且疆土兵马尽失，势力已告灭亡！',
    'defeat.rivalEliminated': '🔥 敌方势力全境覆灭！主城倾覆且无余部可用！',
    'worldEvent.banner': '⚡ 天下奇遇 · {title}',
    'worldEvent.timer': '抉择倒计时 {sec}s',
    'worldEvent.chosenToast': '📜 奇遇抉择已生效：【{event}】— {option}',
    'worldEvent.expiredToast': '⏳ 奇遇【{event}】机缘已过',

    // v3.8.0 Core Loop Alignment, Boss Gate, Star Breakdown, Unlock Funnel & First-Hour Polish
    'campaign.bossGateLock': '🛡 敌营锁血 20% · 须先斩杀【{boss}】方可破营！',
    'campaign.bossGateBroken': '⚔ 【{boss}】已伏诛！敌营锁血解除，全军乘胜破营！',
    'stars.title': '本关星级评定',
    'stars.citadelCheck': '我方主城血量 ≥ 80%（当前 {pct}%）',
    'stars.bossCheck': '正面斩杀本关主将【{boss}】',
    'stars.siegeCapHint': '⚡ 速推敌营战术大捷（未斩杀【{boss}】，最高评定 ★★）',
    'stars.perfectThree': '🏆 完美三星！守城稳固且正面斩将！',
    'unlock.lockedBadge': '🔒 未解锁',
    'unlock.unlockedToast': '🔓 新战区解锁：【{name}】现已开放出征！',
    'unlock.trialReady': '🔥 神兵试炼已解锁！四大 Boss 连战双倍掉宝！',
    'trialBrief.title': '🔥 神兵无双试炼 · 战前速报',
    'trialBrief.rule1': '全 12 名将满阶解锁，连战华雄、夏侯惇、曹仁、楼船曹操四重 Boss',
    'trialBrief.rule2': '神兵掉率翻倍 · 刷新最快通关时间与最高试炼战绩',
    'trialBrief.startBtn': '⚔ 立即开启试炼',
    'reco.continueBtn': '▶ 智能续战',
    'reco.replayLast': '↺ 重战上局：{name}',
    'reco.postCampaignTitle': '🏆 赤壁大捷 · 新的征程开启！',
    'reco.postCampaignSub': '主线大业已成，推荐开启发展模式九州争霸、无尽冲榜或神兵试炼！',
    'reco.goDev': '🗺 发展模式 · 九州争霸',
    'reco.goEndless': '🔥 无尽烽火 · 极限波次',
    'reco.goTrial': '⚔ 神兵试炼 · 四连斩将',
    'deployHold.label': '🛡 部署默认【固守】',
    'deployHold.hint': '新上阵名将自动以固守姿态抗线，防止孤军前冲脱阵',
    'deployHold.banner': '⏸ 战前布阵冻结 · 先建首座设施或点击【立即开战】',
    'deployHold.startBtn': '⚔ 立即开战',
    'deployHold.started': '⚔ 战鼓雷动！首阵已稳，敌军前锋正式来袭！',

    // Error Recovery Overlay
    'error.title': '战场引擎遇到意外中断',
    'error.desc': '您的存档与战功已安全保护，可尝试安全恢复或重新载入战局。',
    'error.details': '诊断信息',
    'error.reload': '安全重载游戏',
    'error.backLobby': '尝试返回大厅',
    'error.copyLog': '复制错误报告',
    'error.copied': '已复制诊断信息'
  },

  'en-US': {
    // Title, brand & studio
    'app.title': 'Sanguo Frontline TD',
    'app.subtitle': 'Three Kingdoms Tactical Strategy · Commercial Edition',
    'app.studio': 'Sanguo Frontline Studio',
    'app.version': 'Version {version}',
    'app.edition': 'Steam Commercial Edition',

    // Lobby buttons
    'lobby.quickResume': 'Quick Resume',
    'lobby.startBattle': 'Launch Battle',
    'lobby.armory': 'Divine Armory',
    'lobby.codex': 'Warriors Codex',
    'lobby.achievements': 'Achievements',
    'lobby.settings': 'Settings',
    'lobby.audio': 'Audio',
    'lobby.account': 'Account',
    'lobby.multiplayer': 'Online PvP',
    'lobby.exit': 'Exit Game',
    'lobby.fullscreen': 'Fullscreen',
    'lobby.langToggle': 'EN / 中',
    'lobby.steamCloud': 'Steam Cloud',
    'lobby.cloudSynced': 'Local & Cloud Save Synced',

    // 5 Modes
    'mode.defense': 'Campaign Defense',
    'mode.defenseDesc': 'Four iconic Three Kingdoms battles with elemental combo tactics',
    'mode.development': 'Dual-Base Conquest',
    'mode.developmentDesc': '26-tile dual-base warfare with economy, formations & espionage',
    'mode.siege': 'Historical Siege',
    'mode.siegeDesc': 'Asymmetric sieges at Hefei, Chencang, Fancheng & Xicheng',
    'mode.pvp': '1v1 Tactical PvP',
    'mode.pvpDesc': 'Zero-backend P2P or AI rivalry with raid economy & ultimates',
    'mode.trial': 'Endless & Boss Trial',
    'mode.trialDesc': 'Endless wave survival & timed Warlord Boss speedrun trial',
    'mode.endless': 'Endless Watch',

    // 3 Difficulties
    'diff.easy': 'Casual',
    'diff.normal': 'Iron-Blood',
    'diff.hard': 'Overlord',
    'diff.easyLabel': 'Casual · Recruits',
    'diff.normalLabel': 'Iron-Blood · Standard',
    'diff.hardLabel': 'Overlord · Mastery',
    'diff.easyDesc': 'Gentle enemy pacing ideal for learning elemental combos and unit counters.',
    'diff.normalDesc': 'Balanced Three Kingdoms warfare with +25% battle spoils.',
    'diff.hardDesc': 'Relentless enemy tactics, +50% battle spoils, and Overlord honors!',

    // Settings Modal
    'settings.title': 'System Settings',
    'settings.tabAudio': 'Audio Mixer',
    'settings.tabDisplay': 'Display',
    'settings.tabAccess': 'Accessibility',
    'settings.tabSave': 'Saves & Cloud',
    'settings.tabCredits': 'Credits',
    'settings.masterVol': 'Master Volume',
    'settings.bgmVol': 'Music Volume',
    'settings.sfxVol': 'Battle SFX',
    'settings.voiceVol': 'Hero Voices',
    'settings.bgmMute': 'Mute Music',
    'settings.sfxMute': 'Mute SFX',
    'settings.voiceMute': 'Mute Voices',
    'settings.quality': 'Graphics Quality',
    'settings.qualityUltra': 'Ultra',
    'settings.qualityHigh': 'High',
    'settings.qualityMedium': 'Medium',
    'settings.fullscreen': 'Fullscreen Mode',
    'settings.screenShake': 'Combat Screen Shake',
    'settings.damageNumbers': 'Floating Damage Numbers',
    'settings.showFps': 'Show FPS Counter',
    'settings.colorblindMode': 'Colorblind High-Contrast Palette',
    'settings.language': 'Language',
    'settings.autoCollect': 'Auto-Collect Grain & Iron',
    'settings.exportSaveFile': 'Export Save File (.json)',
    'settings.importSaveFile': 'Import Save File (.json)',
    'settings.backupCode': 'Cross-Device Backup Code',
    'settings.exportBackupCode': 'Copy Code',
    'settings.importBackupCode': 'Restore Code',
    'settings.backupPlaceholder': 'Paste SGTD1: backup code here...',
    'settings.resetSave': 'Reset Save Profile',
    'settings.resetConfirm': 'Clear all campaign stars, relics, and achievements? This cannot be undone.',
    'settings.steamCloudDir': 'Steam Auto-Cloud Save Path',
    'settings.creditsTitle': 'Sanguo Frontline TD',
    'settings.creditsStudio': 'Developed by Sanguo Frontline Studio',
    'settings.creditsTech': 'Engine: TypeScript · Canvas 2D · Tauri v2 · WebRTC P2P',
    'settings.creditsThanks': 'Thank you for commanding the Three Kingdoms frontlines!',
    'settings.close': 'Close',
    'settings.saveAndClose': 'Save & Close',

    // Pause Menu
    'pause.title': 'Battle Paused',
    'pause.resume': 'Resume Battle',
    'pause.restart': 'Restart Stage',
    'pause.settings': 'Settings',
    'pause.achievements': 'Achievements',
    'pause.retreat': 'Return to Lobby',
    'pause.exit': 'Exit to Desktop',

    // Achievements Hall
    'ach.title': 'Hall of Achievements',
    'ach.subtitle': '24 legendary Three Kingdoms honors synced with Steam',
    'ach.progress': 'Unlocked {unlocked} / {total} ({pct}%)',
    'ach.points': 'Honor Points: {earned} / {total}',
    'ach.filterAll': 'All',
    'ach.cat.campaign': 'Campaign',
    'ach.cat.tactics': 'Tactics',
    'ach.cat.development': 'Conquest & Intel',
    'ach.cat.siege': 'Historical Siege',
    'ach.cat.mastery': 'Mastery',
    'ach.rarity.bronze': 'Bronze',
    'ach.rarity.silver': 'Silver',
    'ach.rarity.gold': 'Gold',
    'ach.rarity.legendary': 'Legendary',
    'ach.unlocked': 'Unlocked',
    'ach.locked': 'Locked',
    'ach.secret': 'Hidden Stratagem',
    'ach.toastHeader': 'Achievement Unlocked',

    // Victory / Defeat Modal
    'result.victory': 'Glorious Victory',
    'result.defeat': 'Tactical Defeat',
    'result.kills': 'Enemies Slain',
    'result.reactions': 'Elemental Combos',
    'result.combos': 'Hero Ultimates',
    'result.clearTime': 'Clear Time',
    'result.lootTitle': 'Battle Spoils',
    'result.mvp': 'Battle MVP',
    'result.nextStage': 'Next Stage',
    'result.retry': 'Play Again',
    'result.backLobby': 'Return to Lobby',

    // Troop Quick-Command & Formations
    'tactics.formationTitle': 'Ancient Formations',
    'tactics.formation.crane': 'Crane Wing',
    'tactics.formation.fish': 'Fish Scale',
    'tactics.formation.arrow': 'Arrowhead',
    'tactics.formation.square': 'Iron Square',
    'tactics.quickCmdTitle': 'Quick Troop Orders',
    'tactics.cmdCharge': 'All-Out Charge',
    'tactics.cmdHold': 'Hold the Line',
    'tactics.cmdRally': 'Rally Banner',
    'tactics.cmdScout': 'Dispatch Scout',
    'tactics.warMap': 'Tactical War Map',

    // v3.1 Procedural Historical War Maps (Development Mode)
    'lobby.devMapLabel': 'Historical War Map',
    'lobby.devMapRandom': 'Random Every Match',
    'lobby.devMapReroll': 'Reroll Map',
    'lobby.devMapHint': 'Generates a unique non-rectangular historical battlefield each match',
    'hud.mapSeed': 'Seed #{seed}',
    'hud.warMapTerrain': 'War Map',
    'hud.mapArchetype': 'Theater: {name}',
    'hud.outpostPoint': 'Strategic Choke',
    'hud.bridgeCrossing': 'River Bridge',
    'hud.voidCliff': 'Sheer Cliff',
    'hud.voidDeepWater': 'Deep River',
    'hud.voidRavine': 'Forested Ravine',
    'devMap.random': 'Random War Map',
    'devMap.jiange_gorge': 'Jiange Hourglass Gorge',
    'devMap.guandu_bend': 'Guandu River Bend',
    'devMap.qishan_ridge': 'Qishan Twin Passes',
    'devMap.hanzhong_basin': 'Hanzhong Slanted Valley',
    'devMap.chibi_shoals': 'Chibi River Archipelago',
    'devMap.yiling_forests': 'Yiling Serpentine Ravines',

    // v3.2 True 2D RTS Exploration, Unknown Enemy Spawn & Unified Army Orders
    'hud.enemyBaseUnknown': '❓ Enemy Unknown · Scout Fog',
    'hud.enemyBaseFound': '🎯 Enemy Found: {corner}',
    'spawn.nw': 'Northwest',
    'spawn.ne': 'Northeast',
    'spawn.sw': 'Southwest',
    'spawn.se': 'Southeast',
    'spawn.w': 'West',
    'spawn.e': 'East',
    'rts.selectAllArmy': 'Select All Army',
    'rts.attackMove': 'Attack-Move',
    'rts.holdPosition': 'Hold Position',
    'rts.defendBase': 'Defend Base',
    'rts.attackEnemyBase': 'Assault Enemy Base',
    'rts.mixedSquadCount': '{heroes}H + {soldiers}T Selected',
    'rts.tapTargetHint': 'Click or tap any map point or enemy to issue march/attack orders',
    'rts.buildZoneHint': 'Build within command radius of your Citadel or captured Outposts',

    // v3.3 Symmetric Fog-of-War Mutual Recon Status
    'recon.hidden': '🛡 Base Hidden',
    'recon.hiddenTip': 'Enemy has not found your citadel yet. Intercept enemy scouts with Guard Hounds to stay concealed!',
    'recon.scoutSpotted': '👁 Enemy Scout Near!',
    'recon.discovered': '⚠ Base Exposed',
    'recon.mustering': '⚔ Enemy Mustering ({sec}s)',
    'recon.gracePeace': '🌾 Opening Dev',

    // v3.4 Impassable Sea Coastlines, Barracks Engineer Prerequisite & Class Selection Hotkeys
    'hud.voidDeepSea': '🌊 Vast Ocean — Impassable Sea Barrier',
    'hud.voidDeepSeaShort': 'Vast Ocean',
    'barracks.needForUpgrade': 'Build a Marching Barracks first to train Engineer Soldiers',
    'barracks.engineerReady': 'Marching Barracks built! First Engineer Soldier deployed',
    'barracks.allDestroyed': 'All Barracks destroyed — rebuild to restore Engineer upgrades',
    'rts.selectCavalry': 'Alt+1 Select Cavalry',
    'rts.selectInfantry': 'Alt+2 Select Infantry',
    'rts.selectRanged': 'Alt+3 Select Ranged',
    'rts.selectHeroes': 'Alt+4 Select Heroes',
    'rts.selectAllField': 'Ctrl+A Select All Field Army',

    // v3.5 Grand Strategy: Territory Granary Cap, Sovereign Capture, Counter-Recon & All-Mode RTS
    'granaryCap.badge': 'Granaries {current}/{max}',
    'granaryCap.reached': '🌾 Granary cap reached ({current}/{max})! Capture territory outposts to expand (+1 each)',
    'granaryCap.expanded': '🚩 Territory expanded! Granary cap raised to {max} (Base {base} + Territory +{bonus})',
    'granaryCap.lost': '⚠ Territory outpost lost — granary cap reduced to {max}',
    'granaryCap.tooltip': 'Base cap {base} + Captured territories {captured}/{total} (+1 granary cap per stronghold)',
    'sovereign.title': 'Capture the Sovereign',
    'sovereign.playerLord': 'Allied Sovereign',
    'sovereign.enemyLord': 'Enemy Sovereign',
    'sovereign.statusGuarded': 'Guarded',
    'sovereign.statusVulnerable': 'Exposed — Capturable',
    'sovereign.statusCapturing': 'Capturing Sovereign {pct}%',
    'sovereign.statusCaptured': 'Sovereign Captured',
    'sovereign.playerDanger': '🚨 Sovereign in danger! Recall troops immediately to protect your lord!',
    'sovereign.enemyRescue': '🛡 Enemy Sovereign attacked — rival troops rushing back to rescue!',
    'sovereign.captureVictory': '👑 Enemy Sovereign captured! Decisive grand victory!',
    'sovereign.captureDefeat': '💀 Our Sovereign was captured — army routed!',
    'counterRecon.title': 'Counter-Recon Defense',
    'counterRecon.hounds': 'Guard Hounds: {player} · Enemy Hounds: {enemy}',
    'counterRecon.watchtowerReveal': '🔥 Watchtower beacon revealed a stealth enemy scout!',
    'counterRecon.interceptBounty': '🐕 Enemy scout intercepted! Bounty +{grain} Grain · +{iron} Iron',
    'counterRecon.enemyIntercept': '⚠ Our scout was intercepted by enemy Guard Hounds!',
    'counterRecon.dogDeployTip': 'Deploy Guard Hounds to patrol your camp, sniff stealth spies, and intercept enemy scouts',
    'rts.allModeTitle': 'All-Mode Mouse & Keyboard RTS Controls',
    'rts.allModeHint': 'All Modes: Drag-Select · Ctrl+A All · Alt+1-4 Class · Right-Click Attack/Defend · G Hold · Shift+D Defend · K Assault',
    'rts.zoomFloorHint': 'Camera zoom stays within a comfortable tactical range',

    // v3.6 Destructible Bridges & Flying Sky War Kites
    'bridge.title': 'Strategic Bridge',
    'bridge.intact': '🌉 Intact',
    'bridge.damaged': '⚠ Damaged',
    'bridge.destroyed': '🔥 Destroyed — Impassable',
    'bridge.repairing': '🔨 Repairing {pct}%',
    'bridge.collapseToast': '🌉 {name} collapsed! Ground routes severed — send Engineers to repair or fly War Kites across!',
    'bridge.repairedToast': '🔨 {name} repaired and reopened for crossing!',
    'bridge.needEngineer': '⛺ Build a Marching Barracks first to dispatch Engineer Soldiers for bridge repair!',
    'bridge.repairBtn': '🔨 Repair Bridge ({grain}G/{iron}I)',
    'bridge.attackBtn': '🔥 Focus-Fire Destroy Bridge',
    'skyKite.name': '🦅 Sky War Kite',
    'skyKite.shortName': 'War Kite',
    'skyKite.cap': '🦅 War Kites {current}/{max}',
    'skyKite.capFull': '🦅 Sky War Kite wing at max capacity ({current}/{max})!',
    'skyKite.techGate': '🔒 Requires Marching Barracks + Iron Foundry to unlock Sky War Kites',
    'skyKite.desc': 'Aerial fire-kite soaring over rivers, cliffs & broken bridges; countered by Arrow Towers and ranged archers',
    'skyKite.antiAirHint': '🏹 Arrow Towers, archers & ranged heroes deal anti-air volley damage to Sky War Kites',
    'skyKite.selectHotkey': 'Alt+5 Select Sky War Kites',
    'skyKite.launchToast': '🦅 Sky War Kite launched — soaring over rivers, cliffs & broken bridges!',

    // v3.6 / v3.7 Asymmetric Mandates & 3-Faction Diplomacy
    'mandate.title': 'Imperial Mandate',
    'mandate.random': '🎲 Random Mandate',
    'mandate.peacekeeper': '🕊 Peacekeeper',
    'mandate.peacekeeperDesc': 'Maintain 600s of cumulative peace + at least 1 alliance/trade pact until the 10:00 decree unlocks',
    'mandate.conqueror': '⚔ Conqueror',
    'mandate.conquerorDesc': 'Capture and hold 5 strategic strongholds until the 10:00 imperial decree unlocks',
    'mandate.prosperity': '🏘 Grand Prosperity',
    'mandate.prosperityDesc': 'Reach 100 realm population with active trade synergy and hold until the 10:00 decree unlocks',
    'mandate.sovereign_hunt': '👑 Sovereign Hunt',
    'mandate.sovereign_huntDesc': 'Capture the Enemy Sovereign after 10:00 unlocks; early breaches earn bounties & weaken royal guards',
    'mandate.progress': 'Mandate: {current}/{target} ({pct}%)',
    'mandate.completed': '🏆 Mandate [{name}] fulfilled! Grand victory achieved!',
    'mandate.minTimeLock': '⏳ Victory Lock ({time} left)',
    'mandate.victoryUnlocked': '🏆 10:00 Imperial Lock Lifted! Fulfill Mandate or capture Sovereign to win!',
    'mandate.phaseLabel': 'Phase {phase} · {name}',
    'mandate.earlyBreachBounty': '💥 Early Sovereign Breach! Seized +{grain}G / +{iron}I / +{coins}C bounty & weakened enemy guards!',
    'diplomacy.title': 'Diplomacy',
    'diplomacy.war': '⚔ At War',
    'diplomacy.neutral': '⚖ Neutral',
    'diplomacy.truce': '🕊 Truce ({sec}s)',
    'diplomacy.allied': '🤝 Allied',
    'diplomacy.giftBtn': '🌾 Send Grain Gift (-{grain}G / +{goodwill} Rep)',
    'diplomacy.truceBtn': '🕊 Negotiate Truce (-{coins}C / {sec}s)',
    'diplomacy.allyBtn': '🤝 Forge Alliance (Req {min} Rep)',
    'diplomacy.warBtn': '🔥 Declare War',
    'diplomacy.allyFormed': '🤝 Alliance forged with {name}! Shared vision and mutual defense!',
    'diplomacy.truceSigned': '🕊 Truce signed with {name} for {sec}s!',
    'diplomacy.warDeclared': '🔥 War drums sound — war declared on {name}!',
    'diplomacy.factionWei': 'Wei Dominion',
    'diplomacy.factionWu': 'Wu Vanguard',
    'diplomacy.factionPlayer': 'Allied Realm',
    'diplomacy.population': 'Pop {pop}/{cap}',

    // v3.6.1 Custom Player Sovereign / Lord Name
    'lordName.label': 'Lord Name',
    'lordName.placeholder': 'Enter custom lord name (max 12 chars)',
    'lordName.savedToast': '👑 Sovereign name updated to [{name}]!',
    'lordName.defaultName': 'Warlord',
    'lordName.randomBtn': '🎲 Random Title',

    // v3.7 Opening Victory Charter, Faction Dependencies, Elimination Defeat & World Events
    'charter.title': '📜 Imperial Victory Charter',
    'charter.subtitle': 'Opening briefing: Mandates, faction dependencies & 10-min victory lock',
    'charter.yourMandate': 'Your Imperial Mandate',
    'charter.minTimeRule': '⏳ Imperial Lock: Victory unlocks only after 10:00 (600s) of battle',
    'charter.dependenciesTitle': '🔗 Inter-Faction Dependencies',
    'charter.defeatRulesTitle': '💀 Defeat & Elimination Rules',
    'charter.confirmBtn': '⚔ Accept Charter & Begin',
    'charter.reopenBtn': '📜 Charter',
    'dependency.title': 'Faction Dependencies',
    'dependency.active': '✅ Active',
    'dependency.inactive': '⏸ Inactive',
    'dependency.tradeSynergy': '🌾 Trade Synergy',
    'dependency.coalitionBuffer': '🛡 Coalition Buffer',
    'dependency.rivalClash': '⚔ Rival Clash',
    'dependency.allianceRequired': 'Requires at least 1 truce or alliance to complete Mandate',
    'defeat.eliminated': '💀 Realm Eliminated · Total Defeat',
    'defeat.eliminatedDetail': 'Your Citadel fell and all strongholds, heroes & troops were wiped out!',
    'defeat.rivalEliminated': '🔥 Rival faction completely eliminated — Citadel & forces annihilated!',
    'worldEvent.banner': '⚡ World Event · {title}',
    'worldEvent.timer': 'Choose within {sec}s',
    'worldEvent.chosenToast': '📜 Event choice applied: [{event}] — {option}',
    'worldEvent.expiredToast': '⏳ World event [{event}] expired',

    // v3.8.0 Core Loop Alignment, Boss Gate, Star Breakdown, Unlock Funnel & First-Hour Polish
    'campaign.bossGateLock': '🛡 Enemy Camp Locked at 20% HP · Slay [{boss}] First!',
    'campaign.bossGateBroken': '⚔ [{boss}] Slain! Enemy Camp barrier shattered!',
    'stars.title': 'Stage Star Breakdown',
    'stars.citadelCheck': 'Allied Citadel HP ≥ 80% (Current {pct}%)',
    'stars.bossCheck': 'Slay Stage Boss [{boss}]',
    'stars.siegeCapHint': '⚡ Tactical Camp Rush Victory (Boss [{boss}] unslain — capped at ★★)',
    'stars.perfectThree': '🏆 Flawless 3★! Citadel secure & Stage Boss slain!',
    'unlock.lockedBadge': '🔒 Locked',
    'unlock.unlockedToast': '🔓 Stage Unlocked: [{name}] is now ready!',
    'unlock.trialReady': '🔥 Warlord Trial Unlocked! 4-Boss Gauntlet with 2x Relic Drops!',
    'trialBrief.title': '🔥 Warlord Trial · Pre-Battle Brief',
    'trialBrief.rule1': 'All 12 Heroes unlocked at max tech against 4 consecutive Warlord Bosses',
    'trialBrief.rule2': '2x Divine Relic drop rate · Set your fastest clear time & best score',
    'trialBrief.startBtn': '⚔ Start Trial',
    'reco.continueBtn': '▶ Continue',
    'reco.replayLast': '↺ Replay Last: {name}',
    'reco.postCampaignTitle': '🏆 Chibi Conquered · Next Frontiers!',
    'reco.postCampaignSub': 'Main campaign conquered! Try 2D Grand Conquest, Endless Survival, or Warlord Trial!',
    'reco.goDev': '🗺 2D Grand Conquest',
    'reco.goEndless': '🔥 Endless Survival',
    'reco.goTrial': '⚔ Warlord Trial',
    'deployHold.label': '🛡 Deploy in Hold',
    'deployHold.hint': 'Newly deployed heroes default to Hold stance to anchor the frontline',
    'deployHold.banner': '⏸ Pre-Battle Freeze · Place your first building or tap Start Battle',
    'deployHold.startBtn': '⚔ Start Battle',
    'deployHold.started': '⚔ War drums sound! Opening line ready — enemy vanguard advancing!',

    // Error Recovery Overlay
    'error.title': 'Battle Engine Interrupted',
    'error.desc': 'Your save profile and progress are safely preserved. Reload or return to the lobby.',
    'error.details': 'Diagnostics',
    'error.reload': 'Safe Reload',
    'error.backLobby': 'Return to Lobby',
    'error.copyLog': 'Copy Diagnostics',
    'error.copied': 'Diagnostics Copied'
  }
};

const localeListeners = new Set<(loc: Locale) => void>();

export function getLocale(): Locale {
  return saveStore.getDisplaySettings().language === 'en-US' ? 'en-US' : 'zh-CN';
}

export function onLocaleChange(fn: (loc: Locale) => void): () => void {
  localeListeners.add(fn);
  return () => {
    localeListeners.delete(fn);
  };
}

export function setLocale(loc: Locale): Locale {
  const normalized: Locale = loc === 'en-US' ? 'en-US' : 'zh-CN';
  saveStore.saveDisplaySettings({ language: normalized });
  if (typeof document !== 'undefined') {
    document.documentElement.lang = normalized;
    applyI18nToDocument(document);
  }
  for (const fn of localeListeners) {
    try {
      fn(normalized);
    } catch {
      // Isolate listener errors
    }
  }
  return normalized;
}

export function t(key: string, vars?: Record<string, string | number>): string {
  const loc = getLocale();
  const template = DICTIONARY[loc][key] ?? DICTIONARY['zh-CN'][key] ?? key;
  if (!vars) return template;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, varName: string) => {
    const val = vars[varName];
    return val !== undefined ? String(val) : match;
  });
}

function setElementTextPreservingSpans(el: Element, text: string): void {
  if (el.childElementCount === 0) {
    el.textContent = text;
    return;
  }

  // Prefer an explicit dedicated text slot if present
  for (let i = 0; i < el.children.length; i++) {
    const child = el.children[i];
    if (child.hasAttribute('data-i18n-text')) {
      child.textContent = text;
      return;
    }
  }

  // Otherwise update the first meaningful direct text node without removing dynamic child elements
  for (let i = 0; i < el.childNodes.length; i++) {
    const node = el.childNodes[i];
    if (node.nodeType === 3 && (node.nodeValue ?? '').trim().length > 0) {
      node.nodeValue = text;
      return;
    }
  }

  if (typeof document !== 'undefined') {
    el.insertBefore(document.createTextNode(text), el.firstChild);
  }
}

/**
 * Hydrates `[data-i18n]`, `[data-i18n-title]`, `[data-i18n-placeholder]`, and `[data-i18n-aria]`
 * attributes cleanly without clobbering dynamic child spans/badges.
 */
export function applyI18nToDocument(root?: ParentNode): void {
  const target: ParentNode | null =
    root ?? (typeof document !== 'undefined' ? document : null);
  if (!target) return;

  if (typeof document !== 'undefined' && target === document) {
    document.documentElement.lang = getLocale();
  }

  const textEls = target.querySelectorAll('[data-i18n]');
  for (let i = 0; i < textEls.length; i++) {
    const el = textEls[i];
    const key = el.getAttribute('data-i18n');
    if (key) {
      setElementTextPreservingSpans(el, t(key));
    }
  }

  const titleEls = target.querySelectorAll('[data-i18n-title]');
  for (let i = 0; i < titleEls.length; i++) {
    const el = titleEls[i];
    const key = el.getAttribute('data-i18n-title');
    if (key) {
      el.setAttribute('title', t(key));
    }
  }

  const placeholderEls = target.querySelectorAll('[data-i18n-placeholder]');
  for (let i = 0; i < placeholderEls.length; i++) {
    const el = placeholderEls[i];
    const key = el.getAttribute('data-i18n-placeholder');
    if (key) {
      el.setAttribute('placeholder', t(key));
    }
  }

  const ariaEls = target.querySelectorAll('[data-i18n-aria]');
  for (let i = 0; i < ariaEls.length; i++) {
    const el = ariaEls[i];
    const key = el.getAttribute('data-i18n-aria');
    if (key) {
      el.setAttribute('aria-label', t(key));
    }
  }
}

export { DICTIONARY as I18N_DICTIONARY };
