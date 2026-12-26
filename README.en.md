# Antigravity Prism Billing

<p align="center">
  <strong>All-in-One Pure-CDP, Zero-ASAR-Patch Suite for Google Antigravity</strong><br/>
  Chinese Localization · Real-Time 512K Context & Quota Monitor · CNY/USD Billing & 6-Month Heatmap · Native Screenshot Studio · Prompt Workbench · Online 4K Wallpapers · 4-Season Interactive Atmosphere
</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0-blue.svg" alt="License: GPL-3.0" /></a>
  <img src="https://img.shields.io/badge/Version-v1.3.3-6366f1.svg" alt="Version: v1.3.3" />
  <img src="https://img.shields.io/badge/Mode-Pure%20CDP%20%7C%20Zero%20app.asar%20Patch-10b981.svg" alt="Zero app.asar Patch" />
  <a href="https://afdian.com/a/echo_wys"><img src="https://img.shields.io/badge/Sponsor-Afdian-946ce6.svg" alt="Afdian" /></a>
</p>

<p align="center">
  <a href="./README.md">简体中文</a> | English | <a href="./CHANGELOG.md">Changelog</a> | <a href="https://afdian.com/a/echo_wys">❤️ Sponsor on Afdian</a>
</p>

---

> **Attribution & Derivative Notice**
> This project is an independent open-source derivative based on **[RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism)** (`v1.1.2`, **GPL-3.0-only**), retaining its full zero-patch optical UI & telemetry foundation while adding original billing, screenshot, prompt workbench, 4K online wallpaper, and 4-season atmosphere modules. Billing cost estimation draws inspiration from **[elviscjn-cjn/antigravity-context-viewer](https://github.com/elviscjn-cjn/antigravity-context-viewer)** (**MIT**).
> Released freely under **GPL-3.0-only**. Not an official Obsidian Prism release and not affiliated with Google LLC. See [`NOTICE`](./NOTICE) and [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md) for full legal notices.

## Complete Feature Overview

### Part 1 — Core Foundation (Inherited & Refined from Obsidian Prism)
- **Zero `app.asar` Modification + Full Chinese Localization**: Pure Chrome DevTools Protocol (CDP) enhancement—preserves official binary signatures, survives client updates cleanly, and delivers full Chinese UI localization out of the box.
- **512K Context Vial, Real-Time Quota Monitor & Effort Slider**: Live composer telemetry bar (including on the new-chat welcome screen) showing context fill, generation speed (`tok/s`), cache hit rate, interactive 512K fluid vial popover with 5h/7d Gemini & Claude/GPT reset countdowns, and visual reasoning Effort Slider.
- **Optical Glass Themes, Custom Live Wallpapers & Prism Dock**: Light/dark optical glass themes, local image/video wallpaper engine with blur/brightness/optical color extraction, desktop mascots, and unified searchable Prism Dock settings drawer.

### Part 2 — New & Re-Engineered Additions in This Fork
- **Top-Bar Frosted Glass Billing & 6-Month Heatmap**: Real-time CNY/USD cost estimation (`models.dev` pricing sync), daily average & median, cache savings, subscription ROI, persistent incremental daily ledger (`billing-ledger-history.json`), monthly budget progress bar, and one-click Markdown report copy.
- **Native Windows High-DPI Screenshot & Annotation Studio**: Keep/Hide-Window capture (`Alt+Shift+A` / `Alt+Shift+S`, strictly matching Antigravity process windows without minimizing browsers), multi-shape markup (Rect/Circle/Rounded/Star/Heart), Brush & Rect Mosaic, inline Text with font/size picker, continuous HSV + Honeycomb color picker—compiled locally from readable C# source (`src/daemon/snip/prism-snip.cs`) during install with zero prebuilt `.exe` binaries in repo.
- **Composer Prompt Snippets & Declutter Workbench (`⚡`)**: Editable & reorderable prompt templates with restore defaults, one-click conversation Markdown export, and live UI declutter toggles synced into Prism Dock Settings.
- **Online 4K Wallpaper Gallery**: Zero-API-key Bing Daily 4K, Bing Wallpaper Search, and 360 4K categories, plus native Win32 file picker fallback for local wallpaper media selection.
- **4-Season Interactive Photorealistic Atmosphere Studio**: Opt-in 30fps canvas + procedural Web Audio soundscapes (Rain on Glass + misty cat-paw print on click; Heavy Snow + DOM-aware 54px bottom snowdrift + click-to-crunch footprint & snow crunch SFX; Starry Night + clickable shooting stars; 3D Porcelain Sakura + clickable petal flick).
- **Interactive Starlight Kitty Welcome Card**: Eye-tracking, clickable/draggable mascot with 24 poetic quotes and custom GIF/WebP support.

## Quick Install (Windows)

```powershell
git clone https://github.com/EchoWangYS/Antigravity-Prism-Billing.git
cd Antigravity-Prism-Billing

# Using Node.js >= 22
node tools/install-plugin.cjs

# Or using Antigravity's bundled Node runtime
& "$env:APPDATA\Antigravity\bin\agy-node.cmd" tools/install-plugin.cjs
```

## ❤️ Voluntary Sponsorship

All features are 100% free and open source under GPL-3.0. If you enjoy this project, voluntary support is warmly appreciated:
- **Afdian**: <https://afdian.com/a/echo_wys>
