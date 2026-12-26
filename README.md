# Antigravity Prism Billing

<p align="center">
  <strong>专为 Google Antigravity 打造的纯 CDP 零入侵效率、账单监控与沉浸式视觉增强套件</strong>
</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0-blue.svg" alt="License: GPL-3.0" /></a>
  <img src="https://img.shields.io/badge/Version-v1.3.3-6366f1.svg" alt="Version: v1.3.3" />
  <img src="https://img.shields.io/badge/Mode-Pure%20CDP%20%7C%20Zero%20app.asar%20Patch-10b981.svg" alt="Zero app.asar Patch" />
  <a href="https://afdian.com/a/echo_wys"><img src="https://img.shields.io/badge/%E7%88%B1%E5%8F%91%E7%94%B5-%E8%AF%B7%E4%BD%9C%E8%80%85%E5%96%9D%E6%9D%AF%E5%92%96%E5%95%A1-946ce6.svg" alt="爱发电支持" /></a>
</p>

<p align="center">
  简体中文 | <a href="./README.en.md">English</a> | <a href="./CHANGELOG.md">更新日志</a> | <a href="https://afdian.com/a/echo_wys">❤️ 爱发电支持</a>
</p>

---

> **开源致谢与衍生声明**
> 本项目是基于优秀开源项目 **[RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism)**（`v1.1.2`, **GPL-3.0**）进行深度功能扩展与界面重构的独立社区衍生版本，账单价格折算思路致敬 **[elviscjn-cjn/antigravity-context-viewer](https://github.com/elviscjn-cjn/antigravity-context-viewer)**（**MIT**）。
> 本项目遵循 **GPL-3.0** 协议完全免费开源，非 Obsidian Prism 官方发行版，亦与 Google LLC 无关。完整版权与第三方声明请参阅 [`NOTICE`](./NOTICE) 与 [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)。

---

## 核心特性

### 1. 纯 CDP 零入侵架构
- **不修改 `app.asar`**、不破坏官方客户端数字签名，软件自动更新后一键即恢复，账号使用安全合规。
- 完整继承 Obsidian Prism 的玻璃光学主题、512K 上下文试剂管、推理等级滑块与汉化能力。

### 2. 顶栏通透磨砂「额度价值与用量大盘」
- **实时人民币（¥）/ 美元（$）价值折算**：内置主流模型公开 API 费率，支持一键联网同步 `models.dev` 最新模型价格表。
- **日均 / 今日 / 近 7 天 / 近 30 天 / 全部多维度统计**：包含中位数日均、缓存命中率与缓存已省金额、订阅回本倍数对比。
- **近半年每日用量热力图**：支持悬停查看每天 Token 消耗与折合价值，并独立高水位归档至本地 `billing-ledger-history.json`，防止旧会话清理丢失历史记录。
- **月度预算进度条 & 一键导出月报**：支持自定义月预算（超 80% 预警、超 100% 提醒），一键复制 Markdown 账单月报表格。

### 3. 原生高分屏仿微信「截图标注工作台」（Windows）
- 聊天输入框 `+` 号右侧集成 **`✂ ▾`** 按钮，支持 **保留窗口截图（`Alt+Shift+A`）** 与 **隐藏窗口截图（`Alt+Shift+S`）**（自动最小化 Antigravity，截完自动恢复前台），一键直插对话并同步剪贴板。
- **现代圆角玻璃悬浮工具栏** + 上下文二级子胶囊：
  - **多形状圈选标注**：矩形 / 圆形 / 圆角 / 五角星 / 心形（按住 `Shift` 锁定 1:1 比例）
  - **马赛克双模式**：画笔涂抹（默认）+ 矩形打码，支持细/中/粗三档颗粒度
  - **箭头、自由画笔、序号标点（①②③）与内联文字标注（`T`）**：支持微软雅黑 / 黑体 / 宋体 / 楷体 / Consolas 与多档字号
  - **高级调色板**：常用色圆点 + **连续 HSV 色谱框与色相滑条** + **蜂窝六边形色盘**
  - 支持 `Ctrl+Z` / 右键撤销；源码为纯可读 C#（[`src/daemon/snip/prism-snip.cs`](./src/daemon/snip/prism-snip.cs)），安装时由 Windows 内置 `csc.exe` 本地编译，**仓库内零不透明 `.exe` 二进制**。
- 顺带提供原生 Win32 文件对话框回退，修复源码模式下壁纸设置「选择媒体」无法弹窗的问题。

### 4. 输入框 `⚡` 常用提示词与效率工具箱
- **常用提示词模板库**：内置 6 套高频中文提示词，支持**上下排序（`↑`/`↓`）**、**自带与自定义模板全部可编辑（`✎`）**、新建/删除与一键**「↺ 恢复默认」**，点击秒插输入框。
- **一键导出当前对话为 Markdown**：自动整理问答并同步下载 `.md` 文件 + 复制到剪贴板。
- **界面精简实时开关**：可随时在 `Prism 设置 -> 工作区` 或 `⚡` 抽屉内一键显隐「顶栏账单胶囊」「模型菜单『查看用量明细』」「Upgrade to AI Ultra 广告栏」「输入框截图按钮」。

### 5. 国内直连免 Key「在线 4K 壁纸图库」
- 在 Prism 壁纸面板内置 **「在线图库」**：聚合 **Bing 每日 4K**、**Bing 壁纸关键词搜索** 与 **360 4K 分类壁纸**，免 API Key、国内直连高速预览，点击一键下载到 `~/Pictures/Antigravity-Wallpapers/` 并设为壁纸。

### 6. 四季写实互动「氛围窗景特效（Atmosphere Studio）」+ Web Audio 专属音效
- 位于 **Prism 设置 -> 外观 -> 05 / 氛围窗景特效**（默认关闭，30fps 限帧，切走窗口 0% CPU，默认开启边缘留白护眼模式，全套纯 Web Audio 实时程序合成环境音效、零外部音频体积）：
  - **🌧 窗景大雨**：真实扁圆下坠水珠动态冲刷蒸发湿痕 + 窗外斜雨幕 + 打窗雨声与轻柔远雷；**点击空白雨窗浮现「哈气雾窗猫爪印」**，几秒后随水汽消散。
  - **❄️ 冬日大雪**：多瓣绵软纷飞大雪 + 冬日柔风；页面底部随时间**自然积累厚雪坡（最高约 54px，智能避让「设置」与聊天输入框绝不挡字）**，**点击积雪可踩出脚印坑、扬起雪粒并响起清脆「咯吱」踩雪声**。
  - **✨ 星夜流星**：暖金黄璀璨星点与流萤 + 定时划过的流星 + 夏夜轻风虫鸣；**点中任意星星瞬间化作流星划过夜空**，几秒后原位缓缓重现。
  - **🌸 春日落樱**：瓷白淡绯 3D 受光樱花瓣 + 近景大花瓣 + 春风与日式玻璃风铃；**点中飘过的花瓣会被轻弹向反方向翻飞**。

### 7. 欢迎页互动「星光小猫」
- 新建对话欢迎卡片内置可随鼠标眼神追踪、点击/拖拽互动的星光小猫与诗意哲学语录（支持自定义替换本地动图）。

---

## 快速安装

> **前置要求**：Windows 10 / 11（已安装 Antigravity 客户端；无需手动装 Node.js，可直接使用 Antigravity 自带的 `agy-node` 或系统 Node.js >= 22）。

```powershell
# 1. 克隆或下载本项目源码后进入目录
git clone https://github.com/EchoWangYS/Antigravity-Prism-Billing.git
cd Antigravity-Prism-Billing

# 2. 一键安装并热启动（自动同步插件、本地编译原生截图器并接管当前窗口）
# 方式 A：使用系统 Node.js
node tools/install-plugin.cjs

# 方式 B：直接使用 Antigravity 自带 Node（无需单独装 Node.js）
& "$env:APPDATA\Antigravity\bin\agy-node.cmd" tools/install-plugin.cjs
```

> 若此前 Antigravity 启动时未带 `--remote-debugging-port=0`，安装器会自动为桌面/开始菜单快捷方式补齐该参数，重启一次 Antigravity 即可长期自动生效。

### 查看状态与卸载

```powershell
# 查看守护进程与窗口连接状态
node tools/install-plugin.cjs --status

# 完整卸载还原
node tools/install-plugin.cjs --uninstall
```

---

## ❤️ 支持与打赏（完全自愿）

本项目遵循 **GPL-3.0** 协议**永久免费开源**，所有功能均无任何付费墙或功能限制。  
如果这个小工具让你的 Antigravity 日常使用更顺手、更治愈，欢迎去爱发电请作者喝杯咖啡，感谢每一份鼓励！

- **爱发电主页**：<https://afdian.com/a/echo_wys>

---

## 开源协议与致谢

- **本项目协议**：[GNU General Public License v3.0 (`GPL-3.0-only`)](./LICENSE)
- **核心底座致谢**：[RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism)（GPL-3.0）
- **账单思路致谢**：[elviscjn-cjn/antigravity-context-viewer](https://github.com/elviscjn-cjn/antigravity-context-viewer)（MIT）
- 其余吸收与致谢的上游 MIT 组件请详见 [`NOTICE`](./NOTICE) 与 [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)。
