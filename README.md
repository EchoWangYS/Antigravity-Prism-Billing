# Antigravity Prism Billing

<p align="center">
  <strong>面向 Google Antigravity 的纯 CDP 零入侵效率增强套件</strong><br/>
  额度与成本监控 · 半年用量热力图 · 原生截图标注 · 常用提示词与对话导出 · 全界面汉化 · 主题与壁纸管理
</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0-blue.svg" alt="License: GPL-3.0" /></a>
  <img src="https://img.shields.io/badge/Version-v1.3.3-4f46e5.svg" alt="Version: v1.3.3" />
  <img src="https://img.shields.io/badge/Platform-Windows-0ea5e9.svg" alt="Platform: Windows" />
  <img src="https://img.shields.io/badge/Mode-Pure%20CDP%20%7C%20Zero%20ASAR%20Patch-10b981.svg" alt="Pure CDP" />
  <a href="#sponsor"><img src="https://img.shields.io/badge/%E5%BE%AE%E4%BF%A1%E8%B5%9E%E8%B5%8F-%E8%AF%B7%E4%BD%9C%E8%80%85%E5%96%9D%E6%9D%AF%E5%92%96%E5%95%A1-07c160.svg" alt="微信赞赏" /></a>
</p>

<p align="center">
  简体中文 | <a href="./README.en.md">English</a> | <a href="./CHANGELOG.md">更新日志</a> | <a href="#sponsor">微信赞赏</a>
</p>

---

