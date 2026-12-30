# Antigravity Prism Billing

<p align="center">
  <strong>Pure-CDP, Zero-ASAR-Patch Productivity & Telemetry Suite for Google Antigravity</strong><br/>
  Quota & Cost Billing · 6-Month Usage Heatmap · Native Screenshot Studio · Prompt Workbench · Chinese UI · Optical Themes & Wallpapers
</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0-blue.svg" alt="License: GPL-3.0" /></a>
  <img src="https://img.shields.io/badge/Version-v1.3.3-4f46e5.svg" alt="Version: v1.3.3" />
  <img src="https://img.shields.io/badge/Platform-Windows-0ea5e9.svg" alt="Platform: Windows" />
  <img src="https://img.shields.io/badge/Mode-Pure%20CDP%20%7C%20Zero%20ASAR%20Patch-10b981.svg" alt="Pure CDP" />
  <a href="#sponsor"><img src="https://img.shields.io/badge/Sponsor-WeChat%20Reward-07c160.svg" alt="WeChat Reward" /></a>
</p>

<p align="center">
  <a href="./README.md">简体中文</a> | English | <a href="./CHANGELOG.md">Changelog</a> | <a href="#sponsor">Sponsor</a>
</p>

---

> **Attribution & Derivative Notice**  
> Built as an independent community fork of **[RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism)** (`v1.1.2`, **GPL-3.0-only**), retaining its pure-CDP architecture, Chinese localization, context/quota telemetry, and optical theme engine while adding cost billing, native Windows screenshot annotation, prompt snippets, online 4K wallpapers, and optional ambient window effects. Pricing ledger design is inspired by **[elviscjn-cjn/antigravity-context-viewer](https://github.com/elviscjn-cjn/antigravity-context-viewer)** (**MIT**).  
> Free and open source under **GPL-3.0-only**. Not an official Obsidian Prism release and not affiliated with Google LLC. See [`NOTICE`](./NOTICE) and [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md).

---

## Preview

<p align="center">
  <img src="./assets/previews/preview-billing.png" alt="Top-bar frosted glass billing dashboard and 512K fluid context vial" width="100%" />
</p>
<p align="center">
  <img src="./assets/previews/preview-studio.png" alt="Prompt snippets workbench, 4K online wallpaper gallery, and 4-season atmosphere studio" width="100%" />
</p>

## Feature Summary

| Area | Capabilities | Origin |
| :--- | :--- | :--- |
| **Quota & Cost Billing** | Live 5h/7d quota & 512K context vial + top-bar CNY/USD billing dashboard, 6-month heatmap, budget tracking & Markdown report export | Base telemetry + **Added in this fork** |
| **Native Screenshot Studio** | Keep/Hide-window capture (`Alt+Shift+A` / `Alt+Shift+S`), shapes, Brush/Rect mosaic, text annotations, HSV & honeycomb color pickers | **Added in this fork** (C# source) |
| **Prompts & UI Declutter** | Reorderable/editable prompt snippets, one-click conversation Markdown export, live toggles to hide duplicate usage & promo banners | **Added in this fork** |
| **Zero-Patch CDP & i18n** | Pure CDP without touching `app.asar` (survives updates cleanly), full Chinese UI localization, visual reasoning Effort Slider | Inherited & refined from Obsidian Prism |
| **Themes, Wallpapers & Ambience** | Optical glass themes, local image/video wallpapers + zero-key 4K online gallery + opt-in 30fps ambient window effects | Base engine + **Added in this fork** |

---

## Key Capabilities

1. **Real-Time Quota & Cost Billing**: Live composer telemetry bar (including new-chat screen) with 512K fluid context vial, `tok/s`, cache hit rate, and 5h/7d reset timers; paired with a top-bar frosted glass billing popover offering CNY/USD cost conversion (`models.dev` pricing sync), daily avg/median, cache savings, subscription ROI, persistent incremental daily ledger (`billing-ledger-history.json`), 26-week usage heatmap, monthly budget progress bar, and one-click Markdown report copy.
2. **Native High-DPI Screenshot & Annotation Studio (Windows)**: Integrated beside the composer `+` button; Hide-Window mode strictly targets Antigravity process windows without minimizing browsers or other apps. Includes multi-shape markup (`Shift` 1:1 lock), Brush + Rect mosaic, arrows, freehand pen, numbered steps, inline text with font/size controls, and HSV/Honeycomb color pickers. Compiled locally from readable C# source (`src/daemon/snip/prism-snip.cs`) during install—zero prebuilt `.exe` binaries in the repository.
3. **Prompt Snippets, Conversation Export & Declutter (`⚡`)**: Six built-in Chinese prompt templates with reordering, inline editing, and restore defaults; one-click conversation Markdown export; and live settings synced to Prism Dock for hiding redundant UI panels.
4. **Zero-ASAR-Patch Architecture, Localization & Effort Slider**: Pure CDP attachment preserves official client signatures across updates, delivering Chinese UI localization, Effort Slider, and searchable Prism Dock settings.
5. **Optical Themes, 4K Online Wallpapers & Opt-In Interactive Ambience**: Local image/video wallpapers with optical color extraction and fixed native Win32 file picker, zero-API-key Bing Daily / Bing Search / 360 4K gallery, plus opt-in 30fps 4-season window effects with procedural Web Audio soundscapes (Rain with misty cat-paw prints on click, Heavy Snow with DOM-aware bottom snowdrift and click-to-crunch footprints, Starry Night with clickable shooting stars, and Sakura petals you can flick) and an interactive eye-tracking/draggable Starlight Kitty welcome card (custom GIF/WebP supported).

---

## Quick Install (Windows)

```powershell
git clone https://github.com/EchoWangYS/Antigravity-Prism-Billing.git
cd Antigravity-Prism-Billing

# Using Node.js >= 22
node tools/install-plugin.cjs

# Or using Antigravity's bundled Node runtime
& "$env:APPDATA\Antigravity\bin\agy-node.cmd" tools/install-plugin.cjs
```

<a id="sponsor"></a>

## Voluntary Support

100% free and open source under GPL-3.0. If this tool helps your daily workflow, a free **Star** on GitHub or a voluntary coffee via WeChat Reward is warmly appreciated:

<p align="center">
  <img src="./assets/sponsor-wechat.jpg" alt="WeChat Reward QR Code" width="240" />
</p>
