# ⚔️ 烽火三国：阵防奇谋 (Sanguo Frontline TD)

一款融合 **植物大战僵尸分路阵地 × 红色警戒双资源城防反推 × 写实 2.5D 三国名将与元素合体技** 的全端策略塔防游戏，采用 **单分支双目录 Monorepo 架构（PC 端游 / 浏览器大屏 RTS 版 + 手机触控专属版）**，支持 **Windows / macOS / Web / Android / iOS 五端一键发版** 及 **PC 与手机跨端 WebRTC P2P 实时 1v1 联机**！

> 🖥 **在线畅玩 · PC / 浏览器大屏 RTS 版**：[https://wmsir.github.io/sanguo-td/](https://wmsir.github.io/sanguo-td/)  
> 📱 **在线畅玩 · 手机触控专属版**：[https://wmsir.github.io/sanguo-td/mobile.html](https://wmsir.github.io/sanguo-td/mobile.html)  
> 📦 **五端安装包下载**：前往本仓库 [Releases](../../releases) 下载 **Windows 安装包/便携版**、**macOS DMG**、**Android APK**、**iOS IPA** 或 **全端离线 Web ZIP**。

---

## 🏗️ 单分支双目录全端架构 (`main`)

仓库在单一 `main` 分支中同时维护 **桌面端** 与 **移动端** 两套专属交互前端，共享 100% 核心战斗引擎、12 名将/建筑数据、渲染器、美术资源与 WebRTC P2P 协议，彻底杜绝分支漂移：

```text
sanguo-td/
├── index.html             # PC 端游 & 浏览器大屏 RTS 入口
├── mobile.html            # 手机横屏触控专属入口
├── src/
│   ├── desktop/           # PC 端专属：红警右侧指挥栏、鼠标滚轮缩放、左键拉框多选编队、悬停卡片、Tab DPS 统计
│   ├── mobile/            # 手机端专属：拇指优先布局、54px 防遮挡拖拽、滑屏收粮、自动前线跟焦、就近操作胶囊、省电模式
│   ├── engine/            # 100% 共享战斗核心引擎、PvP 联机协议、音效与存档
│   ├── data/              # 100% 共享 12 位三国名将、6 类城防建筑、8 大合体技与战役配置
│   ├── render/            # 100% 共享 2.5D 战场渲染、四肢奔腾战马动画、战术雷达
│   └── net/               # 100% 共享 WebRTC P2P 直连（PC 与手机共用 SG-XXXX 房间互通）
├── src-tauri/             # Tauri v2 原生桌面端壳（Windows NSIS/Portable + macOS arm64 DMG）
├── capacitor.config.json  # Capacitor 原生移动端打包配置（webDir: dist-mobile）
└── public/                # 100% 共享写实美术资源、PWA Manifest 与全端图标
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

## ✨ 核心玩法亮点

### 1. PC 端游大屏红警体验 × 手机端拇指触控体验
- **PC 端游 & 浏览器大屏 (`index.html`)**：
  - **经典红警右侧战术指挥栏**：顶部高精度大尺寸实时雷达（含「家 / 前线 / 敌营」快切）、双列建造/名将/奇袭生产面板、统帅技能、全军姿态、合体羁绊矩阵与可滚动**实时战报**，左侧释放超过 80% 视野给 15 列超宽全景战场！
  - **深度 RTS 键鼠操控**：鼠标滚轮无级缩放（`0.82x` 全局俯瞰 ↔ `1.25x` 英雄特写）、**左键拉框多选名将** + `F1–F3` 编队控制（`Shift+F1–F3` 存编队）、右键/中键拖屏、`A/D` 或 `←/→` 滚屏、全单位鼠标悬停属性卡、`Tab` 一键开启**实时名将 DPS 战报统计**！
- **手机触控专属版 (`mobile.html`)**：
  - **拇指人体工学操控**：拖拽兵种/名将卡片上移 `54px` 防手指遮挡预览、滑屏一键扫收粮草与军需宝箱、点击场上英雄/建筑就近弹出快捷操作胶囊（切姿态/大招/换位/升级/修理/拆除）。
  - **小屏清晰视野**：紧凑顶部资源条 + 右上角迷你雷达 + **`🎥 自动跟焦`** 智能追踪前线交战区（手动拖屏后自动暂停并平滑恢复），以及手机省电降粒子模式。

### 2. 红警 5×15 超宽滚屏大战场 × 中线据点争夺 × 统帅指令
- **5×15 超宽战线（1920×560 逻辑世界）**：涵盖汉军主城、前线渡口、中央油草埋伏区与敌方大营；中线 2 座**烽火据点**占领后持续产出 `+4 粮/s + 1.5 铁/s`，击杀 Boss 或定时空投**军需宝箱**赢取资源或 `+22% 合体战意`。
- **统帅战术指令**：**🔥 炮火齐射（E）** 3×3 烈焰轰炸并引燃油草、**🥁 急援先锋（R）** 空降 2 名汉军精锐并范围回血、**📍 武将移形换位（M）** 0 消耗自由换位。
- **双资源与科技树（T1 → T2 → T3）**：**粮草 🌾** + **铁矿 ⚒**，6 类城防建筑（粮仓、工坊、拒马、箭塔、行军兵营、霹雳抛石车），**1x / 2x / 3x 倍速** 与风险奖赏 **⚡ 提前召波**。

### 3. 🌐 跨端多人联机（WebRTC P2P）× 1v1 人机对抗 × ♾ 无尽守关
- **PC × 手机跨端直连**：点击「🌐 多人联机 / 1v1对战」生成 6 位房间号（`SG-XXXX`），Windows / macOS / 浏览器 / Android / iOS 玩家可无缝跨端实时 1v1 对战，含 6 种派兵奇袭卡、6 项快捷战吼与统帅炮火跨屏同步。
- **1v1 人机红警对决**：离线单人挑战「标准 · 魏武都督 AI」或「困难 · 霸主曹操 AI」。
- **♾ 无尽烽火 · 极限守关**：全 12 名将解锁，无限递增波次、每波三选一奇谋献策、每 3 波强敌 Boss 压境，永久记录最高波次。

### 4. 十二位写实三国名将 × 五大元素反应 × 八大合体技
- **蜀汉**：**刘备** · **关羽** · **张飞** · **诸葛亮** · **赵云**（白龙驹奔马动画） · **黄忠**（8.5 格超远狙杀）
- **东吴**：**周瑜** · **孙尚香**（流金乾坤圈连环弹射挂雷）
- **曹魏 & 群雄**：**曹操** · **郭嘉** · **吕布**（赤兔马奔马动画） · **貂蝉**（闭月【魅惑】控场与怒气光环）
- **元素反应 & 八大合体技**：`风+火→烈焰燎原`、`水+雷→感电连锁`、`水+火→滚烫蒸汽`、`风+雷→雷暴聚怪`、`破甲+突击→斩将破阵`，以及桃园结义、火烧赤壁、水淹七军、龙胆奇谋、魏武奇策、英雄美人、五虎上将、江东豪杰 8 大全屏合体技。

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

# 4. 全端完整校验（TS 类型检查 + 三目标构建 + 全资产与 Tauri/Capacitor 配置校验）
npm run verify

# 5. 本地启动或打包原生 PC 桌面端（需本机安装 Rust 工具链）
npm run desktop:dev
npm run desktop:build
```

### 自动触发五端 GitHub Release（Win + macOS + Android + iOS + Web）
推送 `v*` 标签或在 GitHub Actions 手动触发 `Build & Release Sanguo TD` 工作流即可自动构建并发布全五端安装包：
```bash
git tag v2.0.0
git push origin v2.0.0
```
