# ⚔️ 烽火三国：阵防奇谋 (Sanguo Frontline TD)

一款融合 **植物大战僵尸分路阵地 × 红色警戒双资源城防反推 × 写实 2.5D 三国名将、河山地形克制与神兵军库养成** 的全端策略塔防游戏，采用 **单分支双目录 Monorepo 架构（PC 端游 / 浏览器大屏 RTS 版 + 手机触控专属版）**，支持 **Windows / macOS / Web / Android / iOS 五端一键发版** 及 **PC 与手机跨端 WebRTC P2P 实时 1v1 联机**！

> 🖥 **在线畅玩 · PC / 浏览器大屏 RTS 版**：[https://wmsir.github.io/sanguo-td/](https://wmsir.github.io/sanguo-td/)  
> 📱 **在线畅玩 · 手机触控专属版**：[https://wmsir.github.io/sanguo-td/mobile.html](https://wmsir.github.io/sanguo-td/mobile.html)  
> 📦 **五端安装包下载**：前往本仓库 [Releases](../../releases) 下载 **Windows 安装包/便携版**、**macOS DMG**、**Android APK**、**iOS IPA** 或 **全端离线 Web ZIP**。

---

## 🏗️ 单分支双目录全端架构 (`main`)

仓库在单一 `main` 分支中同时维护 **桌面端** 与 **移动端** 两套专属交互前端，共享 100% 核心战斗引擎、12 名将/神兵/建筑/地图数据、拟真动作渲染器、美术资源与 WebRTC P2P 协议，彻底杜绝分支漂移：

```text
sanguo-td/
├── index.html             # PC 端游 & 浏览器大屏 RTS 入口
├── mobile.html            # 手机横屏触控专属入口
├── src/
│   ├── desktop/           # PC 端专属：红警右侧指挥栏、鼠标滚轮缩放、左键拉框多选编队、悬停卡片、Tab DPS 统计、军库弹窗
│   ├── mobile/            # 手机端专属：拇指优先布局、54px 防遮挡拖拽、滑屏收粮、自动前线跟焦、就近操作胶囊、省电模式、手游军库
│   ├── engine/            # 100% 共享战斗核心引擎、四大模式、地形克制、自动战利品结算、PvP 联机协议与持久存档
│   ├── data/              # 100% 共享 12 位名将、12 件三国神兵、6 类建筑、4 套河山地图、8 大合体技与战役配置
│   ├── render/            # 100% 共享 2.5D 战场渲染、士兵摆腿持械攻击、四肢奔腾战马、攻城车轮转动、夯土底座与战术雷达
│   └── net/               # 100% 共享 WebRTC P2P 直连（PC 与手机共用 SG-XXXX 房间互通，自动同步地图与模式）
├── src-tauri/             # Tauri v2 原生桌面端壳（Windows NSIS/Portable + macOS arm64 DMG）
├── capacitor.config.json  # Capacitor 原生移动端打包配置（webDir: dist-mobile）
└── public/                # 100% 共享写实美术资源（含 4 套河山背景与山峰地形）、PWA Manifest 与全端图标
```

### 五大目标平台与构建产出

| 平台 | 技术栈 | 构建命令 | 构建目录 | Release 产物 |
| :--- | :--- | :--- | :--- | :--- |
| **Windows PC 端游** | Tauri v2 (WebView2) | `npm run build:desktop` + `tauri build` | `dist-desktop/` | `SanguoTD-Windows-x64-Setup-*.exe`<br>`SanguoTD-Windows-x64-Portable-*.zip` |
| **macOS PC 端游** | Tauri v2 (WKWebView) | `npm run build:desktop` + `tauri build` | `dist-desktop/` | `SanguoTD-macOS-arm64-*.dmg` |
| **Web 在线/离线版** | Vite 多页 + PWA | `npm run build` | `dist/` | `SanguoTD-Web-AllInOne-*.zip` + GitHub Pages (`/` & `/mobile.html`) |
| **Android 手机端** | Capacitor 6 (横屏锁定) | `npm run build:mobile` + `cap sync` | `dist-mobile/` | `SanguoTD-Android-Mobile-*.apk` |
| **iOS 手机端** | Capacitor 6 (arm64 横屏) | `npm run build:mobile` + `cap sync` | `dist-mobile/` | `SanguoTD-iOS-Mobile-*.ipa` |

---

## ✨ v2.1 核心玩法与视听亮点

### 1. 四大游戏模式（守塔 × 发展开荒 × 1v1 联机 × 无双试炼）
- **🛡 守塔战役 (`defense`)**：4 大经典三国战役（虎牢关、官渡、博望坡、赤壁）+ **♾ 无尽烽火守关** + **🔥 自由演武场**。
- **🌾 发展模式 (`development` · 支持 AI 对决 & 跨端 WebRTC P2P 联机)**：真正从零起步的红警发育体验！初始 `120 粮 / 20 铁` 经历三大时代推进：
  - **Ⅰ 拓荒开垦**：点击开垦 8 块荒地立刻获赠粮铁并转化为 **沃土良田（粮仓/工坊产出 +35%）**，前期仅有轻骑斥候骚扰。
  - **Ⅱ 招兵买马**：开垦荒地并升级主营科技解锁中线烽火据点争夺、名将登场与敌我摩擦。
  - **Ⅲ 攻城略地**：破除敌方大营 80% 铁壁护盾，全面解锁 `⚔ 派兵奇袭` 与大军总攻推平对手！
- **⚔ 极速 1v1 对战 (`pvp` · AI + PC↔手机跨端 P2P)**：6 位房间号（`SG-XXXX`）好友免后端直连，双端共用 6 种派兵奇袭卡、6 项战吼与炮火跨屏同步，并由房主自动同步所选河山地图与模式。
- **🔥 神兵无双试炼 (`trial`)**：全 12 名将开放的 3 波高爆率 Boss Rush 试炼，快速刷取铜钱、精铁与三国神兵！

### 2. 四大河山地图 × 兵种 × 武器 × 地形真实克制
- **四大河山战场**：**中原关隘 (`loess_pass`)** · **博望险谷 (`mountain_valley`)** · **赤壁江河 (`yangtze_river`)** · **河山拓荒 (`frontier_bastion`)**，可在发展/对战/试炼模式自由切换。
- **真实地形战术克制**：
  - **⛰ 崇山险峰 (`mountain`)**：敌军无法翻越只能绕行形成天然咽喉；仅远程名将与箭塔/抛石车可驻防山巅（射程 `+2.0`、伤害 `+20%`、免疫近战）。
  - **🌊 江水浅滩 (`water`)**：重创骑兵机动（骑兵与突击赵云/吕布涉水移速 `-65%`、攻速 `-45%`、攻击 `-40%`），冲车 `-45%` 移速；水/雷属性 `+30%` 伤害，普通火攻 `-25%`，但**周瑜火船顺水提速 +25% 且增伤 +25%**！
  - **🌾 干燥油草 (`grass_oil`)**：火攻伤害 `+35%` 并可被烈焰引燃，骑兵移速 `-20%`。
  - **🏔 制高点 (`highland`) & 平原 (`plain`)**：高地远程射程 `+1.8` / 增伤 `+20%`、近战减伤 `15%`；开阔平原骑兵冲锋移速 `+25%` / 伤害 `+20%`。

### 3. 12 件三国神兵军库 × 战利品自动结算入库
- **⚔ 三国神兵军库 (`#modal-armory`)**：内置 12 件标志性传世神兵（武器/甲胄/坐骑秘宝三大栏位，含青龙偃月刀·极、方天画戟·无双、七星宝刀、羽扇·八阵天机、亮银龙胆甲、仁德玉龙袍、凤凰鎏金铠、闭月霓裳羽衣、赤兔神驹印、的卢跃檀溪、孙子兵法·残卷、太平要术·风雷卷），穿戴后实时生效属性、7 大专属神兵特技与**战场品阶光环特效**！支持**全军/单将一键配装**与**180 铜钱随机锻造**。
- **🏆 战利品自动结算入库**：每局胜利或战败结算时，系统自动扫收战场上所有未拾取的粮包与军需物资箱，连同杀敌/破 Boss 赏金折算为持久国库**铜钱/精铁**并触发随机神兵掉落，在结算弹窗明细展示并可一键直达军库配装！

### 4. 城墙零重叠全景大沙盘 × 全单位拟真动作动画
- **城墙间距与地面底座优化**：逻辑世界扩展至 **2080×560**，左汉城墙与右敌营木栅彻底独立于 5×15 建造网格之外，杜绝建筑与城墙重叠；全部城防建筑配备 **2.5D 夯土阴影底座与柔和椭圆选中光环**，与战场黄土自然融合。
- **全兵种拟真动画**：步兵/精锐/弓手**摆腿行军、持械劈砍与张弓搭箭**、战马骑兵与突击赵云/吕布**四肢关节真实奔腾**、**攻城冲车与霹雳抛石车车轱辘随行进实时滚动**，以及战旗飘动、炊烟与火光微动效！

### 5. PC 端游大屏红警体验 × 手机端拇指触控体验
- **PC 端游 & 浏览器大屏 (`index.html`)**：经典红警右侧战术指挥栏（高精度雷达 + 双列建造/名将/奇袭面板 + 实时战报）、鼠标滚轮无级缩放（`0.82x–1.25x`）、左键拉框多选与 `F1–F3` 编队、右键/中键拖屏、全单位/地形悬停属性卡、`Tab` 实时名将 DPS 战报统计。
- **手机触控专属版 (`mobile.html`)**：紧凑顶部信息栏 + 右上角迷你雷达 + **`🎥 自动跟焦`** 智能前线追踪、拖拽卡牌上移 `54px` 拇指防遮挡预览、滑屏一键收粮/开宝箱、点击单位就近弹出快捷操作胶囊与省电降粒子模式。
- **十二位名将 × 五大元素反应 × 八大合体技**：刘备、关羽、张飞、诸葛亮、赵云、黄忠、周瑜、孙尚香、曹操、郭嘉、吕布、貂蝉，完整涵盖风火水雷破甲魅惑连携与 8 大全屏合体绝技。

---

## 🛠️ 本地开发、校验与发版

```bash
# 1. 安装依赖
npm install

# 2. 启动本地开发服务器
#    PC 端游版: http://localhost:5173/
#    手机触控版: http://localhost:5173/mobile.html
npm run dev

# 3. 分别构建各目标产物
npm run build          # 统一 Web 多页包 -> dist/ (index.html + mobile.html)
npm run build:desktop  # PC 端游专用包 -> dist-desktop/ (供 Tauri v2 打包)
npm run build:mobile   # 手机端专用包 -> dist-mobile/ (mobile.html 自动提升为 index.html，供 Capacitor 打包)

# 4. 全端完整校验（TS 类型检查 + 三目标构建 + v2.1 河山资产/双端钩子 + Tauri/Capacitor 配置校验）
npm run verify

# 5. 本地启动或打包原生 PC 桌面端（需本机安装 Rust 工具链）
npm run desktop:dev
npm run desktop:build
```

### 自动触发五端 GitHub Release（Win + macOS + Android + iOS + Web）
推送 `v*` 标签或在 GitHub Actions 手动触发 `Build & Release Sanguo TD` 工作流即可自动构建并发布全五端安装包：
```bash
git tag v2.1.0
git push origin v2.1.0
```
