// Antigravity Prism Billing v1.0.1 — 顶栏光学虹彩费用胶囊 & 全套热力图/日均/人民币价值账单浮窗
(function (root, factory) {
  const api = factory(root);
  if (root) root.__agPrismBillingPill = api;
  if (typeof window !== 'undefined' && window && window !== root) window.__agPrismBillingPill = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (G) {
  'use strict';

  const PILL_ID = 'ag-prism-billing-pill';
  const POP_ID = 'ag-prism-billing-popover-host';
  const PILL_CSS_ID = 'ag-prism-billing-pill-css';
  const TBAR = '[data-testid="pane-titlebar-toolbar"]';

  const PILL_CSS = `
#${PILL_ID}#${PILL_ID}{
  -webkit-app-region:no-drag!important;app-region:no-drag!important;
  appearance:none!important;position:relative!important;display:inline-flex!important;align-items:center!important;gap:6px!important;
  height:24px!important;padding:0 7px 0 8px!important;margin:0 4px 0 0!important;
  border-radius:999px!important;
  font-family:Inter,system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif!important;
  font-size:11px!important;font-weight:500!important;line-height:1!important;letter-spacing:-0.01em!important;
  font-variant-numeric:tabular-nums!important;white-space:nowrap!important;cursor:pointer!important;flex:none!important;
  color:rgba(241,245,249,.92)!important;
  background:linear-gradient(135deg,rgba(255,255,255,.08),rgba(255,255,255,.04))!important;
  border:1px solid rgba(255,255,255,.13)!important;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.10),0 1px 4px rgba(0,0,0,.18)!important;
  backdrop-filter:blur(16px) saturate(160%)!important;-webkit-backdrop-filter:blur(16px) saturate(160%)!important;
  transition:background .16s ease,border-color .16s ease,transform .12s ease,color .16s ease,box-shadow .18s ease!important;
}
#${PILL_ID}#${PILL_ID}:hover,#${PILL_ID}#${PILL_ID}[aria-expanded="true"]{
  background:linear-gradient(135deg,rgba(59,130,246,.22),rgba(139,92,246,.16))!important;
  border-color:rgba(96,165,250,.50)!important;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 2px 12px -3px rgba(59,130,246,.42)!important;
  color:#fff!important;
}
#${PILL_ID}#${PILL_ID}:active{transform:scale(.965)!important}
#${PILL_ID} .bp-dot{
  width:5.5px;height:5.5px;border-radius:999px;flex:none;
  background:linear-gradient(135deg,#38bdf8,#34d399);
  box-shadow:0 0 7px rgba(56,189,248,.75);
}
#${PILL_ID} .bp-lbl{opacity:.68;font-weight:500;margin-right:2px}
#${PILL_ID} .bp-val{font-weight:650;letter-spacing:-0.015em}
#${PILL_ID} .bp-badge{
  display:inline-flex;align-items:center;height:16px;padding:0 5.5px;border-radius:999px;
  font-size:10px;font-weight:650;letter-spacing:-0.01em;
  background:rgba(56,189,248,.16);color:#93c5fd;border:1px solid rgba(96,165,250,.22);
}
html[data-ag-cs-theme="light"] #${PILL_ID}#${PILL_ID}{
  color:#1e293b!important;
  background:linear-gradient(135deg,rgba(255,255,255,.46),rgba(241,245,254,.30))!important;
  border:1px solid rgba(37,99,235,.16)!important;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.78),0 1px 4px rgba(15,23,42,.06)!important;
}
html[data-ag-cs-theme="light"] #${PILL_ID}#${PILL_ID}:hover,
html[data-ag-cs-theme="light"] #${PILL_ID}#${PILL_ID}[aria-expanded="true"]{
  color:#0f172a!important;
  background:linear-gradient(135deg,rgba(255,255,255,.78),rgba(239,246,255,.72))!important;
  border-color:rgba(37,99,235,.38)!important;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.92),0 3px 12px -4px rgba(37,99,235,.28)!important;
}
html[data-ag-cs-theme="light"] #${PILL_ID} .bp-dot{
  background:linear-gradient(135deg,#2563eb,#7c3aed);
  box-shadow:0 0 6px rgba(37,99,235,.42);
}
html[data-ag-cs-theme="light"] #${PILL_ID} .bp-badge{
  background:rgba(37,99,235,.10);color:#2563eb;border-color:rgba(37,99,235,.18);
}
`;

  const POP_CSS = `
:host{
  all:initial;
  position:fixed;inset:0;pointer-events:none;z-index:9995;
  font-family:Inter,system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;
  --bg-grad:
    radial-gradient(320px 140px at 8% -6%,rgba(59,130,246,.24),transparent 70%),
    radial-gradient(280px 130px at 92% -4%,rgba(168,85,247,.18),transparent 72%),
    radial-gradient(240px 120px at 50% 105%,rgba(16,185,129,.11),transparent 70%),
    linear-gradient(168deg,rgba(17,22,34,.82),rgba(10,13,22,.88));
  --rim:linear-gradient(135deg,rgba(92,198,252,.78) 0%,rgba(59,130,246,.52) 28%,rgba(168,85,247,.44) 56%,rgba(255,255,255,.16) 84%,rgba(255,255,255,.08) 100%);
  --card:rgba(255,255,255,.055);
  --card-hi:inset 0 1px 0 rgba(255,255,255,.09);
  --card-b:rgba(255,255,255,.10);
  --kpi-pri:linear-gradient(155deg,rgba(59,130,246,.16),rgba(139,92,246,.08));
  --kpi-ok:linear-gradient(155deg,rgba(16,185,129,.15),rgba(56,189,248,.06));
  --fg:#f1f5f9;--mu:#9aa7bd;--dim:#748299;
  --ac:#3b82f6;--em:#60a5fa;--ok:#34d399;--wn:#f59e0b;
  --bd:rgba(255,255,255,.14);--hv:rgba(255,255,255,.09);
  --he:rgba(255,255,255,.075);
  --h1:#1e3a6e;--h2:#2558b0;--h3:#3186ff;--h4:#5cc6fc;--h5:#93e5ff;
  --sh:0 28px 68px -12px rgba(0,0,0,.68),0 4px 18px rgba(0,0,0,.35);
}
:host([data-theme="light"]){
  --bg-grad:
    radial-gradient(320px 140px at 6% -6%,rgba(59,130,246,.19),transparent 70%),
    radial-gradient(280px 130px at 94% -4%,rgba(139,92,246,.15),transparent 72%),
    radial-gradient(240px 120px at 50% 106%,rgba(16,185,129,.10),transparent 70%),
    linear-gradient(168deg,rgba(252,253,255,.80),rgba(241,245,254,.84));
  --rim:linear-gradient(135deg,rgba(37,99,235,.55) 0%,rgba(124,58,237,.42) 32%,rgba(56,189,248,.48) 60%,rgba(255,255,255,.85) 84%,rgba(15,23,42,.10) 100%);
  --card:rgba(255,255,255,.64);
  --card-hi:inset 0 1px 0 rgba(255,255,255,.92),0 2px 10px -4px rgba(15,23,42,.07);
  --card-b:rgba(15,23,42,.08);
  --kpi-pri:linear-gradient(155deg,rgba(59,130,246,.12),rgba(139,92,246,.06));
  --kpi-ok:linear-gradient(155deg,rgba(16,185,129,.12),rgba(56,189,248,.05));
  --fg:#0f172a;--mu:#475569;--dim:#64748b;
  --ac:#2563eb;--em:#0284c7;--ok:#059669;--wn:#d97706;
  --bd:rgba(15,23,42,.12);--hv:rgba(37,99,235,.07);
  --he:rgba(148,163,184,.18);
  --h1:#c5d8fb;--h2:#93b8f8;--h3:#5b91f4;--h4:#3570ee;--h5:#1d4ed8;
  --sh:0 24px 60px -12px rgba(15,23,42,.24),0 4px 16px rgba(37,99,235,.08);
}
:host([data-palette="warm"]:not([data-theme="light"])){
  --bg-grad:radial-gradient(280px 130px at 8% -4%,rgba(245,158,11,.22),transparent 72%),radial-gradient(240px 120px at 90% 0%,rgba(234,88,12,.14),transparent 70%),linear-gradient(165deg,rgba(26,22,18,.84),rgba(15,13,11,.90));
  --rim:linear-gradient(135deg,#fcd34d 0%,#f59e0b 32%,#e07d5b 60%,rgba(255,255,255,.12) 100%);
  --ac:#f59e0b;--em:#fcd34d;
  --h1:#4d3415;--h2:#7c4f18;--h3:#b46d16;--h4:#e59421;--h5:#fcd34d;
}
:host([data-theme="light"][data-preset="alabaster"]){
  --bg-grad:radial-gradient(280px 130px at 8% -4%,rgba(217,119,6,.15),transparent 72%),linear-gradient(168deg,rgba(251,248,242,.82),rgba(243,237,226,.86));
  --rim:linear-gradient(135deg,#d97706 0%,#ea580c 32%,#60a5fa 60%,rgba(42,32,20,.14) 100%);
  --he:rgba(146,128,104,.18);
}
.pop{
  position:fixed;width:462px;max-width:calc(100vw - 24px);
  max-height:calc(100vh - 60px);overflow-y:auto;overflow-x:hidden;
  border-radius:18px;padding:15px 16px;box-sizing:border-box;
  background-color:transparent;background-image:var(--bg-grad);
  box-shadow:var(--sh);
  backdrop-filter:blur(28px) saturate(180%);
  -webkit-backdrop-filter:blur(28px) saturate(180%);
  color:var(--fg);pointer-events:auto;
  font-variant-numeric:tabular-nums;
  animation:bp-in .2s cubic-bezier(.22,1,.36,1);
}
.pop::before{
  content:"";position:absolute;inset:0;border-radius:inherit;padding:1.25px;pointer-events:none;
  background:var(--rim);
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);
  -webkit-mask-composite:xor;mask-composite:exclude;
}
@keyframes bp-in{from{opacity:0;transform:translateY(-8px) scale(.965)}to{opacity:1;transform:none}}
.pop::-webkit-scrollbar{width:5px}
.pop::-webkit-scrollbar-thumb{background:var(--bd);border-radius:99px}
.hd{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;position:relative;z-index:1}
.title{display:flex;align-items:center;gap:8px;font-size:13.5px;font-weight:700;letter-spacing:-.015em}
.dot{width:8px;height:8px;border-radius:99px;background:linear-gradient(135deg,var(--ac),var(--ok));box-shadow:0 0 10px var(--em)}
.hd-acts{display:flex;align-items:center;gap:5px}
.seg{display:inline-flex;padding:2.5px;border-radius:999px;background:var(--card);border:1px solid var(--card-b);box-shadow:var(--card-hi)}
.seg button{
  appearance:none;border:0;background:transparent;color:var(--mu);
  font:inherit;font-size:11px;font-weight:500;padding:3px 9px;border-radius:999px;cursor:pointer;
  transition:background .14s,color .14s,box-shadow .14s;
}
.seg button:hover{color:var(--fg)}
.seg button.on{background:linear-gradient(135deg,color-mix(in srgb,var(--ac) 24%,transparent),color-mix(in srgb,var(--em) 14%,transparent));color:var(--fg);font-weight:700;box-shadow:0 1px 4px rgba(37,99,235,.16)}
.ibtn{
  appearance:none;border:1px solid var(--card-b);background:var(--card);box-shadow:var(--card-hi);color:var(--mu);
  height:26px;min-width:26px;padding:0 7px;border-radius:999px;font:inherit;font-size:11.5px;font-weight:600;
  cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:all .14s;
}
.ibtn:hover{background:var(--hv);color:var(--fg);border-color:color-mix(in srgb,var(--ac) 40%,var(--bd));transform:translateY(-.5px)}
.kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:9px;margin-bottom:10px;position:relative;z-index:1}
.kpi{
  background:var(--card);border:1px solid var(--card-b);box-shadow:var(--card-hi);border-radius:13px;
  padding:10px 11px;display:flex;flex-direction:column;gap:3px;min-width:0;
  transition:transform .16s ease,border-color .16s ease;
}
.kpi:first-child{background:var(--kpi-pri),var(--card);border-color:color-mix(in srgb,var(--ac) 22%,var(--card-b))}
.kpi:last-child{background:var(--kpi-ok),var(--card);border-color:color-mix(in srgb,var(--ok) 22%,var(--card-b))}
.kpi:hover{transform:translateY(-1px);border-color:color-mix(in srgb,var(--ac) 38%,var(--card-b))}
.kpi-l{font-size:10.5px;font-weight:500;color:var(--mu)}
.kpi-v{font-size:16.5px;font-weight:800;letter-spacing:-.025em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.kpi-v.ok{color:var(--ok)}
.kpi-s{font-size:10px;color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sec{
  background:var(--card);border:1px solid var(--card-b);box-shadow:var(--card-hi);border-radius:13px;
  padding:11px 13px;margin-bottom:9px;position:relative;z-index:1;
}
.sec-hd{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:7px;font-size:11.5px;font-weight:650}
.sec-sub{font-size:10.5px;font-weight:500;color:var(--mu)}
.link-btn{
  appearance:none;border:0;background:transparent;color:var(--ac);
  font:inherit;font-size:11px;font-weight:600;cursor:pointer;padding:2px 6px;border-radius:6px;transition:background .12s;
}
.link-btn:hover{background:color-mix(in srgb,var(--ac) 11%,transparent)}
.bar-trk{height:7px;border-radius:99px;background:rgba(148,163,184,.18);overflow:hidden;margin:6px 0}
.bar-fill{height:100%;border-radius:99px;background:linear-gradient(90deg,var(--ac),var(--em) 52%,var(--ok));box-shadow:0 0 10px -1px color-mix(in srgb,var(--ac) 50%,transparent);transition:width .35s cubic-bezier(.22,1,.36,1)}
.bar-fill.warn{background:linear-gradient(90deg,#f59e0b,#fbbf24);box-shadow:0 0 10px -1px rgba(245,158,11,.5)}
.bar-fill.over{background:linear-gradient(90deg,#ef4444,#f87171);box-shadow:0 0 10px -1px rgba(239,68,68,.5)}
.budget-row{margin-top:8px;padding-top:7px;border-top:1px dashed var(--card-b)}
.ft-right{display:inline-flex;align-items:center;gap:6px}
.roi-meta{display:flex;align-items:center;justify-content:space-between;font-size:11px;color:var(--mu)}
.roi-meta strong{color:var(--fg)}
.roi-meta .pos{color:var(--ok);font-weight:700}
.edit-box{
  margin-top:8px;padding-top:8px;border-top:1px dashed var(--card-b);
  display:flex;flex-direction:column;gap:7px;font-size:11px;
}
.edit-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.edit-row label{color:var(--mu);font-size:10.5px}
.edit-row input{
  width:70px;height:25px;padding:0 7px;border-radius:7px;box-sizing:border-box;
  border:1px solid var(--bd);background:rgba(0,0,0,.18);color:var(--fg);font:inherit;font-size:11px;outline:none;
}
.edit-row input:focus{border-color:var(--ac)}
:host([data-theme="light"]) .edit-row input{background:rgba(255,255,255,.85)}
.presets{display:flex;gap:5px;flex-wrap:wrap}
.chip{
  appearance:none;border:1px solid var(--card-b);background:var(--card);color:var(--mu);
  padding:2.5px 9px;border-radius:99px;font:inherit;font-size:10.5px;cursor:pointer;transition:all .12s;
}
.chip:hover,.chip.on{color:var(--fg);border-color:var(--ac);background:color-mix(in srgb,var(--ac) 16%,transparent)}
.save-btn{
  appearance:none;border:0;border-radius:7px;padding:4px 12px;
  background:linear-gradient(135deg,var(--ac),#6366f1);color:#fff;font:inherit;font-size:11px;font-weight:600;cursor:pointer;
}
.heat-wrap{position:relative}
.heat-grid{
  display:grid;grid-auto-flow:column;grid-template-rows:repeat(7,1fr);grid-auto-columns:1fr;
  gap:3px;align-content:start;
}
.hcell{
  aspect-ratio:1;border-radius:3px;background:var(--he);
  transition:transform .12s ease,background-color .18s ease,box-shadow .12s ease;cursor:default;
}
.hcell:hover{transform:scale(1.24);z-index:2;position:relative;box-shadow:0 0 0 1.5px var(--ac)}
.hcell[data-lv="1"]{background:var(--h1)}
.hcell[data-lv="2"]{background:var(--h2)}
.hcell[data-lv="3"]{background:var(--h3)}
.hcell[data-lv="4"]{background:var(--h4)}
.hcell[data-lv="5"]{background:var(--h5)}
.heat-foot{display:flex;align-items:center;justify-content:space-between;margin-top:7px;font-size:10px;color:var(--dim)}
.heat-tip-line{color:var(--mu);font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:270px}
.legend{display:inline-flex;align-items:center;gap:3px;flex:none}
.legend i{display:inline-block;width:9px;height:9px;border-radius:2.5px}
.m-list{display:flex;flex-direction:column;gap:8px}
.m-row{display:flex;flex-direction:column;gap:3px}
.m-top{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px}
.m-name{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.m-amt{font-weight:700;white-space:nowrap}
.m-sub{display:flex;align-items:center;justify-content:space-between;font-size:10px;color:var(--dim)}
.m-trk{height:4.5px;border-radius:99px;background:rgba(148,163,184,.16);overflow:hidden}
.m-fill{height:100%;border-radius:99px;background:linear-gradient(90deg,var(--ac),var(--em))}
.ft{
  display:flex;align-items:center;justify-content:space-between;gap:8px;
  padding-top:4px;font-size:10.5px;color:var(--dim);position:relative;z-index:1;
}
.empty-msg{padding:14px 8px;text-align:center;color:var(--mu);font-size:12px}
`;

  const fmtTok = (n) => {
    const v = Number(n) || 0;
    if (v >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
    if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
    if (v >= 1e3) return `${(v / 1e3).toFixed(1)}K`;
    return String(Math.round(v));
  };

  const fmtMoney = (cny, usd, currency, compact = false) => {
    const isUsd = currency === 'USD';
    const v = Number(isUsd ? usd : cny) || 0;
    const sym = isUsd ? '$' : '¥';
    if (compact && v >= 1000) return `${sym}${Math.round(v).toLocaleString('en-US')}`;
    if (v >= 100) return `${sym}${v.toFixed(1)}`;
    return `${sym}${v.toFixed(2)}`;
  };

  function createBillingPillController(opts = {}) {
    const W = opts.W || (typeof window !== 'undefined' ? window : G);
    const D = opts.D || W?.document;
    const callDock = opts.callDock || ((act, payload) => W?.__agPrismDockBridges?.callDock?.(act, payload, W));
    const isDead = opts.isDead || (() => false);

    let pillEl = null;
    let popHost = null;
    let popSr = null;
    let isOpen = false;
    let editingSub = false;
    let loading = false;
    let syncingPrice = false;
    let data = null;
    let pollTimer = 0;
    let docBound = false;

    const ensurePillCss = () => {
      if (!D || isDead()) return;
      let s = D.getElementById?.(PILL_CSS_ID);
      if (!s) {
        s = D.createElement('style');
        s.id = PILL_CSS_ID;
        s.setAttribute('data-ag-owned', '1');
        (D.head || D.documentElement)?.appendChild?.(s);
      }
      if (s.textContent !== PILL_CSS) s.textContent = PILL_CSS;
    };

    const syncThemeAttrs = () => {
      if (!popHost || !D) return;
      const h = D.documentElement;
      const th = h?.getAttribute?.('data-ag-cs-theme') || 'dark';
      const pal = h?.getAttribute?.('data-ag-cs-palette') || 'obsidian';
      const pre = h?.getAttribute?.('data-ag-cs-light-preset') || 'crystal';
      popHost.setAttribute('data-theme', th === 'light' ? 'light' : 'dark');
      popHost.setAttribute('data-palette', pal);
      popHost.setAttribute('data-preset', pre);
    };

    const updatePillText = () => {
      if (!pillEl) return;
      const dot = '<span class="bp-dot"></span>';
      if (!data?.ok) {
        pillEl.innerHTML = `${dot}<span>账单</span>`;
        pillEl.title = '点击查看每日用量热力图与人民币价值账单';
        return;
      }
      const cur = data.prefs?.currency || 'CNY';
      const mode = data.prefs?.pillMode || 'daily';
      const q = data.quick || {};
      let lbl = '';
      let val = '';
      let sub = '';
      if (mode === 'today') {
        lbl = '今日'; val = fmtMoney(q.todayCNY, q.todayUSD, cur, true);
        sub = q.roiMultiple > 0 ? `${q.roiMultiple.toFixed(1)}x` : '';
      } else if (mode === '30d') {
        lbl = '30天'; val = fmtMoney(q.monthCNY, q.monthUSD, cur, true);
        sub = q.roiMultiple > 0 ? `${q.roiMultiple.toFixed(1)}x` : '';
      } else if (mode === 'roi') {
        lbl = '回本'; val = `${q.roiPct || 0}%`;
        sub = `${fmtMoney(q.dailyAvgCNY, q.dailyAvgUSD, cur, true)}/日`;
      } else {
        lbl = '日均'; val = fmtMoney(q.dailyAvgCNY, q.dailyAvgUSD, cur, true);
        sub = q.roiMultiple > 0 ? `${q.roiMultiple.toFixed(1)}x` : '';
      }
      pillEl.innerHTML = `${dot}<span><span class="bp-lbl">${lbl}</span><span class="bp-val">${val}</span></span>${sub ? `<span class="bp-badge">${sub}</span>` : ''}`;
      pillEl.title = `今日 ${fmtMoney(q.todayCNY, q.todayUSD, cur)} · 日均 ${fmtMoney(q.dailyAvgCNY, q.dailyAvgUSD, cur)} · 近30天 ${fmtMoney(q.monthCNY, q.monthUSD, cur)}（回本 ${q.roiPct || 0}%）`;
    };

    const fetchSummary = async (rangeOverride) => {
      if (isDead() || loading || typeof callDock !== 'function') return;
      loading = true;
      try {
        const res = await callDock('billing-get-summary', rangeOverride ? { range: rangeOverride } : {});
        if (res && res.ok) {
          data = res;
          updatePillText();
          if (isOpen) renderPopover();
        }
      } catch {} finally {
        loading = false;
      }
    };

    const savePrefs = async (patch) => {
      if (isDead() || typeof callDock !== 'function') return;
      try {
        const res = await callDock('billing-save-prefs', patch);
        if (res && res.ok) {
          data = res;
          updatePillText();
          if (isOpen) renderPopover();
        }
      } catch {}
    };

    const refreshPricing = async () => {
      if (isDead() || syncingPrice || typeof callDock !== 'function') return;
      syncingPrice = true;
      if (isOpen) renderPopover();
      try {
        const res = await callDock('billing-refresh-pricing', {});
        if (res && res.ok && res.summary) {
          data = res.summary;
          updatePillText();
        }
      } catch {} finally {
        syncingPrice = false;
        if (isOpen) renderPopover();
      }
    };

    const positionPop = (popEl) => {
      if (!popEl || !pillEl || !W) return;
      const r = pillEl.getBoundingClientRect();
      const vw = W.innerWidth || 1280;
      const w = Math.min(456, vw - 24);
      const top = Math.max(36, Math.round(r.bottom + 8));
      let left = Math.round(r.right - w);
      if (left < 12) left = 12;
      if (left + w > vw - 12) left = Math.max(12, vw - 12 - w);
      popEl.style.top = `${top}px`;
      popEl.style.left = `${left}px`;
    };

    const renderPopover = () => {
      if (!popSr || !isOpen) return;
      syncThemeAttrs();
      let pop = popSr.querySelector('.pop');
      if (!pop) {
        popSr.innerHTML = `<style>${POP_CSS}</style><div class="pop"></div>`;
        pop = popSr.querySelector('.pop');
      }
      if (!data?.ok) {
        pop.innerHTML = `<div class="empty-msg">正在读取本地用量与价格表…</div>`;
        positionPop(pop);
        return;
      }

      const prefs = data.prefs || {};
      const cur = prefs.currency || 'CNY';
      const altCur = cur === 'USD' ? 'CNY' : 'USD';
      const sel = data.selected || {};
      const sub = data.subscription || {};
      const cells = Array.isArray(data.heatmap?.cells) ? data.heatmap.cells : [];
      const rangeLabels = [['today', '今日'], ['7d', '7天'], ['30d', '30天'], ['all', '全部']];
      const pillModes = [['daily', '日均'], ['today', '今日'], ['30d', '30天'], ['roi', '回本']];
      const roiBarW = Math.min(100, Math.max(0, sub.roiPct || 0));
      const netPrefix = (sub.netCNY || 0) >= 0 ? '+' : '';
      const activeTotal = data.sources?.mergedDays || sel.activeDays || 0;

      const heatHtml = cells.map((c) => {
        const amt = fmtMoney(c.costCNY, c.costUSD, cur);
        const tip = c.tokens > 0
          ? `${c.date} · ${fmtTok(c.tokens)} tok · 约 ${amt}`
          : `${c.date} · 无用量`;
        return `<span class="hcell" data-lv="${c.level || 0}" data-tip="${tip}" title="${tip}"></span>`;
      }).join('');

      const modelsHtml = (sel.byModel && sel.byModel.length)
        ? sel.byModel.map((m) => `
          <div class="m-row">
            <div class="m-top">
              <span class="m-name" title="${m.name}">${m.name}</span>
              <span class="m-amt">${fmtMoney(m.costCNY, m.costUSD, cur)}</span>
            </div>
            <div class="m-trk"><div class="m-fill" style="width:${Math.min(100, Math.max(2, m.sharePct || 0))}%"></div></div>
            <div class="m-sub">
              <span>${fmtTok(m.tokens)} tok · ${m.calls} 次</span>
              <span>缓存 ${m.cacheHitRate}% · 占比 ${m.sharePct}%</span>
            </div>
          </div>`).join('')
        : `<div class="empty-msg">该时间范围内暂无模型消费记录</div>`;

      const editHtml = editingSub ? `
        <div class="edit-box">
          <div class="presets">
            <button type="button" class="chip${sub.monthlyPriceCNY === 145 ? ' on' : ''}" data-preset-sub="145">¥145 (Pro)</button>
            <button type="button" class="chip${sub.monthlyPriceCNY === 1400 ? ' on' : ''}" data-preset-sub="1400">¥1400 (Ultra)</button>
            <button type="button" class="chip${sub.monthlyPriceCNY === 0 ? ' on' : ''}" data-preset-sub="0">免费</button>
          </div>
          <div class="edit-row">
            <label>月费(¥)</label>
            <input type="number" step="1" min="0" id="bp-inp-sub" value="${sub.monthlyPriceCNY ?? 145}" />
            <label>月预算(¥)</label>
            <input type="number" step="50" min="0" id="bp-inp-budget" placeholder="0=不限" value="${sub.monthlyBudgetCNY ?? 0}" />
            <label>汇率</label>
            <input type="number" step="0.05" min="1" max="20" id="bp-inp-rate" value="${sub.usdToCny ?? 7.2}" />
            <button type="button" class="save-btn" data-act="save-sub">保存</button>
          </div>
        </div>` : '';

      const budgetVal = Number(sub.monthlyBudgetCNY || 0);
      const budgetPct = Number(sub.budgetPct || 0);
      const budgetCls = budgetPct >= 100 ? 'over' : budgetPct >= 80 ? 'warn' : '';
      const budgetHtml = budgetVal > 0 ? `
        <div class="budget-row">
          <div class="roi-meta">
            <span>本月（${sub.calMonthLabel || ''}）折算 <strong>${fmtMoney(sub.calMonthCNY, sub.calMonthUSD, cur)}</strong></span>
            <span>预算 ¥${budgetVal} · <strong>${budgetPct}%</strong></span>
          </div>
          <div class="bar-trk"><div class="bar-fill ${budgetCls}" style="width:${Math.min(100, Math.max(0, budgetPct))}%"></div></div>
        </div>` : '';

      const priceCount = data.pricing?.modelCount || 0;
      const dailyTip = `活跃日均 ${fmtMoney(sel.dailyAvgCNY, sel.dailyAvgUSD, cur)}（${sel.activeDays || 0} 活跃天） · 自然日均 ${fmtMoney(sel.calendarAvgCNY ?? sel.dailyAvgCNY, sel.calendarAvgUSD ?? sel.dailyAvgUSD, cur)}（${sel.calendarDays || 1} 天） · 平时中位数 ${fmtMoney(sel.medianDailyCNY ?? sel.dailyAvgCNY, sel.medianDailyUSD ?? sel.dailyAvgUSD, cur)}`;
      pop.innerHTML = `
        <div class="hd">
          <div class="title"><span class="dot"></span><span>额度价值与用量大盘</span></div>
          <div class="hd-acts">
            <div class="seg">${rangeLabels.map(([k, l]) => `<button type="button" class="${sel.range === k ? 'on' : ''}" data-range="${k}">${l}</button>`).join('')}</div>
            <button type="button" class="ibtn" data-act="toggle-cur" title="切换人民币 ¥ / 美元 $">${cur === 'USD' ? '$' : '¥'}</button>
            <button type="button" class="ibtn" data-act="refresh" title="刷新统计">↻</button>
          </div>
        </div>
        <div class="kpis">
          <div class="kpi" title="${dailyTip}">
            <span class="kpi-l">日均对应价值</span>
            <span class="kpi-v">${fmtMoney(sel.dailyAvgCNY, sel.dailyAvgUSD, cur, true)}</span>
            <span class="kpi-s">中位 ${fmtMoney(sel.medianDailyCNY ?? sel.dailyAvgCNY, sel.medianDailyUSD ?? sel.dailyAvgUSD, cur, true)} · ${fmtTok(sel.dailyAvgTokens)}</span>
          </div>
          <div class="kpi">
            <span class="kpi-l">周期折算价值</span>
            <span class="kpi-v">${fmtMoney(sel.costCNY, sel.costUSD, cur, true)}</span>
            <span class="kpi-s">约 ${fmtMoney(sel.costCNY, sel.costUSD, altCur, true)} · ${sel.activeDays || 0} 天</span>
          </div>
          <div class="kpi">
            <span class="kpi-l">缓存已省金额</span>
            <span class="kpi-v ok">${fmtMoney(sel.cacheSavingsCNY, sel.cacheSavingsUSD, cur, true)}</span>
            <span class="kpi-s">命中率 ${sel.cacheHitRate || 0}%</span>
          </div>
        </div>
        <div class="sec">
          <div class="sec-hd">
            <span>订阅回本对比（近 30 天）</span>
            <button type="button" class="link-btn" data-act="toggle-edit">${editingSub ? '收起' : `月费 ¥${sub.monthlyPriceCNY} · 修改`}</button>
          </div>
          <div class="bar-trk"><div class="bar-fill" style="width:${roiBarW}%"></div></div>
          <div class="roi-meta">
            <span>已回本 <strong>${sub.roiPct || 0}%</strong>（${sub.roiMultiple || 0}x）</span>
            <span class="${(sub.netCNY || 0) >= 0 ? 'pos' : ''}">净值 ${netPrefix}¥${Math.round(sub.netCNY || 0).toLocaleString('en-US')}</span>
          </div>
          ${budgetHtml}
          ${editHtml}
        </div>
        <div class="sec">
          <div class="sec-hd">
            <span>每日用量热力图（近半年）</span>
            <span class="sec-sub">累计活跃 ${activeTotal} 天</span>
          </div>
          <div class="heat-wrap">
            <div class="heat-grid" id="bp-heat-grid">${heatHtml}</div>
          </div>
          <div class="heat-foot">
            <span class="heat-tip-line" id="bp-heat-tip">悬停小格子查看当天 Token 与折合价值</span>
            <span class="legend">少<i style="background:var(--he)"></i><i style="background:var(--h1)"></i><i style="background:var(--h2)"></i><i style="background:var(--h3)"></i><i style="background:var(--h4)"></i><i style="background:var(--h5)"></i>多</span>
          </div>
        </div>
        <div class="sec">
          <div class="sec-hd">
            <span>按模型价值拆解</span>
            <span class="sec-sub">${fmtTok(sel.totalTokens)} tok · ${sel.calls || 0} 次</span>
          </div>
          <div class="m-list">${modelsHtml}</div>
        </div>
        <div class="ft">
          <div class="seg">${pillModes.map(([k, l]) => `<button type="button" class="${prefs.pillMode === k ? 'on' : ''}" data-pill-mode="${k}">${l}</button>`).join('')}</div>
          <div class="ft-right">
            <button type="button" class="link-btn" data-act="export-md" title="复制 Markdown 账单月报到剪贴板">复制账单</button>
            <button type="button" class="link-btn" data-act="sync-price" title="当前本地已收录 ${priceCount} 个 AI 模型的公开 API 单价，点击联网更新">${syncingPrice ? '更新中…' : '同步单价'}</button>
          </div>
        </div>
      `;

      positionPop(pop);

      const heatGrid = pop.querySelector('#bp-heat-grid');
      const heatTip = pop.querySelector('#bp-heat-tip');
      if (heatGrid && heatTip) {
        heatGrid.addEventListener('mouseover', (ev) => {
          const cell = ev.target?.closest?.('.hcell');
          const tip = cell?.getAttribute?.('data-tip');
          if (tip) heatTip.textContent = tip;
        });
        heatGrid.addEventListener('mouseleave', () => {
          heatTip.textContent = '悬停小格子查看当天 Token 与折合价值';
        });
      }

      pop.querySelectorAll('[data-range]').forEach((b) => b.addEventListener('click', () => {
        const r = b.getAttribute('data-range');
        if (r) void savePrefs({ range: r });
      }));
      pop.querySelectorAll('[data-pill-mode]').forEach((b) => b.addEventListener('click', () => {
        const m = b.getAttribute('data-pill-mode');
        if (m) void savePrefs({ pillMode: m });
      }));
      pop.querySelector('[data-act="toggle-cur"]')?.addEventListener('click', () => {
        void savePrefs({ currency: cur === 'USD' ? 'CNY' : 'USD' });
      });
      pop.querySelector('[data-act="refresh"]')?.addEventListener('click', () => {
        void fetchSummary(sel.range);
      });
      pop.querySelector('[data-act="toggle-edit"]')?.addEventListener('click', () => {
        editingSub = !editingSub;
        renderPopover();
      });
      pop.querySelectorAll('[data-preset-sub]').forEach((b) => b.addEventListener('click', () => {
        const inp = pop.querySelector('#bp-inp-sub');
        if (inp) inp.value = b.getAttribute('data-preset-sub') || '145';
      }));
      pop.querySelector('[data-act="save-sub"]')?.addEventListener('click', () => {
        const subVal = Number(pop.querySelector('#bp-inp-sub')?.value);
        const budgetVal2 = Number(pop.querySelector('#bp-inp-budget')?.value);
        const rateVal = Number(pop.querySelector('#bp-inp-rate')?.value);
        editingSub = false;
        void savePrefs({
          ...(Number.isFinite(subVal) && subVal >= 0 ? { monthlyPriceCNY: subVal } : {}),
          ...(Number.isFinite(budgetVal2) && budgetVal2 >= 0 ? { monthlyBudgetCNY: budgetVal2 } : {}),
          ...(Number.isFinite(rateVal) && rateVal > 0.5 ? { usdToCny: rateVal } : {}),
        });
      });
      pop.querySelector('[data-act="export-md"]')?.addEventListener('click', async (ev) => {
        const btn = ev.currentTarget;
        const lines = [
          `# Antigravity 用量与费用账单（${sel.range === 'today' ? '今日' : sel.range === '7d' ? '近7天' : sel.range === '30d' ? '近30天' : '全部'}）`,
          `- 统计时间：${new Date().toLocaleString('zh-CN')}`,
          `- 折算价值：¥${sel.costCNY}（约 $${Number(sel.costUSD || 0).toFixed(2)}）｜活跃 ${sel.activeDays || 0} 天`,
          `- 日均价值：¥${sel.dailyAvgCNY}（中位数 ¥${sel.medianDailyCNY ?? sel.dailyAvgCNY}）｜缓存已省：¥${sel.cacheSavingsCNY}（命中率 ${sel.cacheHitRate || 0}%）`,
          `- 近30天回本率：${sub.roiPct || 0}%（${sub.roiMultiple || 0}x，月订阅 ¥${sub.monthlyPriceCNY}）`,
          '',
          '| 模型 | 折算金额(¥) | 占比 | Token | 缓存命中 |',
          '|---|---:|---:|---:|---:|',
          ...(sel.byModel || []).map((m) => `| ${m.name} | ¥${m.costCNY} | ${m.sharePct}% | ${fmtTok(m.tokens)} | ${m.cacheHitRate}% |`),
        ];
        try { await W?.navigator?.clipboard?.writeText?.(lines.join('\n')); } catch {}
        if (btn) {
          const old = btn.textContent;
          btn.textContent = '✓ 已复制';
          setTimeout(() => { if (btn) btn.textContent = old; }, 1600);
        }
      });
      pop.querySelector('[data-act="sync-price"]')?.addEventListener('click', () => {
        void refreshPricing();
      });
    };

    const closePop = () => {
      if (!isOpen) return;
      isOpen = false;
      editingSub = false;
      if (pillEl) pillEl.setAttribute('aria-expanded', 'false');
      if (popHost) {
        try { popHost.remove(); } catch {}
        popHost = null;
        popSr = null;
      }
    };

    const openPop = () => {
      if (isDead() || !D?.body) return;
      isOpen = true;
      if (pillEl) pillEl.setAttribute('aria-expanded', 'true');
      if (!popHost) {
        popHost = D.createElement('div');
        popHost.id = POP_ID;
        popHost.setAttribute('data-ag-owned', '1');
        popHost.setAttribute('data-ag-no-i18n', '1');
        popHost.setAttribute('data-agi18n-ignore', 'true');
        popHost.setAttribute('translate', 'no');
        popSr = popHost.attachShadow ? popHost.attachShadow({ mode: 'open' }) : popHost;
        D.body.appendChild(popHost);
      }
      renderPopover();
      void fetchSummary();
    };

    const onDocPointerDown = (ev) => {
      if (!isOpen) return;
      const path = typeof ev?.composedPath === 'function' ? ev.composedPath() : [];
      if (path.includes(pillEl) || path.includes(popHost)) return;
      if (ev?.target === pillEl || pillEl?.contains?.(ev?.target)) return;
      closePop();
    };

    const onKeyDown = (ev) => {
      if (isOpen && ev?.key === 'Escape') closePop();
    };

    const onResize = () => {
      if (isOpen && popSr) positionPop(popSr.querySelector('.pop'));
    };

    const bindGlobal = () => {
      if (docBound || !D || !W) return;
      D.addEventListener?.('pointerdown', onDocPointerDown, true);
      W.addEventListener?.('keydown', onKeyDown);
      W.addEventListener?.('resize', onResize);
      try { W.__agPrismBillingPillOpen = openPop; W.__agPrismBillingPillInst = { open: openPop, close: closePop, refresh: () => fetchSummary() }; } catch {}
      docBound = true;
    };

    const mount = () => {
      if (isDead() || !D) return false;
      ensurePillCss();
      const bar = D.querySelector?.(TBAR);
      if (!bar) return false;
      const dup = bar.querySelector?.(`#${PILL_ID}`);
      if (dup && dup !== pillEl) try { dup.remove(); } catch {}
      if (!pillEl) {
        pillEl = D.createElement('button');
        pillEl.id = PILL_ID;
        pillEl.type = 'button';
        pillEl.setAttribute('data-ag-owned', '1');
        pillEl.setAttribute('data-ag-no-i18n', '1');
        pillEl.setAttribute('data-agi18n-ignore', 'true');
        pillEl.setAttribute('translate', 'no');
        pillEl.setAttribute('aria-expanded', 'false');
        pillEl.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (isOpen) closePop();
          else openPop();
        });
        updatePillText();
      }
      const ref = bar.querySelector?.('#ag-prism-theme-toggle')
        || bar.querySelector?.('[data-testid="ag-prism-dock-trigger"]')
        || bar.querySelector?.('[data-testid="toggle-overview-panel"]');
      const okPos = pillEl.parentElement === bar && (!ref || pillEl.nextElementSibling === ref);
      if (!okPos) {
        if (ref && ref.parentElement === bar) bar.insertBefore(pillEl, ref);
        else bar.appendChild(pillEl);
      }
      bindGlobal();
      if (!data) void fetchSummary();
      if (!pollTimer && W?.setInterval) {
        pollTimer = W.setInterval(() => {
          if (!isDead() && !D.hidden) void fetchSummary();
        }, 60000);
      }
      if (isOpen) syncThemeAttrs();
      return true;
    };

    const dispose = () => {
      closePop();
      if (pollTimer && W?.clearInterval) {
        W.clearInterval(pollTimer);
        pollTimer = 0;
      }
      if (docBound && D && W) {
        D.removeEventListener?.('pointerdown', onDocPointerDown, true);
        W.removeEventListener?.('keydown', onKeyDown);
        W.removeEventListener?.('resize', onResize);
        try { if (W.__agPrismBillingPillOpen === openPop) delete W.__agPrismBillingPillOpen; delete W.__agPrismBillingPillInst; } catch {}
        docBound = false;
      }
      try { pillEl?.remove?.(); } catch {}
      try { D?.getElementById?.(PILL_CSS_ID)?.remove?.(); } catch {}
      pillEl = null;
    };

    return {
      mount,
      sync: () => { mount(); syncThemeAttrs(); },
      hasBtn: () => Boolean(pillEl && pillEl.isConnected),
      refresh: () => fetchSummary(),
      open: openPop,
      dispose,
    };
  }

  function mountForDock({ W, D, callDock, isDead }) {
    return createBillingPillController({ W, D, callDock, isDead });
  }

  return { createBillingPillController, mountForDock };
});
