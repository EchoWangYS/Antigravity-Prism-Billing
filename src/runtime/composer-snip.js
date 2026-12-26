// Antigravity-Prism-Billing v1.1.0 — Composer Workbench:
// 1) WeChat-style Screenshot (Keep/Hide Window + Rect/Arrow/Pen/Mosaic/Step annotations)
// 2) Prompt Snippets Drawer (Built-in + Custom CRUD, instant insert into editor)
// 3) One-Click Export Conversation to Markdown + Live Feature Toggles (View Usage / Upgrade Banner)
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
  if (!G || typeof document === 'undefined') return;
  const W = typeof window !== 'undefined' ? window : G;
  const D = document;
  const STYLE_ID = 'ag-prism-snip-css';
  const MENU_ID = 'ag-prism-snip-menu';
  const TOAST_ID = 'ag-prism-snip-toast';
  const BTN_ATTR = 'data-ag-prism-snip-group';
  const PREF_HIDE_KEY = 'agPrism.snipHideWindow.v1';
  const PREFS_KEY = 'agPrism.workbenchPrefs.v1';
  const SNIPPETS_KEY = 'agPrism.promptSnippets.v1';
  const FT_SEL = '.agy-composer-footer,[data-testid="input-box-bottom-toolbar"]';

  if (W.__agPrismComposerSnip?.destroy) {
    try { W.__agPrismComposerSnip.destroy(); } catch {}
  }

  const DEFAULT_PREFS = { showBillingPill: true, hideModelUsage: true, hideUpgradeBanner: true, showSnipBtn: true, showToolsBtn: true };
  const DEFAULT_SNIPPETS = [
    { id: 's1', title: '深度总结提炼', text: '请用结构化要点总结以上内容的核心结论、关键数据与可执行建议，尽量精炼不废话。' },
    { id: 's2', title: '代码审查与优化', text: '请审查这段代码，按严重程度指出潜在 Bug、边界条件漏洞和性能/安全隐患，并给出最小化修改方案。' },
    { id: 's3', title: '逐句润色改写', text: '请帮我润色下面这段文字，保持原意不变，让表达更自然、专业、简洁有力，并附上修改要点：\n\n' },
    { id: 's4', title: '排查报错根因', text: '请分析以下报错的直接原因与根本原因，先给出一句话结论，再提供最稳妥的排查与修复步骤：\n\n' },
    { id: 's5', title: '多方案对比表', text: '请用 Markdown 表格从成本、风险、优缺点和适用场景四个维度对比以下方案，最后给出明确推荐：' },
    { id: 's6', title: '地道英文翻译', text: '请将以下内容翻译为地道、自然的英文表达（避免中式直译），如有专业术语请保持准确：\n\n' },
  ];

  let busy = false;
  let openMenuAnchor = null;
  let openMenuKind = '';
  let toastTimer = null;
  let mo = null;
  let scanTimer = null;
  let destroyed = false;

  const getPrefHide = () => { try { return W.localStorage?.getItem?.(PREF_HIDE_KEY) === '1'; } catch { return false; } };
  const setPrefHide = (v) => { try { W.localStorage?.setItem?.(PREF_HIDE_KEY, v ? '1' : '0'); } catch {} };

  const loadPrefs = () => {
    try {
      const raw = JSON.parse(W.localStorage?.getItem?.(PREFS_KEY) || 'null');
      if (raw && typeof raw === 'object') return { ...DEFAULT_PREFS, ...raw };
    } catch {}
    return { ...DEFAULT_PREFS };
  };
  const savePrefs = (patch) => {
    const next = { ...loadPrefs(), ...patch };
    try { W.localStorage?.setItem?.(PREFS_KEY, JSON.stringify(next)); } catch {}
    applyRootPrefAttrs(next);
    try { W.dispatchEvent?.(new W.CustomEvent('ag-prism:workbench-prefs-changed', { detail: next })); } catch {}
    return next;
  };

  const loadSnippets = () => {
    try {
      const raw = JSON.parse(W.localStorage?.getItem?.(SNIPPETS_KEY) || 'null');
      if (Array.isArray(raw)) return raw;
    } catch {}
    return DEFAULT_SNIPPETS.map((x) => ({ ...x }));
  };
  const saveSnippets = (list) => {
    try { W.localStorage?.setItem?.(SNIPPETS_KEY, JSON.stringify(list)); } catch {}
  };

  function applyRootPrefAttrs(p = loadPrefs()) {
    const h = D.documentElement;
    if (!h) return;
    h.setAttribute('data-ag-prism-hide-billing-pill', p.showBillingPill === false ? '1' : '0');
    h.setAttribute('data-ag-prism-hide-model-usage', p.hideModelUsage ? '1' : '0');
    h.setAttribute('data-ag-prism-hide-upgrade-banner', p.hideUpgradeBanner ? '1' : '0');
    for (const el of D.querySelectorAll(`[${BTN_ATTR}="snip"]`)) el.style.display = p.showSnipBtn ? '' : 'none';
    for (const el of D.querySelectorAll(`[${BTN_ATTR}="tools"]`)) el.style.display = p.showToolsBtn ? '' : 'none';
  }

  function callDock(action, payload) {
    if (typeof W.__agPrismDockCall === 'function') {
      return new Promise((resolve) => {
        const id = Math.floor(Math.random() * 8e7) + 1e7;
        const prev = W.__agPrismDockResolve;
        let done = false;
        const tm = setTimeout(() => {
          if (!done) {
            done = true;
            if (W.__agPrismDockResolve === handler) W.__agPrismDockResolve = prev;
            resolve({ ok: false, error: 'timeout' });
          }
        }, 185000);
        const handler = (rid, res) => {
          if (rid === id) {
            if (!done) { done = true; clearTimeout(tm); resolve(res); }
            if (W.__agPrismDockResolve === handler) W.__agPrismDockResolve = prev;
            return;
          }
          if (typeof prev === 'function') prev(rid, res);
        };
        W.__agPrismDockResolve = handler;
        try { W.__agPrismDockCall(JSON.stringify({ id, action, payload: payload || {} })); }
        catch {
          if (!done) {
            done = true; clearTimeout(tm);
            if (W.__agPrismDockResolve === handler) W.__agPrismDockResolve = prev;
            resolve({ ok: false, error: 'call_failed' });
          }
        }
      });
    }
    const br = W.__agPrismDockBridges || G.__agPrismDockBridges;
    if (br && typeof br.callDock === 'function') return br.callDock(action, payload || {});
    return Promise.resolve({ ok: false, error: 'dock_bridge_unavailable' });
  }

  function showToast(msg, tone) {
    if (!D.body) return;
    let el = D.getElementById(TOAST_ID);
    if (!el) {
      el = D.createElement('div');
      el.id = TOAST_ID;
      el.setAttribute('data-ag-owned', '1');
      D.body.appendChild(el);
    }
    el.className = 'ag-snip-toast' + (tone === 'err' ? ' is-err' : '');
    el.textContent = msg;
    el.classList.add('is-show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.classList.remove('is-show'); }, 2600);
  }

  function ensureStyle() {
    if (D.getElementById(STYLE_ID)) return;
    const st = D.createElement('style');
    st.id = STYLE_ID;
    st.setAttribute('data-ag-owned', '1');
    st.textContent = `
.ag-snip-group{display:inline-flex!important;align-items:center!important;height:28px!important;border-radius:999px!important;border:1px solid color-mix(in srgb,var(--foreground,#64748b) 14%,transparent)!important;background:var(--ag-cs-pill-bg,rgba(255,255,255,.78))!important;box-shadow:0 1px 2px rgba(15,23,42,.06)!important;overflow:hidden!important;flex:none!important;pointer-events:auto!important;vertical-align:middle!important;margin-left:4px!important}
html[data-ag-cs-theme="dark"] .ag-snip-group{background:rgba(255,255,255,.06)!important;border-color:rgba(255,255,255,.12)!important}
.ag-snip-btn,.ag-snip-caret{display:inline-flex!important;align-items:center!important;justify-content:center!important;height:26px!important;border:0!important;background:transparent!important;color:var(--secondary-foreground,#334155)!important;cursor:pointer!important;padding:0!important;margin:0!important;transition:background .15s,color .15s!important;box-shadow:none!important;min-width:0!important}
html[data-ag-cs-theme="dark"] .ag-snip-btn,html[data-ag-cs-theme="dark"] .ag-snip-caret{color:#cbd5e1!important}
.ag-snip-btn{width:26px!important;padding-left:2px!important}
.ag-snip-caret{width:17px!important;border-left:1px solid color-mix(in srgb,var(--foreground,#64748b) 10%,transparent)!important;font-size:9px!important;opacity:.76}
.ag-snip-btn:hover,.ag-snip-caret:hover,.ag-snip-group.is-open .ag-snip-caret,.ag-snip-group.is-open .ag-snip-btn{background:color-mix(in srgb,var(--primary,#3b82f6) 12%,transparent)!important;color:var(--primary,#2563eb)!important;opacity:1}
.ag-snip-group.is-busy{opacity:.58;pointer-events:none!important}
.ag-snip-menu{position:fixed!important;z-index:2147483000!important;min-width:248px;max-width:360px;padding:9px;border-radius:16px;background:radial-gradient(240px 100px at 8% -6%,rgba(59,130,246,.14),transparent 72%),radial-gradient(200px 90px at 94% 0%,rgba(139,92,246,.11),transparent 72%),linear-gradient(168deg,rgba(252,253,255,.84),rgba(241,245,254,.88));backdrop-filter:blur(26px) saturate(175%);-webkit-backdrop-filter:blur(26px) saturate(175%);border:1px solid rgba(37,99,235,.18);box-shadow:0 22px 52px -12px rgba(15,23,42,.26),0 0 0 1px rgba(255,255,255,.72) inset;color:#0f172a;font:12.5px/1.35 "Microsoft YaHei UI",Inter,system-ui,sans-serif;user-select:none;animation:ag-wb-in .16s cubic-bezier(.22,1,.36,1)}
@keyframes ag-wb-in{from{opacity:0;transform:translateY(5px) scale(.97)}to{opacity:1;transform:none}}
html[data-ag-cs-theme="dark"] .ag-snip-menu{background:radial-gradient(240px 100px at 8% -6%,rgba(59,130,246,.20),transparent 72%),radial-gradient(200px 90px at 94% 0%,rgba(168,85,247,.15),transparent 72%),linear-gradient(168deg,rgba(19,23,35,.84),rgba(11,14,23,.90));border-color:rgba(92,198,252,.22);box-shadow:0 24px 58px -12px rgba(0,0,0,.68),0 0 0 1px rgba(255,255,255,.08) inset;color:#eef2ff}
.ag-snip-item{display:flex;align-items:flex-start;gap:9px;width:100%;padding:7px 9px;border:0;border-radius:10px;background:transparent;color:inherit;text-align:left;cursor:pointer;transition:background .13s;min-width:0}
.ag-snip-item:hover{background:rgba(59,130,246,.11)}
.ag-snip-item-ico{width:16px;height:16px;margin-top:1px;flex:none;color:#2563eb}
html[data-ag-cs-theme="dark"] .ag-snip-item-ico{color:#60a5fa}
.ag-snip-item-body{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}
.ag-snip-item-title{font-weight:600;font-size:12.5px;display:flex;align-items:center;justify-content:space-between;gap:8px}
.ag-snip-item-sub{font-size:11px;opacity:.66;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ag-snip-kbd{font:500 10px/1 ui-monospace,Consolas,monospace;opacity:.66;padding:2.5px 6px;border-radius:5px;background:rgba(100,116,139,.14)}
.ag-snip-check{font-size:11px;color:#2563eb;font-weight:700}
html[data-ag-cs-theme="dark"] .ag-snip-check{color:#60a5fa}
.ag-wb-tabs{display:flex;gap:4px;padding:3px;margin-bottom:8px;border-radius:10px;background:rgba(100,116,139,.11);border:1px solid rgba(100,116,139,.12)}
.ag-wb-tab{flex:1;border:0;border-radius:7px;padding:5.5px 8px;background:transparent;color:inherit;font:600 11.5px/1.2 inherit;cursor:pointer;opacity:.72;transition:all .14s}
.ag-wb-tab.on{background:rgba(255,255,255,.88);color:#0f172a;opacity:1;box-shadow:0 2px 6px rgba(15,23,42,.10)}
html[data-ag-cs-theme="dark"] .ag-wb-tab.on{background:linear-gradient(135deg,rgba(59,130,246,.30),rgba(139,92,246,.22));color:#f8fafc}
.ag-wb-list{display:flex;flex-direction:column;gap:4px;max-height:260px;overflow-y:auto;padding-right:2px}
.ag-wb-list::-webkit-scrollbar{width:4px}
.ag-wb-list::-webkit-scrollbar-thumb{background:rgba(100,116,139,.28);border-radius:99px}
.ag-wb-row{display:flex;align-items:center;gap:2px;border-radius:10px;background:rgba(255,255,255,.45);border:1px solid rgba(15,23,42,.06);padding-right:4px;transition:border-color .13s,background .13s}
html[data-ag-cs-theme="dark"] .ag-wb-row{background:rgba(255,255,255,.04);border-color:rgba(255,255,255,.07)}
.ag-wb-row:hover{border-color:rgba(59,130,246,.32)}
.ag-wb-acts{display:inline-flex;align-items:center;gap:1px;flex:none;opacity:.68;transition:opacity .12s}
.ag-wb-row:hover .ag-wb-acts{opacity:1}
.ag-wb-act{border:0;background:transparent;color:inherit;width:21px;height:21px;border-radius:6px;cursor:pointer;font-size:11.5px;display:inline-flex;align-items:center;justify-content:center;padding:0;opacity:.78;transition:background .12s,color .12s,opacity .12s}
.ag-wb-act:hover:not(:disabled){background:rgba(59,130,246,.15);color:#2563eb;opacity:1}
html[data-ag-cs-theme="dark"] .ag-wb-act:hover:not(:disabled){color:#93c5fd}
.ag-wb-act:disabled{opacity:.24;cursor:default}
.ag-wb-act.del:hover{background:rgba(239,68,68,.16);color:#ef4444}
.ag-wb-form{display:flex;flex-direction:column;gap:6px;margin-top:8px;padding:8px;border-radius:10px;background:rgba(255,255,255,.55);border:1px solid rgba(59,130,246,.22)}
html[data-ag-cs-theme="dark"] .ag-wb-form{background:rgba(0,0,0,.22);border-color:rgba(96,165,250,.24)}
.ag-wb-form-hd{font-size:11px;font-weight:700;opacity:.78}
.ag-wb-inp,.ag-wb-ta{width:100%;box-sizing:border-box;border:1px solid rgba(100,116,139,.26);border-radius:8px;padding:6px 8px;font:12px/1.4 inherit;background:rgba(255,255,255,.85);color:inherit;outline:none}
.ag-wb-inp:focus,.ag-wb-ta:focus{border-color:#3b82f6}
html[data-ag-cs-theme="dark"] .ag-wb-inp,html[data-ag-cs-theme="dark"] .ag-wb-ta{background:rgba(10,14,24,.6)}
.ag-wb-ta{min-height:64px;resize:vertical}
.ag-wb-foot{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:8px;padding-top:8px;border-top:1px solid rgba(100,116,139,.14);flex-wrap:wrap}
.ag-wb-btn{border:1px solid rgba(100,116,139,.22);border-radius:8px;padding:4.5px 9px;background:rgba(255,255,255,.45);color:inherit;font:600 11.5px/1.2 inherit;cursor:pointer;transition:all .13s}
html[data-ag-cs-theme="dark"] .ag-wb-btn{background:rgba(255,255,255,.06)}
.ag-wb-btn:hover{background:rgba(59,130,246,.12);border-color:rgba(59,130,246,.42)}
.ag-wb-btn.pri{background:linear-gradient(135deg,#2563eb,#4f46e5);border-color:transparent;color:#fff}
.ag-wb-btn.pri:hover{filter:brightness(1.08)}
.ag-wb-tog{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 9px;border-radius:9px;cursor:pointer;font-size:12px;transition:background .12s}
.ag-wb-tog:hover{background:rgba(59,130,246,.09)}
.ag-wb-tog input{accent-color:#2563eb;width:14px;height:14px;cursor:pointer}
.ag-snip-toast{position:fixed!important;left:50%;bottom:84px;transform:translate(-50%,10px);z-index:2147483001!important;padding:8px 15px;border-radius:999px;background:rgba(15,23,42,.90);backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,.12);color:#f8fafc;font:12px/1.3 "Microsoft YaHei UI",Inter,sans-serif;box-shadow:0 12px 30px rgba(0,0,0,.32);opacity:0;pointer-events:none;transition:opacity .18s,transform .18s}
.ag-snip-toast.is-show{opacity:1;transform:translate(-50%,0)}
.ag-snip-toast.is-err{background:rgba(185,28,28,.94)}
html[data-ag-prism-hide-billing-pill="1"] #ag-prism-billing-pill{display:none!important}
html[data-ag-prism-hide-model-usage="1"] [data-testid="model-selector-panel"] [data-testid="model-selector-view-usage"],
html[data-ag-prism-hide-model-usage="1"] [data-testid="model-selector-panel"] [data-ag-prism-hide-usage="1"]{display:none!important}
html[data-ag-prism-hide-upgrade-banner="1"] [data-testid="model-selector-panel"] [data-ag-prism-hide-upgrade="1"]{display:none!important}
`;
    (D.head || D.documentElement).appendChild(st);
  }

  function closeMenu() {
    const m = D.getElementById(MENU_ID);
    if (m) m.remove();
    if (openMenuAnchor) {
      openMenuAnchor.classList.remove('is-open');
      openMenuAnchor = null;
      openMenuKind = '';
    }
  }

  function placeMenu(menu, anchorEl) {
    D.body.appendChild(menu);
    const rect = anchorEl.getBoundingClientRect();
    const mw = menu.offsetWidth || 260;
    const mh = menu.offsetHeight || 160;
    let left = rect.left;
    if (left + mw > W.innerWidth - 10) left = Math.max(10, W.innerWidth - mw - 10);
    let top = rect.top - mh - 8;
    if (top < 10) top = rect.bottom + 8;
    menu.style.left = Math.round(left) + 'px';
    menu.style.top = Math.round(top) + 'px';
  }

  function base64ToPngFile(base64, fileName) {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new File([bytes], fileName || 'screenshot.png', { type: 'image/png' });
  }

  function attachPngToComposer(composerRoot, file) {
    const scope = composerRoot || D;
    const dt = new DataTransfer();
    dt.items.add(file);
    const fileInput =
      scope.querySelector?.('.agy-composer-footer input[type="file"]') ||
      scope.querySelector?.('input[type="file"]') ||
      D.querySelector?.('.agy-composer-footer input[type="file"]');
    if (fileInput) {
      try {
        fileInput.files = dt.files;
        fileInput.dispatchEvent(new Event('input', { bubbles: true }));
        fileInput.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      } catch {}
    }
    const editor =
      scope.querySelector?.('[data-lexical-editor="true"],[contenteditable="true"],textarea') ||
      D.querySelector?.('[data-lexical-editor="true"],[contenteditable="true"],textarea');
    if (editor) {
      try {
        editor.focus?.();
        editor.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt }));
        return true;
      } catch {}
    }
    return false;
  }

  function insertTextToComposer(composerRoot, text) {
    const scope = composerRoot || D;
    const ed =
      scope.querySelector?.('[data-lexical-editor="true"],[contenteditable="true"],textarea') ||
      D.querySelector?.('[data-lexical-editor="true"],[contenteditable="true"],textarea');
    if (!ed) return false;
    try {
      ed.focus?.();
      if (/TEXTAREA|INPUT/i.test(ed.tagName)) {
        const start = ed.selectionStart ?? ed.value.length;
        const end = ed.selectionEnd ?? ed.value.length;
        ed.value = ed.value.slice(0, start) + text + ed.value.slice(end);
        ed.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
      }
      if (typeof D.execCommand === 'function' && D.execCommand('insertText', false, text)) {
        return true;
      }
      const dt = new DataTransfer();
      dt.setData('text/plain', text);
      ed.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt }));
      return true;
    } catch {
      return false;
    }
  }

  async function exportConversationMarkdown() {
    const view = D.querySelector('[data-testid="conversation-view"]') || D.querySelector('[data-testid="autoscroll-viewport"]') || D;
    const nodes = view.querySelectorAll('[data-testid="user-message-bubble"],[data-testid="planner-response-text"],[data-testid="agent-response"]');
    const blocks = [];
    for (const n of nodes) {
      if (n.closest('[data-testid="thinking-collapsible-trigger"],[data-op-thought="1"]')) continue;
      const tid = n.getAttribute('data-testid') || '';
      const raw = String(n.innerText || n.textContent || '').trim();
      if (!raw) continue;
      const role = tid === 'user-message-bubble' ? '## 🧑 用户' : '## 🤖 Antigravity';
      blocks.push(`${role}\n\n${raw}`);
    }
    if (!blocks.length) {
      showToast('当前页面暂无可导出的对话内容', 'err');
      return;
    }
    const title = String(D.title || 'Antigravity 对话记录').replace(/\s*-\s*Antigravity\s*$/i, '').trim() || 'Antigravity 对话记录';
    const md = `# ${title}\n\n> 导出时间：${new Date().toLocaleString('zh-CN')}\n\n---\n\n${blocks.join('\n\n---\n\n')}\n`;
    try { await W.navigator?.clipboard?.writeText?.(md); } catch {}
    try {
      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = D.createElement('a');
      a.href = url;
      const safeTitle = title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 40);
      a.download = `${safeTitle}_${new Date().toISOString().slice(0, 10)}.md`;
      D.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch {}
    showToast(`已导出 ${blocks.length} 条消息为 Markdown 并复制到剪贴板`);
  }

  function setGroupsBusy(flag) {
    for (const g of D.querySelectorAll(`[${BTN_ATTR}="snip"]`)) g.classList.toggle('is-busy', flag);
  }

  async function triggerSnip(hideWindow, composerRoot) {
    if (busy) return;
    closeMenu();
    setPrefHide(hideWindow);
    updateTooltips();
    busy = true;
    setGroupsBusy(true);
    try {
      const res = await callDock('composer-screenshot', { hideWindow: !!hideWindow });
      if (!res || res.ok === false) {
        showToast('截图启动失败：' + String(res?.error || '未知错误'), 'err');
        return;
      }
      if (res.cancelled) return;
      const dims = res.width && res.height ? ` (${res.width}×${res.height})` : '';
      if (res.action === 'insert' && res.base64) {
        const file = base64ToPngFile(res.base64, res.fileName);
        const ok = attachPngToComposer(composerRoot, file);
        showToast(ok ? `已插入截图${dims}，同时已复制到剪贴板` : `截图已复制到剪贴板${dims}，按 Ctrl+V 粘贴`);
      } else if (res.action === 'save') {
        showToast(`已保存截图${dims}到「图片/Antigravity-Screenshots」并复制`);
      } else {
        showToast(`截图已复制到剪贴板${dims}`);
      }
    } catch (err) {
      showToast('截图异常：' + String(err?.message || err), 'err');
    } finally {
      busy = false;
      setGroupsBusy(false);
    }
  }

  function openSnipMenu(groupEl, composerRoot) {
    if (openMenuAnchor === groupEl && openMenuKind === 'snip') { closeMenu(); return; }
    closeMenu();
    openMenuAnchor = groupEl;
    openMenuKind = 'snip';
    groupEl.classList.add('is-open');

    const prefHide = getPrefHide();
    const menu = D.createElement('div');
    menu.id = MENU_ID;
    menu.className = 'ag-snip-menu';
    menu.setAttribute('data-ag-owned', '1');
    menu.setAttribute('role', 'menu');

    const items = [
      {
        hide: false,
        title: '保留窗口截图',
        sub: '支持红框/箭头/画笔/马赛克/序号标注',
        kbd: 'Alt+Shift+A',
        svg: '<rect x="3" y="4" width="14" height="12" rx="2"/><path d="M7 9h6M7 12h4"/>',
      },
      {
        hide: true,
        title: '隐藏窗口截图',
        sub: '最小化本窗口截背后画面，完后自动恢复',
        kbd: 'Alt+Shift+S',
        svg: '<path d="M3 10s3-5 7-5 7 5 7 5-3 5-7 5-7-5-7-5z"/><circle cx="10" cy="10" r="2"/><path d="M3 3l14 14"/>',
      },
    ];
    for (const it of items) {
      const btn = D.createElement('button');
      btn.type = 'button';
      btn.className = 'ag-snip-item';
      btn.setAttribute('role', 'menuitem');
      const checked = prefHide === it.hide;
      btn.innerHTML =
        `<svg class="ag-snip-item-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${it.svg}</svg>` +
        `<span class="ag-snip-item-body">` +
        `<span class="ag-snip-item-title"><span>${it.title}${checked ? ' <span class="ag-snip-check">· 默认</span>' : ''}</span><span class="ag-snip-kbd">${it.kbd}</span></span>` +
        `<span class="ag-snip-item-sub">${it.sub}</span>` +
        `</span>`;
      btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); void triggerSnip(it.hide, composerRoot); });
      menu.appendChild(btn);
    }
    placeMenu(menu, groupEl);
  }

  function openToolsMenu(groupEl, composerRoot, initialTab = 'snippets') {
    if (openMenuAnchor === groupEl && openMenuKind === 'tools') { closeMenu(); return; }
    closeMenu();
    openMenuAnchor = groupEl;
    openMenuKind = 'tools';
    groupEl?.classList?.add?.('is-open');

    let tab = initialTab;
    let editTarget = null; // null | 'new' | snippetId
    const menu = D.createElement('div');
    menu.id = MENU_ID;
    menu.className = 'ag-snip-menu';
    menu.style.width = '338px';
    menu.setAttribute('data-ag-owned', '1');

    const renderBody = () => {
      menu.innerHTML = '';
      const tabs = D.createElement('div');
      tabs.className = 'ag-wb-tabs';
      for (const [id, lbl] of [['snippets', '⚡ 常用提示词'], ['prefs', '⚙ 效率与精简']]) {
        const tb = D.createElement('button');
        tb.type = 'button';
        tb.className = 'ag-wb-tab' + (tab === id ? ' on' : '');
        tb.textContent = lbl;
        tb.addEventListener('click', (e) => { e.stopPropagation(); tab = id; editTarget = null; renderBody(); });
        tabs.appendChild(tb);
      }
      menu.appendChild(tabs);

      if (tab === 'snippets') {
        const list = loadSnippets();
        const wrap = D.createElement('div');
        wrap.className = 'ag-wb-list';
        if (!list.length) {
          const emp = D.createElement('div');
          emp.style.cssText = 'padding:14px 8px;text-align:center;opacity:.6;font-size:12px';
          emp.textContent = '暂无提示词，点下方「+ 新增」或「恢复默认」';
          wrap.appendChild(emp);
        }
        list.forEach((sn, idx) => {
          const row = D.createElement('div');
          row.className = 'ag-wb-row';
          const btn = D.createElement('button');
          btn.type = 'button';
          btn.className = 'ag-snip-item';
          btn.style.padding = '6px 8px';
          btn.innerHTML = `<span class="ag-snip-item-body"><span class="ag-snip-item-title">${sn.title}</span><span class="ag-snip-item-sub">${sn.text.replace(/\n/g, ' ')}</span></span>`;
          btn.addEventListener('click', (e) => {
            e.preventDefault(); e.stopPropagation();
            const ok = insertTextToComposer(composerRoot, sn.text);
            closeMenu();
            showToast(ok ? `已插入「${sn.title}」` : '请先点击输入框再插入', ok ? 'ok' : 'err');
          });
          const acts = D.createElement('div');
          acts.className = 'ag-wb-acts';
          const mkAct = (txt, title, cls, dis, fn) => {
            const b = D.createElement('button');
            b.type = 'button'; b.className = 'ag-wb-act' + (cls ? ' ' + cls : '');
            b.title = title; b.textContent = txt; b.disabled = !!dis;
            b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
            return b;
          };
          acts.appendChild(mkAct('↑', '上移', '', idx === 0, () => {
            const nx = [...list]; [nx[idx - 1], nx[idx]] = [nx[idx], nx[idx - 1]];
            saveSnippets(nx); renderBody();
          }));
          acts.appendChild(mkAct('↓', '下移', '', idx === list.length - 1, () => {
            const nx = [...list]; [nx[idx], nx[idx + 1]] = [nx[idx + 1], nx[idx]];
            saveSnippets(nx); renderBody();
          }));
          acts.appendChild(mkAct('✎', '编辑提示词', '', false, () => {
            editTarget = sn.id; renderBody();
          }));
          acts.appendChild(mkAct('×', '删除模板', 'del', false, () => {
            const nx = list.filter((x) => x.id !== sn.id);
            if (editTarget === sn.id) editTarget = null;
            saveSnippets(nx); renderBody();
          }));
          row.appendChild(btn);
          row.appendChild(acts);
          wrap.appendChild(row);
        });
        menu.appendChild(wrap);

        if (editTarget !== null) {
          const editingItem = editTarget === 'new' ? null : list.find((x) => x.id === editTarget);
          const form = D.createElement('div');
          form.className = 'ag-wb-form';
          const hd = D.createElement('div');
          hd.className = 'ag-wb-form-hd';
          hd.textContent = editingItem ? `正在编辑「${editingItem.title}」` : '新增常用提示词模板';
          const tInp = D.createElement('input');
          tInp.className = 'ag-wb-inp';
          tInp.placeholder = '模板名称（如：论文降重润色）';
          tInp.value = editingItem ? editingItem.title : '';
          const cTa = D.createElement('textarea');
          cTa.className = 'ag-wb-ta';
          cTa.placeholder = '输入点击后要插入到输入框的提示词内容…';
          cTa.value = editingItem ? editingItem.text : '';
          const row = D.createElement('div');
          row.style.cssText = 'display:flex;justify-content:flex-end;gap:6px';
          const cancelB = D.createElement('button');
          cancelB.type = 'button'; cancelB.className = 'ag-wb-btn'; cancelB.textContent = '取消';
          cancelB.addEventListener('click', (e) => { e.stopPropagation(); editTarget = null; renderBody(); });
          const saveB = D.createElement('button');
          saveB.type = 'button'; saveB.className = 'ag-wb-btn pri'; saveB.textContent = editingItem ? '保存修改' : '保存模板';
          saveB.addEventListener('click', (e) => {
            e.stopPropagation();
            const title = tInp.value.trim();
            const text = cTa.value.trim();
            if (!title || !text) { showToast('请填写名称和提示词内容', 'err'); return; }
            if (editingItem) {
              saveSnippets(list.map((x) => (x.id === editingItem.id ? { ...x, title, text } : x)));
              showToast(`已更新「${title}」`);
            } else {
              saveSnippets([{ id: 'u_' + Date.now(), title, text }, ...list]);
              showToast(`已新增「${title}」`);
            }
            editTarget = null;
            renderBody();
          });
          row.appendChild(cancelB); row.appendChild(saveB);
          form.appendChild(hd); form.appendChild(tInp); form.appendChild(cTa); form.appendChild(row);
          menu.appendChild(form);
          setTimeout(() => tInp.focus(), 20);
        } else {
          const foot = D.createElement('div');
          foot.className = 'ag-wb-foot';
          const leftG = D.createElement('div');
          leftG.style.cssText = 'display:inline-flex;gap:5px';
          const addB = D.createElement('button');
          addB.type = 'button'; addB.className = 'ag-wb-btn pri'; addB.textContent = '+ 新增';
          addB.addEventListener('click', (e) => { e.stopPropagation(); editTarget = 'new'; renderBody(); });
          const rstB = D.createElement('button');
          rstB.type = 'button'; rstB.className = 'ag-wb-btn'; rstB.title = '恢复内置 6 套默认提示词'; rstB.textContent = '↺ 恢复默认';
          rstB.addEventListener('click', (e) => {
            e.stopPropagation();
            saveSnippets(DEFAULT_SNIPPETS.map((x) => ({ ...x })));
            showToast('已恢复默认常用提示词');
            renderBody();
          });
          leftG.appendChild(addB); leftG.appendChild(rstB);
          const expB = D.createElement('button');
          expB.type = 'button'; expB.className = 'ag-wb-btn'; expB.textContent = '📄 导出 .md';
          expB.addEventListener('click', (e) => { e.stopPropagation(); closeMenu(); void exportConversationMarkdown(); });
          foot.appendChild(leftG); foot.appendChild(expB);
          menu.appendChild(foot);
        }
      } else {
        const p = loadPrefs();
        const mkTog = (key, label) => {
          const lbl = D.createElement('label');
          lbl.className = 'ag-wb-tog';
          const sp = D.createElement('span');
          sp.textContent = label;
          const cb = D.createElement('input');
          cb.type = 'checkbox';
          cb.checked = !!p[key];
          cb.addEventListener('change', () => {
            savePrefs({ [key]: cb.checked });
            hideModelMenuClutter();
          });
          lbl.appendChild(sp); lbl.appendChild(cb);
          return lbl;
        };
        menu.appendChild(mkTog('showBillingPill', '显示顶栏「额度与账单」胶囊'));
        menu.appendChild(mkTog('hideModelUsage', '隐藏模型菜单「查看用量明细」'));
        menu.appendChild(mkTog('hideUpgradeBanner', '隐藏「Upgrade to AI Ultra」广告栏'));
        menu.appendChild(mkTog('showSnipBtn', '显示输入框 ✂ 截图按钮'));

        // Atmosphere quick switcher
        const atmApi = W.__agPrismAtmosphere;
        if (atmApi && typeof atmApi.getPrefs === 'function') {
          const ap = atmApi.getPrefs();
          const aWrap = D.createElement('div');
          aWrap.style.cssText = 'margin-top:6px;padding:7px 8px;border-radius:10px;background:rgba(100,116,139,.08);display:flex;flex-direction:column;gap:6px';
          const aHd = D.createElement('div');
          aHd.style.cssText = 'display:flex;align-items:center;justify-content:space-between;font-size:11.5px;font-weight:600';
          aHd.innerHTML = '<span>🪟 氛围窗景特效</span>';
          const sndB = D.createElement('button');
          sndB.type = 'button';
          sndB.className = 'ag-wb-btn' + (ap.sound ? ' pri' : '');
          sndB.style.cssText = 'padding:2px 7px;font-size:10.5px';
          sndB.textContent = ap.sound ? '🔊 音效开' : '🔇 静音';
          sndB.disabled = ap.mode === 'off';
          sndB.addEventListener('click', (e) => { e.stopPropagation(); atmApi.setPrefs({ sound: !ap.sound }); renderBody(); });
          aHd.appendChild(sndB);
          const aRow = D.createElement('div');
          aRow.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap';
          for (const [m, lb] of [['off', '关'], ['rain', '🌧大雨'], ['snow', '❄️大雪'], ['firefly', '✨星夜'], ['sakura', '🌸落樱']]) {
            const b = D.createElement('button');
            b.type = 'button';
            b.className = 'ag-wb-btn' + (ap.mode === m ? ' pri' : '');
            b.style.cssText = 'padding:3px 7px;font-size:11px;flex:1;min-width:44px';
            b.textContent = lb;
            b.addEventListener('click', (e) => { e.stopPropagation(); atmApi.setPrefs({ mode: m }); renderBody(); });
            aRow.appendChild(b);
          }
          aWrap.appendChild(aHd); aWrap.appendChild(aRow);
          menu.appendChild(aWrap);
        }

        const foot = D.createElement('div');
        foot.className = 'ag-wb-foot';
        const dockB = D.createElement('button');
        dockB.type = 'button'; dockB.className = 'ag-wb-btn'; dockB.textContent = '打开 Prism 设置 ↗';
        dockB.addEventListener('click', (e) => {
          e.stopPropagation(); closeMenu();
          try { W.__agPrismDock?.open?.({ tab: 'workspace', subtab: 'telemetry', highlightSection: 'prism-billing-suite' }); } catch {}
        });
        const expB = D.createElement('button');
        expB.type = 'button'; expB.className = 'ag-wb-btn pri';
        expB.textContent = '📄 导出对话 .md';
        expB.addEventListener('click', (e) => { e.stopPropagation(); closeMenu(); void exportConversationMarkdown(); });
        foot.appendChild(dockB); foot.appendChild(expB);
        menu.appendChild(foot);
      }
    };

    renderBody();
    placeMenu(menu, groupEl || D.querySelector(`[${BTN_ATTR}="tools"]`) || D.querySelector(FT_SEL) || D.body);
  }

  function updateTooltips() {
    const hide = getPrefHide();
    const tip = hide
      ? '截图与标注（默认：隐藏窗口截图 · 点右侧箭头切换）'
      : '截图与标注（默认：保留窗口截图 · 点右侧箭头切换）';
    for (const b of D.querySelectorAll(`[${BTN_ATTR}="snip"] .ag-snip-btn`)) {
      b.title = tip;
      b.setAttribute('aria-label', tip);
    }
  }

  function mountInFooter(ft) {
    if (!ft) return;
    const leftGroup =
      ft.querySelector(':scope > div:nth-child(1)') ||
      ft.querySelector('button[aria-haspopup="menu"]')?.parentElement ||
      ft;
    if (!leftGroup) return;

    const composerRoot = ft.closest('.surface-composer-card,[data-testid="agent-input-box"]') || ft.parentElement || D;
    const prefs = loadPrefs();
    const plusBtn = leftGroup.querySelector(':scope > button[aria-haspopup="menu"]');
    let anchorAfter = plusBtn;

    if (!ft.querySelector(`[${BTN_ATTR}="snip"]`)) {
      const group = D.createElement('span');
      group.className = 'ag-snip-group';
      group.setAttribute(BTN_ATTR, 'snip');
      group.setAttribute('data-ag-owned', '1');
      group.setAttribute('data-ag-no-i18n', '');
      group.setAttribute('translate', 'no');
      if (!prefs.showSnipBtn) group.style.display = 'none';

      const mainBtn = D.createElement('button');
      mainBtn.type = 'button';
      mainBtn.className = 'ag-snip-btn';
      mainBtn.innerHTML =
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/>' +
        '<line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/>' +
        '</svg>';
      mainBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); void triggerSnip(getPrefHide(), composerRoot); });
      mainBtn.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); openSnipMenu(group, composerRoot); });

      const caretBtn = D.createElement('button');
      caretBtn.type = 'button';
      caretBtn.className = 'ag-snip-caret';
      caretBtn.title = '选择截图方式（保留窗口 / 隐藏窗口）';
      caretBtn.setAttribute('aria-label', '选择截图方式');
      caretBtn.textContent = '▾';
      caretBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); openSnipMenu(group, composerRoot); });

      group.appendChild(mainBtn);
      group.appendChild(caretBtn);
      if (anchorAfter && anchorAfter.nextSibling) leftGroup.insertBefore(group, anchorAfter.nextSibling);
      else leftGroup.appendChild(group);
      anchorAfter = group;
    } else {
      anchorAfter = ft.querySelector(`[${BTN_ATTR}="snip"]`);
    }

    if (!ft.querySelector(`[${BTN_ATTR}="tools"]`)) {
      const tGroup = D.createElement('span');
      tGroup.className = 'ag-snip-group';
      tGroup.setAttribute(BTN_ATTR, 'tools');
      tGroup.setAttribute('data-ag-owned', '1');
      tGroup.setAttribute('data-ag-no-i18n', '');
      tGroup.setAttribute('translate', 'no');
      if (!prefs.showToolsBtn) tGroup.style.display = 'none';

      const tBtn = D.createElement('button');
      tBtn.type = 'button';
      tBtn.className = 'ag-snip-btn';
      tBtn.style.width = '28px';
      tBtn.style.paddingLeft = '0';
      tBtn.title = '常用提示词模板 · 导出对话 · 界面精简开关';
      tBtn.setAttribute('aria-label', '常用提示词与工具箱');
      tBtn.innerHTML =
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>' +
        '</svg>';
      tBtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); openToolsMenu(tGroup, composerRoot, 'snippets'); });
      tBtn.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); openToolsMenu(tGroup, composerRoot, 'prefs'); });

      tGroup.appendChild(tBtn);
      if (anchorAfter && anchorAfter.nextSibling) leftGroup.insertBefore(tGroup, anchorAfter.nextSibling);
      else leftGroup.appendChild(tGroup);
    }

    updateTooltips();
  }

  function hideModelMenuClutter() {
    const panels = D.querySelectorAll('[data-testid="model-selector-panel"]');
    for (const panel of panels) {
      // 1) View Usage row
      const items = panel.querySelectorAll('[data-testid="model-selector-view-usage"],[role="menuitem"],.agy-overlay-item,button');
      for (const el of items) {
        if (el.getAttribute('data-ag-prism-hide-usage') !== '1') {
          const isTid = el.getAttribute('data-testid') === 'model-selector-view-usage';
          const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
          if (isTid || /^(?:View Usage|View Model Usage|View Usage Details|Usage|查看用量(?:明细)?)$/i.test(txt)) {
            el.setAttribute('data-ag-prism-hide-usage', '1');
            const prev = el.previousElementSibling;
            const next = el.nextElementSibling;
            if (prev && prev.getAttribute('role') === 'separator' && next && next.getAttribute('role') === 'separator') {
              next.setAttribute('data-ag-prism-hide-usage', '1');
            }
          }
        }
      }
      // 2) Upgrade to AI Ultra promo banner footer
      const children = panel.children || [];
      for (const ch of children) {
        if (ch.getAttribute?.('data-ag-prism-hide-upgrade') === '1') continue;
        const txt = String(ch.textContent || '');
        if (/Upgrade to AI Ultra|Higher limits on AI Ultra/i.test(txt) && !ch.querySelector('[data-testid="model-selector-item"]')) {
          ch.setAttribute('data-ag-prism-hide-upgrade', '1');
          const prev = ch.previousElementSibling;
          if (prev && prev.getAttribute('role') === 'separator') {
            prev.setAttribute('data-ag-prism-hide-upgrade', '1');
          }
        }
      }
    }
  }

  function scanFooters() {
    if (destroyed) return;
    ensureStyle();
    applyRootPrefAttrs();
    hideModelMenuClutter();
    for (const ft of D.querySelectorAll(FT_SEL)) {
      if (ft.closest('aside,[hidden],[inert]')) continue;
      mountInFooter(ft);
    }
  }

  function scheduleScan() {
    if (destroyed || scanTimer !== null) return;
    scanTimer = setTimeout(() => { scanTimer = null; scanFooters(); }, 120);
  }

  const onDocClick = (e) => {
    const m = D.getElementById(MENU_ID);
    if (!m) return;
    if (m.contains(e.target) || (openMenuAnchor && openMenuAnchor.contains(e.target))) return;
    closeMenu();
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') { closeMenu(); return; }
    if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey) return;
    const k = String(e.key || '').toLowerCase();
    if (k === 'a' || k === 's') {
      e.preventDefault();
      const activeBox = D.activeElement?.closest?.('.surface-composer-card,[data-testid="agent-input-box"]') || D.querySelector('.surface-composer-card,[data-testid="agent-input-box"]');
      void triggerSnip(k === 's', activeBox);
    }
  };

  D.addEventListener('click', onDocClick, true);
  W.addEventListener('keydown', onKeyDown, true);
  W.addEventListener('blur', closeMenu);

  if (typeof MutationObserver === 'function' && (D.body || D.documentElement)) {
    mo = new MutationObserver(scheduleScan);
    mo.observe(D.body || D.documentElement, { childList: true, subtree: true });
  }
  scanFooters();

  const api = {
    getPrefs: loadPrefs,
    setPrefs: (patch) => { const n = savePrefs(patch); hideModelMenuClutter(); return n; },
    openTools: (tab = 'snippets') => {
      const anchor = D.querySelector(`[${BTN_ATTR}="tools"]`) || D.querySelector(FT_SEL);
      const box = anchor?.closest?.('.surface-composer-card,[data-testid="agent-input-box"]') || D.querySelector('.surface-composer-card,[data-testid="agent-input-box"]');
      openToolsMenu(anchor, box, tab);
    },
    triggerSnip: (hideWindow) => triggerSnip(!!hideWindow, D.querySelector('.surface-composer-card,[data-testid="agent-input-box"]')),
    trigger: (hideWindow) => triggerSnip(!!hideWindow, D.querySelector('.surface-composer-card,[data-testid="agent-input-box"]')),
    exportMarkdown: exportConversationMarkdown,
    destroy: () => {
      destroyed = true;
      closeMenu();
      if (scanTimer !== null) { clearTimeout(scanTimer); scanTimer = null; }
      if (toastTimer !== null) { clearTimeout(toastTimer); toastTimer = null; }
      if (mo) { try { mo.disconnect(); } catch {} mo = null; }
      D.removeEventListener('click', onDocClick, true);
      W.removeEventListener('keydown', onKeyDown, true);
      W.removeEventListener('blur', closeMenu);
      for (const n of D.querySelectorAll(`[${BTN_ATTR}],#${STYLE_ID},#${MENU_ID},#${TOAST_ID}`)) {
        try { n.remove(); } catch {}
      }
      try { delete W.__agPrismComposerSnip; delete G.__agPrismComposerSnip; } catch {}
    },
  };
  W.__agPrismComposerSnip = G.__agPrismComposerSnip = api;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