> **项目说明与上游致谢**  
> 本项目基于开源项目 **[RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism)**（`v1.1.2`, **GPL-3.0**）进行二次开发与扩展，保留其零入侵 CDP 底座、汉化与光学主题能力，并新增账单成本核算、原生截图标注、提示词工坊、在线 4K 壁纸图库与可选窗景氛围模块；模型价值折算思路参考自 **[elviscjn-cjn/antigravity-context-viewer](https://github.com/elviscjn-cjn/antigravity-context-viewer)**（**MIT**）。  
> 本项目遵循 **GPL-3.0** 协议完全免费开源，非 Obsidian Prism 官方版本，与 Google LLC 无关。完整法律声明见 [`NOTICE`](./NOTICE) 与 [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)。

---

## 界面预览

<p align="center">
  <img src="./assets/previews/preview-billing.png" alt="顶栏磨砂额度账单大盘与 512K 实体液位试剂管" width="100%" />
</p>
<p align="center">
  <img src="./assets/previews/preview-studio.png" alt="常用提示词工具箱、在线 4K 壁纸图库与四季互动窗景特效" width="100%" />
</p>

## 功能总览

| 模块 | 核心实用能力 | 来源说明 |
| :--- | :--- | :--- |
| **额度监控与成本账单** | 底部 5h/7d 实时配额与 512K 上下文监控 + 顶栏人民币/美元消费大盘、半年热力图、预算预警与月报导出 | 底座遥测 + **本版新增** |
| **原生截图标注（Windows）** | 保留/隐藏窗口截图直插对话，支持多形状圈选、画笔/矩形马赛克、箭头、文字与高级调色板 | **本版新增**（纯 C# 源码） |
| **提示词与界面精简** | 可排序/编辑的常用提示词模板、一键导出当前对话为 Markdown、隐藏重复用量与广告栏开关 | **本版新增** |
| **零入侵架构与汉化** | 纯 CDP 挂载不修改 `app.asar`，官方更新无破坏，开箱提供完整中文界面与推理等级滑块 | 继承并优化自 Obsidian Prism |
| **主题、壁纸与可选氛围** | 光学毛玻璃主题、本地图片/视频壁纸 + 国内直连 4K 在线图库 + 可选低占用四季窗景特效 | 底座引擎 + **本版新增** |

---

## 核心功能详解

### 1. 实时额度监控与成本账单中心
- **底部实时状态条与 512K 上下文试剂管**（继承并优化自 Obsidian Prism）：在对话输入框底部（含新建对话页）实时显示当前会话上下文占用率、生成速度（`tok/s`）、缓存命中率，以及 Gemini 与 Claude / GPT 的 **5 小时 / 7 天剩余额度与重置倒计时**。
- **顶栏「额度价值与用量大盘」**（本版新增）：
  - **人民币（¥）/ 美元（$）实时折算**：内置主流模型公开 API 单价并区分缓存读取折扣，支持一键同步 `models.dev` 最新费率表。
  - **多周期统计与回本对比**：支持切换 **日均（附带平时中位数）/ 今日 / 7 天 / 30 天 / 全部**，展示缓存已省金额、自定义订阅月费回本倍数及按模型拆解明细。
  - **近半年每日用量热力图与防丢账本**：顶栏悬停可查看过去 26 周每天 Token 与折合金额，并独立增量归档至本地 `billing-ledger-history.json`，避免历史会话清理导致记录丢失。
  - **预算管理与月报导出**：支持设置月度预算进度条（超 80% 预警、超 100% 提醒），一键复制 Markdown 格式账单月报。

### 2. 原生高分屏截图标注工作台（Windows，本版新增）
- **双模式快速截取**：聊天输入框 `+` 号旁集成 `✂ ▾` 按钮，支持 **保留窗口截图（`Alt+Shift+A`）** 与 **隐藏窗口截图（`Alt+Shift+S`）**（严格仅最小化 Antigravity 自身进程窗口，不误伤浏览器或其他应用，完成后自动恢复前台）。
- **无损直插对话**：支持 Per-Monitor DPI 高分屏 1:1 截取，完成标注后一键插入当前对话并同步写入系统剪贴板。
- **完整实用标注工具**：
  - 矩形 / 圆形 / 圆角矩形 / 五角星 / 心形圈选（按住 `Shift` 锁定 1:1 比例）
  - 画笔涂抹与矩形打码双模式马赛克（三档颗粒度）
  - 箭头、自由画笔、序号标点（①②③）与内联文字标注（支持常用中英文字体及多档字号）
  - 常用色圆点 + 连续 HSV 色谱框 + 蜂窝六边形调色板，支持 `Ctrl+Z` / 右键撤销
- **源码透明**：源码为纯可读 C#（[`src/daemon/snip/prism-snip.cs`](./src/daemon/snip/prism-snip.cs)），安装时由 Windows 内置 `csc.exe` 本地编译，**仓库内不包含任何预编译 `.exe` 二进制文件**。

### 3. 提示词工作台、对话导出与界面精简（本版新增）
- **常用提示词模板（`⚡`）**：内置 6 套高频中文提示词（深度总结、代码审查、逐句润色、报错排查、对比表格、地道英译），支持上下调整顺序、编辑自带与自定义模板、一键恢复默认，点击直接插入输入框。
- **对话一键导出 Markdown**：快速将当前会话整理为结构化 `.md` 文件下载并同步复制到剪贴板。
- **可视化界面精简开关**：可在 `Prism 设置 -> 工作区` 或 `⚡` 面板中随时开关「顶栏账单胶囊」「隐藏模型菜单重复的『查看用量明细』」「隐藏『Upgrade to AI Ultra』推广栏」「输入框截图按钮」。

### 4. 纯 CDP 零入侵架构、全界面汉化与推理调节（继承并优化自 Obsidian Prism）
- **账号与客户端安全**：完全通过 Chrome DevTools Protocol（CDP）工作，**不修改 `app.asar`**、不破坏官方数字签名；Antigravity 自动更新后无需重打补丁，启动即可恢复。
- **全界面中文汉化**：覆盖主界面菜单、设置项与常用提示文本。
- **推理等级滑块（Effort Slider）**：在模型选择器内直接可视化调节推理深度，配合右侧 **Prism Dock** 控制中心集中管理全部外观、遥测与工作区设置（支持关键词检索）。

### 5. 主题、在线 4K 壁纸与可选氛围体验
- **光学主题与本地壁纸引擎**（继承自 Obsidian Prism，本版修复源码模式「选择媒体」原生弹窗）：支持明暗毛玻璃主题、本地图片与视频动态壁纸、模糊度/亮度/对比度调节及壁纸动态取色。
- **国内直连免 Key 在线 4K 图库**（本版新增）：内置 Bing 每日 4K、Bing 关键词搜索与 360 4K 分类壁纸，一键下载缓存至 `~/Pictures/Antigravity-Wallpapers/` 并直接应用。
- **可选氛围窗景与欢迎页互动（本版新增，默认关闭）**：
  - **四季氛围窗景**：在 `Prism 设置 -> 外观` 中可按需开启雨窗、冬雪、星夜或落樱 4 套轻量画布与纯 Web Audio 合成环境音效（30fps 限帧、边缘留白护眼、切窗自动暂停 0% CPU），支持克制的细节互动——点击雨窗浮现雾气猫爪印、点击避让按钮的底部厚积雪可踩出脚印并响起踩雪声、点中星星可化作流星划过、点击花瓣可轻弹翻飞。
  - **欢迎页星光小猫**：新建对话欢迎卡片内置可随鼠标追踪眼神、支持点击与拖拽 Q 弹互动的星光小猫，搭配 24 句可点击切换的诗意短句，并支持自定义替换为本地 GIF / WebP 动图。

---

## 快速安装

> **运行环境**：Windows 10 / 11，已安装 Google Antigravity 客户端（可直接使用 Antigravity 自带的 `agy-node`，无需单独安装 Node.js；或使用系统 Node.js >= 22）。

```powershell
# 1. 克隆或下载仓库源码并进入目录
git clone https://github.com/EchoWangYS/Antigravity-Prism-Billing.git
cd Antigravity-Prism-Billing

# 2. 一键安装并热启动（自动同步插件、本地编译截图工具并挂载当前窗口）
# 方式 A：使用系统 Node.js
node tools/install-plugin.cjs

# 方式 B：直接使用 Antigravity 自带 Node
& "$env:APPDATA\Antigravity\bin\agy-node.cmd" tools/install-plugin.cjs
```

> 若此前启动 Antigravity 时未开启 `--remote-debugging-port=0`，安装脚本会自动为桌面/开始菜单快捷方式补齐该参数，重启一次 Antigravity 即可长期自动生效。

### 常用维护命令

```powershell
# 查看守护进程与连接状态
node tools/install-plugin.cjs --status

# 完整卸载并还原
node tools/install-plugin.cjs --uninstall
```

---

<a id="sponsor"></a>

## 自愿支持

本项目遵循 **GPL-3.0** 协议永久免费开源，无任何功能限制或付费墙。如果这个工具提升了你的日常使用体验，欢迎在页面右上角顺手点一颗免费的 **Star** 支持，也可以通过下方微信赞赏码自愿请作者喝杯咖啡：

<p align="center">
  <img src="./assets/sponsor-wechat.jpg" alt="微信赞赏码" width="240" />
</p>

---

## 开源协议与致谢

- **开源协议**：[GNU General Public License v3.0 (`GPL-3.0-only`)](./LICENSE)
- **核心底座**：[RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism)（GPL-3.0）
- **账单参考**：[elviscjn-cjn/antigravity-context-viewer](https://github.com/elviscjn-cjn/antigravity-context-viewer)（MIT）
- 其余上游 MIT 组件声明详见 [`NOTICE`](./NOTICE) 与 [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)。
