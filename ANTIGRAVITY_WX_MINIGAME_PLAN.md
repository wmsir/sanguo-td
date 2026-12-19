# 《烽火三国：阵防奇谋》（v3.8.0）微信小游戏（纯 IAA 路线）重构与适配执行规范

用途：本文件置于 `wmsir/sanguo-td` 仓库根目录，作为分阶段执行规范，完成《烽火三国：阵防奇谋》（v3.8.0）向 **微信小游戏（纯 IAA 路线）** 的重构与适配。

---

## 1. 任务目标与硬性约束

### 核心目标
在不破坏现有 **Web / Tauri v2（桌面端）/ Capacitor 6（Android/iOS）/ Steam** 构建目标的前提下，新增独立的微信小游戏构建与运行目标（`build:wx` → `dist-wx/`），将现有重度跨端项目收窄并打磨为符合 **微信小游戏提审标准** 与 **视频号 CPS 传播规律** 的轻量化塔防产品。

### 硬性约束（所有阶段必须严格遵守）
1. **主体与变现路线**：个人开发者主体，纯 IAA（激励视频 + 插屏 + Banner）广告变现；严禁引入任何 IAP 虚拟支付、充值商城、首充礼包或需要版号的付费道具接口。
2. **政策对齐（2026-12-16 生效）**：适配微信小游戏视频号 CPS 新政（有效期至 2027-06-30）：
   - IAA 短视频创作者分成 55%（整体 70%），新增回流流水分成 25%；
   - 代码层面预留启动参数读取（`wx.getLaunchOptionsSync()` / `wx.onShow()`）以支持带参直达高光关卡/残局挑战，便于后台配置创作者回流分成后承接流量。
3. **包体红线**：微信小游戏 **主包体积 ≤ 4MB**（建议控制在 3.2MB 以内留出安全余量），总包（含分包）≤ 30MB；非首包必需的高码率语音、RTS 发展争霸地图、历史攻城剧本必须拆入 `subpackages` 或按需远程加载。
4. **运行环境限制**：微信小游戏运行环境 **无原生浏览器 DOM**（无 `document`、`window.addEventListener`、`HTMLElement`、`localStorage`）、**无原生 WebRTC**（必须剥离 `peerjs` 出主包）、音频受 `wx.createWebAudioContext()` / `wx.createInnerAudioContext()` 限制。
5. **非破坏性原则**：
   - 严禁删除或破坏现有 `index.html`、`mobile.html`、`src-tauri/`、`capacitor.config.json`、`steam/` 及已有构建脚本。
   - 每完成一个独立子任务，必须通过 `npm run typecheck` 和 `npm test`（`node scripts/test-engine.mjs`），不得引入编译或回归错误。

---

## 2. 分阶段可执行清单

### Phase 1 (P0)：微信小游戏无 DOM 适配层与构建配置
目标：让核心 5 路阵防模式在微信开发者工具中零报错启动、可竖屏单手操作、主包 ≤ 4MB。
- [x] 1.1 创建平台抽象接口（`src/platform/envTypes.ts`、`src/platform/env.ts`、`src/platform/env.wx.ts`）
- [x] 1.2 改造 `src/engine/storage.ts`、`src/engine/game.ts`（localStorage 读写）与 `src/engine/audio.ts`
- [x] 1.3 解耦 `src/render/canvasRenderer.ts` 的音频直接依赖，并改造离屏 Canvas 与图片创建
- [x] 1.4 隔离 `peerjs`（`src/net/p2p.wx.ts`）与桌面/DOM 专用模块（`src/platform/steamBridge.wx.ts`）
- [x] 1.5 建立微信小游戏入口与配置文件（`src/wx/main.ts`、`src/wx/wxCanvasHud.ts`、`wx/game.json`、`wx/project.config.json`、`wx/game.js`）
- [x] 1.6 竖屏触控安全区适配与首包收窄构建脚本（`vite.config.wx.ts`、`scripts/build-wx.mjs`、`package.json` `build:wx`）

### Phase 2 (P0)：IAA 激励视频与广告位埋点模块
- [x] 2.1 实现统一广告管理模块 `src/platform/wxAdManager.ts`（Mock + WeChat 双模式）
- [x] 2.2 接入 5 个核心激励视频埋点（`REVIVE` / `SPEED_3X` / `REFRESH_HERO` / `FREE_ULTIMATE` / `DOUBLE_REWARD`）
- [x] 2.3 接入插屏（冷却 ≥ 90 秒、前 2 局不弹）与 Banner 克制策略
- [x] 2.4 接入 CPS 启动与回流参数解析（`src/platform/wxBridge.ts`）与 `trackEvent` 钩子
- [x] 2.5 隐私协议与合规文案预检

### Phase 3 (P1)：视频号 CPS 15 秒爆爽钩子与 Juicy 反馈强化
- [x] 3.1 强化打击感与战斗视觉反馈（受击白闪、分级震屏、短促顿帧、暴击/破甲飘字）
- [x] 3.2 优化首局节奏与 15 秒高光节点（前 2 关开局 5 秒内首波交火、合体横幅与提示）
- [x] 3.3 极速重开（0.5 秒一键原地重开）与低挫败流程
- [x] 3.4 视频号/达人二创“残局试炼”与 `wx.shareAppMessage()` 动态分享战报卡片

### Phase 4 (P2)：技术债拆分与分包优化
- [x] 4.1 渐进式拆分 `src/engine/game.ts`（`settlement.ts` / `waveSpawner.ts` / `projectilePool.ts`）及抽取 `src/hud/viewModel.ts`
- [x] 4.2 粒子与投射物对象池优化（`VfxPool` + `ProjectilePool` O(1) 复用与零每发 `Set` 分配）
- [x] 4.3 分包配置（`subpackages`：`pkg_extra_modes`、`pkg_voices`）与资源压缩
- [x] 4.4 文档与仓库元数据同步（12 位名将口径 + README 微信构建说明）

---

## 3. 验收标准与本地测试清单
- `npm run typecheck` 零 TS 报错
- `npm test`（`scripts/test-engine.mjs`）全部断言通过
- `npm run build`（Web 端）构建成功且不受影响
- `npm run build:wx` 输出至 `dist-wx/` 且无 `peerjs` / `document.` / `window.localStorage` 残留
- `dist-wx/` 主包总大小 ≤ 4MB（建议 ≤ 3.2MB）
