// Obsidian Prism Home Studio Panel
(function (G) {
  'use strict';
  if (!G) return;

  const STUDIO_STYLE_ID = 'ag-prism-studio-v101-css';
  const isFn = (v) => typeof v === 'function', isFin = (v) => typeof v === 'number' && Number.isFinite(v);
  const toNum = (v) => { const t = typeof v, n = t === 'number' || t === 'bigint' || t === 'string' ? Number(v) : 0; return isFin(n) ? n : 0; };
  const markNoTr = (e) => { const g = G.__agPrismThirdPartyGuard; if (g?.markNoTranslate) return g.markNoTranslate(e); if (e?.setAttribute) for (const s of 'translate=no,data-no-translate=true,data-ag-localization-skip=true,data-agy-no-translate=true,data-antigravity-zh-skip=1,data-ag-no-i18n=,data-agi18n-ignore=true'.split(',')) { const p = s.split('='); e.setAttribute(p[0], p[1]); } return e; };

  const REMOTE_TITLE_RE = /\[(SSH|WSL|Dev Container|Codespaces|Tunnel|Remote):\s*([^\]]+)\]/i;
  const LOCAL_URI_RE = /^(?:file:\/\/|[a-z]:[\\/])/i;
  const decUri = (v) => { const s = String(v || '').trim(); try { return s ? decodeURIComponent(s) : ''; } catch { return s; } };
  const BAD_PROTO = /^(?:__proto__|constructor|prototype)$/i;
  const packScope = (pfx, v) => { const c = decUri(v).toLowerCase().replace(/[^a-z0-9._:@]+/g, '-').replace(/^-|-$/g, '').slice(0, 64); return !c || BAD_PROTO.test(c) ? '' : `${pfx}:${c}`; };
  const mkRem = (k, v) => (/^ssh(?:-remote)?$/i.test(k) ? packScope('ssh', v) : BAD_PROTO.test(k) || BAD_PROTO.test(v) ? '' : packScope('remote', `${k.toLowerCase()}-${v}`));
  const extractScopeFromUri = (u) => { const s = decUri(u), q = s.match(/[?&#]remoteAuthority=([^&#\s]+)/i)?.[1], t = (q || s).replace(/^vscode-remote:\/\//i, ''), m = t.match(/^([a-z0-9_-]+)\+([^/&#?\s]+)/i); return !m || (!q && t === s && (!/^(?:ssh-remote|wsl|(?:dev|attached|k8s)-container|codespaces|tunnel|vsonline)$/i.test(m[1]) || !'/?&#'.includes(t[m[0].length] || ''))) ? '' : mkRem(m[1], m[2]); };
  const normalizeScopeKey = (raw) => {
    const s = String(raw || '').trim();
    if (!s) return '';
    if (/^local$/i.test(s)) return 'local';
    const pm = s.match(/^(ssh|remote):(.+)$/i);
    if (pm) return packScope(pm[1].toLowerCase(), pm[2]);
    const tm = s.match(REMOTE_TITLE_RE);
    return tm ? mkRem(tm[1], tm[2]) : extractScopeFromUri(s);
  };
  const formatScopeBadge = (sc) => (!sc || sc === 'local' ? '' : sc.startsWith('ssh:') ? 'SSH · ' + sc.slice(4) : sc.startsWith('remote:') ? 'Remote' + (sc.slice(7) ? ' · ' + sc.slice(7) : '') : '');
  const eqId = (a, b) => !!(a && b && String(a).trim().toLowerCase() === String(b).trim().toLowerCase());
  const fixRec = (id, r) => {
    if (!r) return r;
    const s = id || r.cascadeId, sp = eqId(r.parentId, s), sr = eqId(r.rootId, s), sc = eqId(r.rootConversationId, s);
    if (!sp && !sr && !sc) return r;
    const o = { ...r };
    if (sp) o.parentId = '';
    if (sr) delete o.rootId;
    if (sc) delete o.rootConversationId;
    if (!o.parentId) o.subagent = false;
    return o;
  };
  const STUDIO_FB = Object.fromEntries(
    `zh-CN|子代理|Token|蜂群|入|出|额度偏低|余量偏紧|充裕|接下来做什么|，|？|含历史|仅当前|当前|历史|仅本地|仅统计本机已保存会话（不含云端）|包含已删除及离线归档会话的历史用量，用于保持总统计连续|当前正使用本地 Gemini API Key，云端模型额度暂不可用
zh-TW|子代理|Token|蜂群|入|出|額度偏低|餘量偏緊|充裕|接下來做什麼|，|？|含歷史|僅當前|當前|歷史|僅本機|僅統計本機已儲存工作階段（不含雲端）|包含已刪除及離線封存工作階段的歷史用量，用於維持總統計連續|目前正使用本機 Gemini API Key，雲端模型額度暫時無法使用
en|subagents|tokens||in|out|Low Quota|Running Low|Healthy|What's up next|||All|Current|Active|History|Local only|Counts saved local sessions only (excludes cloud)|Includes usage from deleted and archived sessions to keep totals continuous|Using local Gemini API Key — cloud model quotas are unavailable
ja|サブエージェント|トークン||入力|出力|残枠少|残り少なめ|余裕あり|次は何をしますか|、|？|履歴含む|現在のみ|現在|履歴|ローカルのみ|ローカル保存済みセッションのみ集計（クラウド除く）|削除済み・アーカイブ済みセッションの履歴使用量を含め、累計を連続して集計します|ローカルの Gemini API Key を使用中のため、クラウドモデルのクォータは利用できません
ko|서브에이전트|토큰||입력|출력|할당량 부족|잔여량 적음|여유|다음은 무엇을 할까요|||이력 포함|현재만|현재|이력|로컬만|로컬 저장 세션만 집계 (클라우드 제외)|삭제되거나 보관된 세션의 이력 사용량을 포함해 누적 통계를 연속으로 유지합니다|로컬 Gemini API Key를 사용 중이므로 클라우드 모델 할당량을 사용할 수 없습니다
es|subagentes|tokens||entr.|sal.|Cuota baja|Casi agotada|Óptima|¿Qué hacemos ahora|||Todo|Actuales|Activas|Hist.|Solo local|Solo sesiones locales guardadas (sin nube)|Incluye el uso de sesiones eliminadas y archivadas para mantener el total continuo|Usando una API Key local de Gemini — las cuotas de modelos en la nube no están disponibles
fr|sous-agents|tokens||entr.|sort.|Quota bas|Presque épuisé|Optimal|Que faisons-nous ensuite|| ?|Tout|Actuelles|Actives|Hist.|Local|Sessions locales enregistrées uniquement (hors cloud)|Inclut l’utilisation des sessions supprimées et archivées pour garder un total continu|Clé API Gemini locale utilisée — les quotas des modèles cloud sont indisponibles
de|Subagenten|Token||Ein|Aus|Wenig Kontingent|Wird knapp|Reichlich|Was steht als Nächstes an|||Alle|Aktuell|Aktiv|Verlauf|Nur lokal|Nur lokal gespeicherte Sitzungen (ohne Cloud)|Umfasst die Nutzung gelöschter und archivierter Sitzungen für eine fortlaufende Gesamtstatistik|Lokaler Gemini-API-Schlüssel aktiv — Cloud-Modellkontingente sind nicht verfügbar
tr|alt ajan|token||giriş|çıkış|Düşük Kota|Azalıyor|Yeterli|Sırada ne var|||Tümü|Geçerli|Etkin|Geçmiş|Yalnızca yerel|Yalnızca yerel kayıtlı oturumlar (bulut hariç)|Toplamların sürekliliğini korumak için silinen ve arşivlenen oturumların kullanımını içerir|Yerel Gemini API Anahtarı kullanılıyor — bulut model kotaları kullanılamıyor
vi|subagent|token||vào|ra|Quota thấp|Sắp cạn|Dồi dào|Tiếp theo làm gì|||Tất cả|Hiện tại|Đang chạy|Lịch sử|Chỉ cục bộ|Chỉ tính phiên lưu cục bộ (không tính đám mây)|Gồm các phiên đã xóa/lưu trữ để giữ tổng liên tục|Đang dùng Gemini API Key cục bộ — hạn mức mô hình đám mây không khả dụng
pt-BR|subagentes|tokens||entr.|saída|Cota Baixa|Acabando|Saudável|O que vem a seguir|||Todas|Atuais|Ativas|Histórico|Apenas local|Contabiliza só sessões locais salvas (sem nuvem)|Inclui sessões excluídas e arquivadas para manter totais contínuos|Usando Gemini API Key local — as cotas de modelos na nuvem estão indisponíveis`.split('\n').map((s) => { const [lang, ...a] = s.split('|'); a[2] ||= 'Swarm'; a[9] ||= ', '; a[10] ||= '?'; return [lang, a]; })
  );
  const METRIC_FB = Object.fromEntries(
    `zh-CN|总计|计费|计费 Token|统计全部 Token 用量（含缓存读取）|不含免计费缓存读取（Cache Read）
zh-TW|總計|計費|計費 Token|統計全部 Token 用量（含快取讀取）|不含免計費快取讀取（Cache Read）
en|Total|Billable|Billable tokens|Includes all tokens (including cache reads)|Excludes non-billable cache reads
ja|合計|課金|課金トークン|キャッシュ読込を含む総トークン|無料のキャッシュ読込を除外
ko|합계|과금|과금 토큰|캐시 읽기 포함 전체 토큰|무료 캐시 읽기 제외
es|Total|Facturable|Tokens facturables|Incluye lectura de caché|Excluye lecturas de caché gratuitas
fr|Total|Facturé|Jetons facturés|Inclut la lecture du cache|Exclut les lectures de cache gratuites
de|Gesamt|Berechnet|Berechnete Token|Inklusive Cache-Lesevorgängen|Ohne kostenfreie Cache-Lesevorgänge
tr|Toplam|Ücretli|Ücretli token|Önbellek okuma dahil tümü|Ücretsiz önbellek okumalarını hariç tutar
vi|Tổng|Tính phí|Token tính phí|Gồm tất cả token (cả đọc cache)|Không tính lượt đọc cache miễn phí
pt-BR|Total|Cobrável|Tokens cobráveis|Inclui leituras de cache|Exclui leituras de cache gratuitas`.split('\n').map((s) => { const [lang, ...a] = s.split('|'); return [lang, a]; })
  );
  const hasTok = (r, c) => !!(r?.days && (toNum(r.calls) > 0 || Object.values(r.days).some((d) => d && (toNum(d.total || d.tokens) > 0 || (c && toNum(d.calls) > 0)))));
  const sT = (f, m) => G.setTimeout(f, m), cT = (t) => G.clearTimeout(t);
  const hasPersistedTokens = (r) => hasTok(r), hasRealUsage = (r) => hasPersistedTokens(r) || (!r?._do && hasTok(r, 1)), sleep = (ms) => new Promise((r) => sT(r, ms));
  const recTokSum = (r) => { let t = 0; for (const d of Object.values(r?.days || {})) t += toNum(d?.total || d?.tokens); return t; };
  const getDoc = () => (typeof document < 'u' ? document : null), getWin = () => (typeof window < 'u' ? window : G);
  const loadRuntimeMod = (key, relPath) => G[key] || (typeof require === 'function' ? (() => { try { return require(relPath); } catch { return null; } })() : null);
  const getStoreApi = () => loadRuntimeMod('__agPrismHomeStorage', './src/runtime/home-studio-storage.js');
  const getExpandApi = () => loadRuntimeMod('__agPrismHomeExpand', './src/runtime/home-studio-expand.js');
  const getModelsChartApi = () => loadRuntimeMod('__agPrismHomeModelsChart', './src/runtime/home-studio-models-chart.js');

  const createHomeStudioPanelController = (cfg) => {
    const { usageCore, storageUsageCacheKey = 'ag-prism:trajRollup.v1', waitTickMs = 120, getHomeLayout, getLang, uiText, getDisplayName, ensureHooks, canMountRealCanvas, setAttrIfChanged, runGuardedMut } = cfg;
    const scOpt = cfg.scopeKey || '', isHostDead = cfg.isDestroyed;
    let disposed = false;
    const isDestroyed = () => disposed || !!isHostDead?.(), usageRecords = new Map(), replacedGreetings = new Map(), stApi = getStoreApi(), expApi = getExpandApi(), chartApi = getModelsChartApi();
    const isColdRec = (id, r) => (stApi ? stApi.isColdId(id, r) : !!r?._cold);
    let usagePending = null, usageHasData = false, modelsExpanded = false, wasHero = false, localSaveBlocked = false, isExpanded = false, pendingHeroSync = false, lastBridgeOnline = false;
    let lastUsageFetchAt = 0, lastQuotaFetchAt = 0, lastQuotaFailAt = 0, lastQuotaTabTriggerAt = 0, lastManualRefreshAt = 0, lastQuotaCooldownUntil = 0, lastOfflineWaitAt = 0, quotaEpoch = 0, quotaBindingSeq = 0, usageDataEpoch = 0, deferredUsageTimer = 0, heatTipRaf = 0;
    let liveQuotaSnap = null, quotaPending = null, cachedAggData = null, panelSeat = null, panelEl = null, panelBody = null, heatTipEl = null, shownHeatCell = null, pendingHeatCell = null, pendingHeatGrid = null;
    let bookPick = 0.07, activeTab = 'overview', activeRange = 'all', activeWorkspace = 'all', includeArchived = true, metricMode = 'all', detectedCurrentWorkspace = '', lastPanelRenderKey = '', cachedAggKey = '', lastReduxSig = '', curScope = 'local', focusedModelId = '', modelsFocusCtl = null, escBound = false;
    const onEscKey = (ev) => {
      if (ev?.key === 'Escape' && focusedModelId) {
        focusedModelId = '';
        modelsFocusCtl?.setFocus?.('');
        syncEscListener(false);
      }
    };
    const syncEscListener = (want) => {
      const target = getDoc() || getWin();
      if (want && !escBound && isFn(target?.addEventListener)) {
        target.addEventListener('keydown', onEscKey);
        escBound = true;
      } else if (!want && escBound && isFn(target?.removeEventListener)) {
        target.removeEventListener('keydown', onEscKey);
        escBound = false;
      }
    };
    const scopePrefKey = 'ag-prism:homeSessionScope.v1', tokenScopePrefKey = 'agCs.homeTokenScope.v1', HC = 'ag-cs-home-', QC = 'ag-cs-quota-';
    const normStudioLang = (l) => G.__agCsI18nCore?.normalizeLanguage?.(l, 'en') || usageCore?.resolveLang?.(l) || (STUDIO_FB[l] ? l : 'en');
    const studioFb = (l) => STUDIO_FB[normStudioLang(l)] || STUDIO_FB.en;
    const mk = (tag, cls, txt, attrs) => {
      if (txt && typeof txt === 'object') { attrs = txt; txt = null; }
      const e = getDoc().createElement(tag);
      if (cls) e.className = cls;
      if (txt != null) e.textContent = txt;
      if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
      return e;
    };
    const sp = (c, t, a) => mk('span', c, t, a), dv = (c, t, a) => mk('div', c, t, a);
    const bt = (c, t, fn, a) => { const e = mk('button', c, t, a); e.type = 'button'; e.addEventListener('click', fn); return e; };
    const ap = (p, ...cs) => { for (const c of cs) if (c) p.appendChild(c); return p; };
    const mkSv = (d, t, a) => { const n = d.createElementNS('http://www.w3.org/2000/svg', t); for (let i = 0; i < a.length; i += 2) n.setAttribute(a[i], a[i + 1]); return n; };
    const setArch = (r, on) => { const o = { ...r }; if (on) o.archived = true; else delete o.archived; return o; };
    const scopeStorageKey = (sc) => (sc && sc !== 'local' ? `${storageUsageCacheKey}:${sc}` : storageUsageCacheKey);
    const wsUrisOf = (s) => {
      const o = [], tm = s?.trajectoryMetadata;
      for (const w of [...(s?.workspaces || tm?.workspaces || []), s?.workspaceUri, s?.workspacePath, tm?.workspaceUri]) {
        const u = String(typeof w === 'string' ? w : w?.workspaceFolderAbsoluteUri || w?.gitRootAbsoluteUri || w?.uri || w?.path || '').trim();
        if (u && !o.includes(u) && o.length < 4) o.push(u);
      }
      return o;
    };
    const detectScope = (entries, st, bScope) => {
      const w = getWin(), d = getDoc() || w?.document, bn = normalizeScopeKey(bScope);
      for (const c of [scOpt, w?.__agPrismScopeKey, bn, w?.location?.href, d?.title, st?.remoteAuthority, st?.workspace?.uri, st?.workspaceUri]) {
        const sc = normalizeScopeKey(c);
        if (sc && sc !== 'local') return sc;
      }
      if (bn === 'local') return 'local';
      let rem = '', rc = 0, lc = 0;
      for (const [, sum] of entries || []) {
        let rh = '', lh = false;
        for (const u of wsUrisOf(sum)) { const sc = extractScopeFromUri(u); if (sc) { rh = sc; break; } if (LOCAL_URI_RE.test(u)) lh = true; }
        if (rh) { rem ||= rh; rc++; } else if (lh) lc++;
      }
      return rem && rc >= lc ? rem : 'local';
    };
    try { const st = ensureHooks?.()?.store?.getState?.(), ss = st?.trajectorySummaries?.summaries; curScope = detectScope(ss ? Object.entries(ss) : null, st, ''); } catch { curScope = detectScope(null, null, ''); }
    const syncScopeAttr = (sc) => { try { const de = getDoc()?.documentElement; if (de) sc && sc !== 'local' ? setAttrIfChanged(de, 'data-ag-prism-scope', sc) : de.removeAttribute?.('data-ag-prism-scope'); } catch {} };
    syncScopeAttr(curScope);

    const getLs = () => typeof localStorage < 'u' && localStorage;
    try { if (getLs()?.getItem(scopePrefKey) === 'active') includeArchived = false; if (getLs()?.getItem(tokenScopePrefKey) === 'billable') metricMode = 'billable'; } catch {}
    isExpanded = !!expApi?.readExpandedPref?.(getLs());
    const needsQuotaUi = () => activeTab === 'quotas' || (activeTab === 'overview' && isExpanded);
    const cacheStore = stApi?.createScopeCacheStore?.(
      usageRecords, scopeStorageKey, fixRec, hasRealUsage, isDestroyed,
      () => { usageHasData = true; usageDataEpoch += 1; cachedAggKey = ''; if (panelEl?.isConnected) renderHomePanel(); }
    ) || null;
    const loadScopeCache = (sc) => {
      if (cacheStore) { usageHasData = cacheStore.l(sc, () => curScope); if (usageHasData) usageDataEpoch += 1; }
      else { usageRecords.clear(); usageHasData = false; }
    };
    loadScopeCache(curScope);

    let qGen = 0, qCtx;
    const isDegradedQuota = (s) => !!(s && (s.connection === 'degraded' || s.stale));
    const clearQuota = (ctx) => { qCtx = ctx; quotaEpoch++; liveQuotaSnap = quotaPending = null; lastQuotaFetchAt = lastQuotaFailAt = lastManualRefreshAt = 0; return ++qGen; };
    const switchScope = (next) => {
      const norm = normalizeScopeKey(next) || 'local';
      if (norm === curScope) return false;
      clearQuota();
      cacheStore?.x();
      curScope = norm; localSaveBlocked = false; syncScopeAttr(curScope);
      activeWorkspace = 'all'; detectedCurrentWorkspace = cachedAggKey = lastPanelRenderKey = lastReduxSig = ''; lastUsageFetchAt = 0; pendingHeroSync = true; cachedAggData = null; usageDataEpoch += 1;
      loadScopeCache(curScope);
      return true;
    };

    const mkD = () => cacheStore?.m();
    const putRec = (id, r) => { usageRecords.set(id, r); mkD(); };
    const flushUsageCacheNow = () => cacheStore?.f(curScope, localSaveBlocked, lastUsageFetchAt);
    const saveUsageCache = () => cacheStore?.s(() => [curScope, localSaveBlocked, lastUsageFetchAt]);
    if (cacheStore?.d()) saveUsageCache();

    const toSec = (n, o, iso) => toNum(n || o?.seconds) || (typeof (o = typeof o === 'string' ? o : iso) === 'string' ? Math.floor((Date.parse(o) || 0) / 1000) : 0);
    const pickStr = (a, b, c) => String(a || b || c || '').trim();
    const extractMeta = (sum, id) => {
      const tm = sum?.trajectoryMetadata, s = pickStr(id, sum?.id, sum?.cascadeId);
      const workspace = usageCore?.extractWorkspaceId ? usageCore.extractWorkspaceId(sum) : String(sum?.workspace || '');
      const dp = pickStr(tm?.parentConversationId, sum?.parentConversationId, sum?.parentId), rp = pickStr(tm?.rootConversationId, sum?.rootConversationId, sum?.rootId);
      const parentId = dp && !eqId(dp, s) ? dp : rp && s && !eqId(rp, s) ? rp : '';
      return { workspace, u: wsUrisOf(sum), parentId, subagent: !!(parentId || usageCore?.isSubagentSummary?.(sum, s) || (sum?.subagent && !(eqId(dp, s) || (!dp && eqId(rp, s))))), lastModifiedSec: toSec(sum?.lastModifiedSec, sum?.lastModifiedTime, sum?.modifiedAt), createdSec: toSec(sum?.createdSec, sum?.createdTime, sum?.createdAt), stepCount: toNum(sum?.stepCount ?? sum?.steps ?? 0) };
    };
    const advanceCachedCursor = (prev, id, sum, defer) => {
      const m = extractMeta(sum, id), p = fixRec(id, prev), base = { stepCount: m.stepCount, lastModifiedSec: m.lastModifiedSec, workspace: m.workspace || p?.workspace || '', parentId: m.parentId || p?.parentId || '', ...(defer ? { _do: 1 } : null) };
      if (p?.days && hasPersistedTokens(p)) return setArch({ ...p, ...base, subagent: !!(p.subagent || m.subagent) }, false);
      return { cascadeId: String(id || ''), gmCount: 0, subagent: m.subagent, calls: 0, days: {}, ...base };
    };
    const detectCurrentWorkspaceName = (entries) => {
      try {
        const t = getDoc()?.title, c = t && String(t).replace(REMOTE_TITLE_RE, ' ').split(/\s+[-—|]\s+/).map((s) => s.trim()).find((p) => p && !/antigravity/i.test(p) && p.length <= 64);
        if (c && /^[a-zA-Z0-9._\-\u4e00-\u9fa5]+$/.test(c)) return c;
      } catch {}
      let latestSec = 0, latestWs = '';
      for (const [eid, sum] of entries || []) { const m = extractMeta(sum, eid); if (!m.subagent && m.workspace && m.lastModifiedSec >= latestSec) { latestSec = m.lastModifiedSec; latestWs = m.workspace; } }
      return latestWs;
    };
    const inCooldown = (at, ms, now = Date.now()) => at > 0 && now >= at && now - at < ms;
    const hasUsableQuotas = (snap) => Array.isArray(snap?.groups) && snap.groups.some((g) => g && (!usageCore?.quotaWindows || usageCore.quotaWindows(g).length > 0));
    const withTimeout = (fn, ms, onT) => new Promise((res) => {
      let s = 0, t = sT(() => { try { onT?.(); } catch {} done(null); }, ms);
      const done = (v) => { if (!s) { s = 1; cT(t); res(v); } };
      Promise.resolve().then(fn).then((v) => done(v || null), () => done(null));
    });
    const callPrismMetricsBinding = (win, input) => {
      const k = '__agPrismMetricsResolve', reqId = 8e8 + (++quotaBindingSeq), prev = win[k];
      let cb, done, restore = () => { if (!done && (done = 1) && win[k] === cb) prev ? (win[k] = prev) : delete win[k]; };
      return withTimeout(() => new Promise((res) => {
        win[k] = cb = (id, p) => (id === reqId ? (restore(), res(p && typeof p === 'object' ? p : null)) : isFn(prev) && prev(id, p));
        try { win.__agPrismMetricsCall(JSON.stringify({ id: reqId, input })); } catch { restore(); res(null); }
      }), 10500, restore);
    };

    const refreshLiveTelemetrySnapshot = (force = false, opts = null) => {
      if (isDestroyed()) return liveQuotaSnap;
      const win = getWin(), qk = 'quotaContext', chk = (c) => (c && c !== qCtx ? clearQuota(c) : qGen);
      let gen = chk(win.__agPrismMetricsLast?.[qk]);
      if (quotaPending) return quotaPending;
      const isLoc = curScope === 'local', isForce = !!(force || opts?.manual), isDegradedSnap = isDegradedQuota(liveQuotaSnap);
      if (!isForce && ((liveQuotaSnap && !isDegradedSnap && inCooldown(lastQuotaFetchAt, 45000)) || (!opts?.ignoreFailCooldown && inCooldown(lastQuotaFailAt, 15000)))) return liveQuotaSnap;
      const telOff = getDoc()?.documentElement?.getAttribute?.('data-ag-cs-telemetry') === 'off';
      const p = (async () => {
        let ok = 0;
        try {
          const isManualForce = !!opts?.manualQuotaForceRefresh;
          const req = { conversationId: null, force: isForce, quotaRefresh: !!(opts?.quotaRefresh ?? isForce), ...(isManualForce ? { manualQuotaForceRefresh: true } : {}), selectLatest: false };
          const host = win.agPulseHost, hm = isFn(host?.getMetrics) && host.getMetrics, isPH = !!host?.__prismFallback, mb = win.__agPrismMetricsBridge, br = isFn(mb?.getMetrics) && mb, mc = isFn(win.__agPrismMetricsCall), tel = win.__agPrismTelemetry;
          let snap = null;
          const pick = (v) => { if (v?.[qk] || hasUsableQuotas(v) || v?.isUsingLocalGeminiApiKey === true) snap = v; }, wt = (fn, ms) => withTimeout(fn, ms).then(pick), callHm = (ms) => wt(() => host.getMetrics(req), ms);
          if (isLoc && hm && !isPH && (!qGen || telOff || !(br || mc))) await callHm(3000);
          if (!snap && !telOff) {
            if (isPH && hm) await callHm(10500);
            else if (br) await wt(() => br.getMetrics(req), 10500);
            else if (mc) pick(await callPrismMetricsBinding(win, req));
            else if (!hm && isFn(tel?.refresh)) await wt(() => tel.refresh(), 4500);
            if (!snap && !qGen && isLoc) pick(tel?.getLatestSnapshot?.());
          }
          if (gen !== qGen || isDestroyed()) return liveQuotaSnap;
          const prevCtx = qCtx;
          gen = chk(snap?.[qk]);
          if (prevCtx && snap?.[qk] && snap[qk] !== prevCtx) lastQuotaCooldownUntil = 0;
          if (isManualForce && snap?.quotaCooldownMs > 0) lastQuotaCooldownUntil = Date.now() + snap.quotaCooldownMs;
          else if (isManualForce && hasUsableQuotas(snap) && !isDegradedQuota(snap)) lastQuotaCooldownUntil = Date.now() + 60000;
          if (hasUsableQuotas(snap) || snap?.isUsingLocalGeminiApiKey === true) {
            liveQuotaSnap = snap; lastQuotaFailAt = 0; quotaEpoch++; ok = 1;
            if (isDegradedQuota(snap)) lastQuotaFetchAt = lastManualRefreshAt = 0;
            else lastQuotaFetchAt = Date.now();
          }
        } catch {}
        finally { if (gen === qGen) { if (!ok) { lastQuotaFailAt = Date.now(); lastManualRefreshAt = 0; } quotaPending = null; if (!isDestroyed() && needsQuotaUi()) renderHomePanel(); } }
        return liveQuotaSnap;
      })();
      quotaPending = p;
      if (needsQuotaUi()) renderHomePanel();
      return p;
    };

    const scheduleUsageRollupRefresh = (delayMs = 1800) => {
      if (isDestroyed() || getHomeLayout() !== 'studio') return;
      if (!usageHasData && !canMountRealCanvas(getDoc()?.body)) { void refreshUsageRollup(false); return; }
      if (deferredUsageTimer) return;
      const onHome = () => !isDestroyed() && getDoc()?.querySelector('.agy-home') && getHomeLayout() === 'studio';
      deferredUsageTimer = sT(() => {
        deferredUsageTimer = 0;
        if (!onHome()) return;
        const run = () => { if (onHome()) void refreshUsageRollup(false); };
        if (usageHasData && isFn(G.requestIdleCallback)) G.requestIdleCallback(run, { timeout: 2200 });
        else run();
      }, usageHasData ? Math.max(400, delayMs) : 80);
    };

    const inspectReduxDelta = (reduxSums) => {
      let cnt = 0, stepSum = 0, maxMod = 0, newer = false;
      for (const id in reduxSums) {
        const s = reduxSums[id];
        if (!s) continue;
        cnt += 1;
        const sc = toNum(s.stepCount ?? s.steps ?? 0), lm = toSec(s.lastModifiedSec, s.lastModifiedTime, s.modifiedAt);
        stepSum += sc;
        if (lm > maxMod) maxMod = lm;
        const cur = usageRecords.get(id);
        if (!cur || sc > toNum(cur.stepCount) || lm > toNum(cur.lastModifiedSec)) newer = true;
      }
      const sig = `${cnt}:${stepSum}:${maxMod}`;
      return { sig, changed: newer || Boolean(lastReduxSig && sig !== lastReduxSig) };
    };

    const refreshUsageRollup = (force = false) => {
      if (isDestroyed() || !usageCore) return Promise.resolve();
      const h = ensureHooks(), st = h?.store?.getState?.() || {}, reduxSums = st.trajectorySummaries?.summaries || {};
      const scope = detectScope(Object.entries(reduxSums), st);
      if (usagePending?.scope === scope) return usagePending.promise;
      const job = usagePending = { scope };
      job.promise = runRollup(job, force, h, st, reduxSums).finally(() => { if (usagePending === job) usagePending = null; });
      return job.promise;
    };
    const runRollup = async (job, force, h, st, reduxSums) => {
      switchScope(job.scope);
      const liveSnapProm = refreshLiveTelemetrySnapshot(force);
      if (!h) { if (!usageHasData) { usageHasData = true; renderHomePanel(); } return; }
      const now = Date.now(), win = getWin(), usageBridge = win?.__agPrismUsageBridge;
      const bridgeOnlineNow = !!usageBridge?.isOnline?.(), reduxDelta = inspectReduxDelta(reduxSums);
      const needFreshSync = pendingHeroSync || (bridgeOnlineNow && !lastBridgeOnline) || (bridgeOnlineNow && reduxDelta.changed);
      if (!force && usageHasData && !needFreshSync && now - lastUsageFetchAt < 60000) return;

      if (!usageHasData && canMountRealCanvas(getDoc()?.body) && usageBridge && !usageBridge.isOnline?.() && !inCooldown(lastOfflineWaitAt, 15000)) {
        const wTick = Math.max(5, toNum(waitTickMs) || 120);
        renderHomePanel();
        for (let w = 0; w < 10 && !isDestroyed() && !usageBridge.isOnline?.(); w++) await sleep(wTick);
        if (isDestroyed() || usagePending !== job) return;
        if (usageBridge.isOnline?.()) !liveQuotaSnap && refreshLiveTelemetrySnapshot(true, { ignoreFailCooldown: true });
        else lastOfflineWaitAt = Date.now();
      }

      const sumsMap = new Map();
      for (const id in reduxSums) if (reduxSums[id]) sumsMap.set(id, reduxSums[id]);
      let seededCache = false, bridgeScopeKey = '', bridgeRecs = null, listed = false, canPrune = false;
      const bridgeOnline = !!usageBridge?.isOnline?.();
      if (bridgeOnline && isFn(usageBridge.listSummaries)) {
        try {
          const sr = await usageBridge.listSummaries(8000);
          const bs = sr?.ok === true && sr.summaries;
          if (!bs || typeof bs !== 'object') throw new Error('summary unavailable');
          const bList = Array.isArray(bs) ? bs : Object.entries(bs).map(([k, v]) => ({ id: k, ...v }));
          for (const it of bList) {
            const sid = String(it?.id || it?.cascadeId || '').trim();
            if (!sid) throw new Error('invalid summary');
            if (!sumsMap.has(sid)) sumsMap.set(sid, it);
            else {
              const cur = { ...sumsMap.get(sid) }, im = extractMeta(it, sid), cm = extractMeta(cur, sid);
              if (it.workspace && !cur.workspace && !cur.workspaces) cur.workspace = it.workspace;
              if (im.u.length && !cur.workspaces) cur.workspaces = im.u;
              if (im.parentId && !cm.parentId) cur.parentId = im.parentId;
              if (it.dbMtimeSec > 0) cur.dbMtimeSec ||= it.dbMtimeSec;
              if (it.dbSize > 0) cur.dbSize ||= it.dbSize;
              if (it.diskUnchanged) cur.diskUnchanged = true;
              if (!cm.stepCount && im.stepCount > 0) cur.stepCount = im.stepCount;
              sumsMap.set(sid, cur);
            }
          }
          if (typeof sr.scopeKey === 'string') bridgeScopeKey = normalizeScopeKey(sr.scopeKey);
          listed = true;
          canPrune = !sr.incomplete;
          if (Array.isArray(sr.records)) bridgeRecs = canPrune ? sr.records : sr.records.filter(r => !r?.archived);
        } catch { /* Retain the last good snapshot while the bridge recovers. */ }
      } else if (!liveQuotaSnap) { try { await liveSnapProm; } catch {} }
      if (isDestroyed() || usagePending !== job) return;

      const resolvedScope = detectScope([...sumsMap], st, bridgeScopeKey);
      if (switchScope(resolvedScope)) void refreshLiveTelemetrySnapshot(force);
      if (listed) { lastUsageFetchAt = now; pendingHeroSync = false; }
      else if (bridgeOnline) pendingHeroSync = true;
      if (canPrune && cacheStore?.c(bridgeRecs)) seededCache = true;
      for (const hit of bridgeRecs || []) {
        if (!hit?.id || !hit.record?.days) continue;
        const cur = usageRecords.get(hit.id);
        let cr = fixRec(hit.id, hit.record);
        if (hit.forkSliced && !cr.forkSliced) cr = { ...cr, forkSliced: 1 };
        if (!!hit.archived !== !!cr.archived) cr = setArch(cr, !!hit.archived);
        const curDayN = Object.keys(cur?.days || {}).length, nextDayN = Object.keys(cr.days || {}).length;
        const forkHeal = Boolean(cur && cr.forkSliced && !cur.forkSliced);
        const hasUsageUpgrade = Boolean(cur && (forkHeal || (hasRealUsage(cr) && (cur._do || !hasRealUsage(cur) || toNum(cr.stepCount) > toNum(cur.stepCount) || toNum(cr.lastModifiedSec) > toNum(cur.lastModifiedSec) || recTokSum(cr) > recTokSum(cur) || toNum(cr.calls) > toNum(cur.calls) || nextDayN > curDayN))));
        if (!cur || fixRec(hit.id, cur) !== cur || !!cur.archived !== !!cr.archived || hasUsageUpgrade) { putRec(hit.id, cr); seededCache = true; }
      }

      for (const c of (curScope === 'local' && liveQuotaSnap?.conversations) || []) if (c?.id && !sumsMap.has(c.id)) sumsMap.set(c.id, { stepCount: toNum(c.steps), subagent: !!c.subagent, parentId: c.parentConversationId, rootId: c.rootConversationId, workspace: c.workspace, modifiedAt: c.modifiedAt });
      const entries = [...sumsMap], rawTitle = String((getDoc() || win?.document)?.title || '').trim();
      localSaveBlocked = curScope === 'local' && !!(usageBridge && !bridgeOnline) && (!rawTitle || /^antigravity$/i.test(rawTitle)) && ![scOpt, win?.__agPrismScopeKey, bridgeScopeKey].some(normalizeScopeKey) && !entries.some(([, s]) => wsUrisOf(s).some((u) => LOCAL_URI_RE.test(u)));
      detectedCurrentWorkspace = detectCurrentWorkspaceName(entries) || detectedCurrentWorkspace;
      if (!entries.length) { usageHasData = true; lastBridgeOnline = bridgeOnline; lastReduxSig = reduxDelta.sig; if (seededCache || cacheStore?.h()) { mkD(); usageDataEpoch += 1; saveUsageCache(); } renderHomePanel(); return; }

      const presentIds = new Set(), mergeMeta = (o, m) => ({ ...o, workspace: o.workspace || m.workspace || '', parentId: o.parentId || m.parentId || '' });
      let patchedMeta = seededCache || !!cacheStore?.h(), deletedAny = false;
      for (const [id, sum] of entries) {
        presentIds.add(id);
        if (sum?.dormant) continue;
        const m = extractMeta(sum, id), c = usageRecords.get(id);
        if (c && hasRealUsage(c)) {
          const nc = fixRec(id, c);
          if (nc !== c || nc.archived || (m.subagent && !nc.subagent) || (m.workspace && !nc.workspace) || (m.parentId && !nc.parentId)) {
            putRec(id, setArch(mergeMeta({ ...nc, subagent: !!(nc.subagent || m.subagent) }, m), false));
            patchedMeta = true;
          }
        } else if (!c || c.archived || (c._do && Object.keys(c.days || {}).length > 0) || toNum(c.stepCount) !== m.stepCount || toNum(c.lastModifiedSec) !== m.lastModifiedSec || (m.subagent && !c.subagent) || (m.workspace && !c.workspace) || (m.parentId && !c.parentId)) {
          putRec(id, advanceCachedCursor(c, id, sum, true));
          patchedMeta = true;
        }
      }
      if (canPrune && entries.length) {
        for (const oldId of [...usageRecords.keys()]) {
          if (presentIds.has(oldId)) continue;
          const oldRec = usageRecords.get(oldId);
          if (isColdRec(oldId, oldRec)) continue;
          if (oldRec?.subagent && oldRec?.parentId && presentIds.has(oldRec.parentId)) { if (oldRec.archived) { putRec(oldId, setArch(oldRec, false)); patchedMeta = true; } continue; }
          if (hasPersistedTokens(oldRec)) { if (!oldRec.archived) { putRec(oldId, setArch(oldRec, true)); patchedMeta = true; } continue; }
          usageRecords.delete(oldId); deletedAny = true; mkD();
        }
      }
      if (deletedAny || patchedMeta) { mkD(); usageDataEpoch += 1; }
      usageHasData = true;
      lastBridgeOnline = bridgeOnline;
      lastReduxSig = reduxDelta.sig;
      if (patchedMeta || deletedAny) saveUsageCache();
      renderHomePanel();
    };

    const syncGreeting = (inHero) => {
      if (inHero && !wasHero) { if (!usageHasData) bookPick = Math.random(); pendingHeroSync = true; if (getHomeLayout() === 'studio') scheduleUsageRollupRefresh(usageHasData ? 500 : 1800); }
      else if (!inHero && deferredUsageTimer) deferredUsageTimer = (cT(deferredUsageTimer), 0);
      wasHero = !!inHero;
      const h1 = getDoc()?.querySelector('[data-testid="home-greeting"] h1');
      if (!h1) return;
      if (getHomeLayout() !== 'studio') {
        h1.removeAttribute('data-ag-no-i18n');
        const orig = replacedGreetings.get(h1);
        if (orig) { if (h1.textContent !== orig.host) h1.textContent = orig.host; replacedGreetings.delete(h1); }
        return;
      }
      const name = getDisplayName(), fb = studioFb(getLang()), target = fb[8] + (name ? fb[9] + name : '') + fb[10];
      setAttrIfChanged(h1, 'data-ag-no-i18n', '');
      if (h1.textContent !== target) {
        const prev = replacedGreetings.get(h1);
        replacedGreetings.set(h1, { host: prev && h1.textContent === prev.written ? prev.host : h1.textContent || '', written: target });
        h1.textContent = target;
      }
    };
    const restoreGreetings = () => { for (const [el, rec] of replacedGreetings) { el.removeAttribute('data-ag-no-i18n'); if (el.isConnected && el.textContent === rec.written) el.textContent = rec.host; } replacedGreetings.clear(); };
    const useAnchorTip = () => { try { return !!(getWin()?.CSS || G.CSS)?.supports?.('anchor-name', '--a'); } catch { return false; } };
    const hideHeatTip = () => {
      shownHeatCell?.style?.removeProperty?.('anchor-name');
      shownHeatCell = pendingHeatCell = null;
      if (heatTipRaf && isFn(G.cancelAnimationFrame)) heatTipRaf = (G.cancelAnimationFrame(heatTipRaf), 0);
      if (heatTipEl) { heatTipEl.removeAttribute('data-shown'); try { heatTipEl.hidePopover?.(); } catch {} }
    };
    const flushHeatTip = () => {
      heatTipRaf = 0;
      const cell = pendingHeatCell, grid = pendingHeatGrid, tipText = cell?.isConnected !== false && grid && heatTipEl ? cell.getAttribute('data-tip') : '';
      if (!tipText) return;
      const prev = shownHeatCell, anchor = useAnchorTip() && cell.style?.setProperty;
      shownHeatCell = cell;
      let tf = '';
      if (!anchor) {
        const gW = grid.clientWidth || 480, gH = grid.clientHeight || 96, cL = cell.offsetLeft || 0, cT = cell.offsetTop || 0, cW = cell.offsetWidth || 10, cH = cell.offsetHeight || 10;
        const estW = Math.max(88, Math.min(240, tipText.length * 6.8 + 18)), left = Math.min(Math.max(cL + (cW - estW) * 0.5, 0), Math.max(0, gW - estW)), bH = gH - cT - cH, top = bH > cT && bH >= 30 ? cT + cH + 6 : cT - 30;
        tf = `translate3d(${Math.round(left)}px,${Math.round(top)}px,0)`;
      }
      runGuardedMut(() => {
        const sa = (k, v) => setAttrIfChanged(heatTipEl, k, v);
        if (anchor) {
          if (prev && prev !== cell) prev.style?.removeProperty?.('anchor-name');
          cell.style.setProperty('anchor-name', '--ag-heat-cell');
          sa('data-ag-anchor', '1'); sa('popover', 'manual');
        } else heatTipEl.style.transform = tf;
        if (heatTipEl.textContent !== tipText) heatTipEl.textContent = tipText;
        sa('data-shown', 'true');
        if (anchor) try { if (!heatTipEl.matches?.(':popover-open')) heatTipEl.showPopover?.(); } catch {}
      });
    };
    const showHeatTip = (cell, grid) => {
      if (!cell || !heatTipEl || cell === shownHeatCell) return;
      pendingHeatCell = cell; pendingHeatGrid = grid;
      if (isFn(G.requestAnimationFrame)) heatTipRaf ||= G.requestAnimationFrame(flushHeatTip);
      else flushHeatTip();
    };
    const parkPanelSeat = () => { hideHeatTip(); expApi?.cancelPanelAnim?.(panelEl, getWin()); panelSeat?.parentElement?.removeChild(panelSeat); };
    const unmountPanelSeat = () => { if (deferredUsageTimer) deferredUsageTimer = (cT(deferredUsageTimer), 0); parkPanelSeat(); panelSeat = panelEl = panelBody = heatTipEl = null; lastPanelRenderKey = ''; };
    const ensurePanelSeat = () => {
      if (getHomeLayout() !== 'studio') { unmountPanelSeat(); return null; }
      const d = getDoc(), st = d?.head && d.getElementById(STUDIO_STYLE_ID), css = (chartApi?.MODELS_CHART_CSS || '') + (expApi?.EXPAND_CSS || '') + '.ag-cs-quota-apikey-note{padding:8px 10px;border-radius:6px;border:1px solid var(--_kb);background:var(--_k1);color:var(--muted-foreground);font-size:11.5px;line-height:1.45}';
      if (d?.head && (!st || st.textContent !== css)) runGuardedMut(() => { if (st) st.textContent = css; else { const s = mk('style', '', css, { 'data-ag-owned': '1' }); s.id = STUDIO_STYLE_ID; ap(d.head, s); } });
      const home = d?.querySelector('.agy-home');
      if (!home) { parkPanelSeat(); return null; }
      const greeting = home.querySelector('[data-testid="home-greeting"]');
      if (!greeting?.parentElement) return null;
      if (!panelBody) { panelSeat = markNoTr(dv(HC + 'panel-seat', { 'data-ag-owned': '1' })); panelEl = mk('section', HC + 'panel'); panelBody = dv(HC + 'panel-body'); ap(panelSeat, panelEl); }
      expApi?.syncExpandedAttrs?.(panelSeat, panelEl, isExpanded);
      if (panelBody.parentElement !== panelEl) ap(panelEl, panelBody);
      if (!panelSeat.isConnected || panelSeat.parentElement !== greeting.parentElement || panelSeat.previousSibling !== greeting) greeting.parentElement.insertBefore(panelSeat, greeting.nextSibling);
      return panelBody;
    };

    const dAct = (k, v, on) => (on ? { [k]: v, 'data-active': '' } : { [k]: v });
    const syncQuotaNow = (ev) => {
      if (ev && ev.isTrusted === false) return;
      const now = Date.now();
      if (quotaPending || inCooldown(lastManualRefreshAt, 5000, now)) return;
      lastManualRefreshAt = lastQuotaTabTriggerAt = now;
      void refreshLiveTelemetrySnapshot(true, { quotaRefresh: true, manualQuotaForceRefresh: true });
    };
    const warmQuotaSnap = (opts = null) => {
      const isForce = !!(opts?.force), needFresh = isForce || !liveQuotaSnap || isDegradedQuota(liveQuotaSnap);
      if (needFresh && (isForce || !inCooldown(lastQuotaTabTriggerAt, 20000))) {
        lastQuotaTabTriggerAt = Date.now();
        void refreshLiveTelemetrySnapshot(isForce, { quotaRefresh: true, ignoreFailCooldown: true });
      }
    };

    const quotaCooldownSec = () => Math.max(0, Math.ceil((lastQuotaCooldownUntil - Date.now()) / 1000));
    const renderQuotasView = (panel, lang, ui) => {
      const fmtTok = usageCore.formatCompactTokens, qWin = usageCore.quotaWindows, wrap = dv(QC + 'wrap', isDegradedQuota(liveQuotaSnap) ? { 'data-quota-stale': '1' } : null);
      const es = expApi?.getExpandStrings?.(lang), qFb = studioFb(lang), cdSec = quotaCooldownSec(), baseLbl = ui.refreshBtnTitle || 'Refresh', btnLbl = cdSec > 0 ? `${baseLbl} (${cdSec}s)` : baseLbl;
      const refreshBtn = bt(QC + 'refresh', quotaPending ? ui.thinkingEllipsis || 'Loading…' : btnLbl, syncQuotaNow, cdSec > 0 ? { 'data-quota-cooldown': String(cdSec), title: btnLbl } : { title: baseLbl });
      refreshBtn.disabled = !!quotaPending;
      ap(wrap, ap(dv(QC + 'toolbar'), sp('', es?.pools || 'Quotas'), refreshBtn));
      const apiKeyNote = liveQuotaSnap?.isUsingLocalGeminiApiKey === true ? dv(QC + 'apikey-note', ui.localApiKeyHint || qFb[18], { 'data-local-api-key': '1' }) : null;
      const groups = (liveQuotaSnap?.groups || []).filter((g) => g && (!qWin || qWin(g).length > 0));
      if (!groups.length) return ap(panel, ap(wrap, apiKeyNote || dv(HC + 'models-empty', quotaPending ? (es?.loading || 'Loading…') : (es?.empty || 'No quotas available'))));
      const grid = dv(QC + 'grid'), qUsage = liveQuotaSnap?.usage?.quotaWindows;
      for (const grp of groups) {
        const card = dv(QC + 'card', { 'data-quota-kind': usageCore.quotaGroupKind?.(grp) || 'other' }), wins = [];
        let minRem = 2;
        for (const [wk, bucket] of qWin ? qWin(grp) : []) {
          const fc = usageCore.quotaForecast?.(bucket, wk);
          if (!fc) continue;
          const rem = isFin(fc.remaining) ? Math.max(0, Math.min(1, fc.remaining)) : 0;
          if (rem < minRem) minRem = rem;
          wins.push([wk, fc, rem]);
        }
        const b = minRem > 1 ? ['idle', '—'] : minRem <= 0.15 ? ['low', ui.quotaLow || qFb[5]] : minRem <= 0.35 ? ['tight', ui.quotaTight || qFb[6]] : ['ok', ui.quotaHealthy || qFb[7]];
        ap(card, ap(dv(QC + 'card-head'), sp(QC + 'name', usageCore.quotaGroupLabel?.(grp, lang) || grp.name || grp.id), sp(QC + 'pace', b[1], { 'data-pace': b[0] })));
        for (const [wk, fc, rem] of wins) {
          const eta = fc.resetInMs > 0 && usageCore.shortEta ? ` · ${usageCore.shortEta(fc.resetInMs, lang)}` : '', solid = mk('i', 'ag-cs-qbar-solid'), pm = usageCore.quotaPaceMeta?.(fc, lang) || null;
          solid.style.width = `${(rem * 100).toFixed(1)}%`;
          const bar = ap(dv(QC + 'bar'), solid);
          if (pm) {
            const mark = mk('i', 'ag-cs-qbar-mark', null, { 'data-pace-trend': pm.trend, 'data-expected-pct': String(pm.expectedPct), 'aria-hidden': 'true' });
            mark.style.left = `${(pm.expectedRemaining * 100).toFixed(1)}%`;
            ap(bar, mark);
          }
          const winAttrs = { ...(rem <= 0.35 ? { 'data-warn': rem <= 0.15 ? '2' : '1' } : {}), ...(pm ? { 'data-pace-trend': pm.trend, title: pm.full } : {}) };
          ap(card, ap(dv(QC + 'win', Object.keys(winAttrs).length ? winAttrs : null), ap(dv(QC + 'win-row'), sp(QC + 'win-lbl', wk === 'weekly' ? ui.weeklyLabel || 'Weekly' : ui.fiveHourLabel || '5h'), sp(QC + 'win-val', `${Math.round(rem * 100)}%${eta}`)), bar));
        }
        const tok = qUsage?.[grp.id]?.totalTokens;
        if (tok > 0) ap(card, dv(QC + 'foot', `${fmtTok(tok)} tok`));
        ap(grid, card);
      }
      ap(panel, ap(wrap, apiKeyNote, grid));
    };

    const WELCOME_MEDIA_KEY = 'ag-prism-billing:welcomeMedia.v1';
    const WELCOME_CSS_ID = 'ag-prism-welcome-card-css';
    let welcomeCleanup = null;
    const WELCOME_CSS = `
.ag-wp-card{display:flex;align-items:center;gap:16px;padding:16px 18px;position:relative;min-height:116px;box-sizing:border-box;overflow:visible}
.ag-wp-stage-wrap{position:relative;width:106px;height:106px;flex:none;overflow:visible}
.ag-wp-stage{position:relative;width:106px;height:106px;border-radius:16px;display:grid;place-items:center;overflow:visible;cursor:grab;user-select:none;touch-action:none;background:radial-gradient(circle at 30% 25%,rgba(92,198,252,.22),rgba(155,114,203,.15) 55%,rgba(49,134,255,.06));border:1px solid color-mix(in srgb,var(--primary,#3186ff) 24%,transparent);box-shadow:inset 0 1px 0 rgba(255,255,255,.32);transition:box-shadow .2s ease,border-color .2s ease}
.ag-wp-stage:hover{border-color:color-mix(in srgb,var(--primary,#3186ff) 48%,transparent);box-shadow:inset 0 1px 0 rgba(255,255,255,.38),0 6px 18px -8px rgba(49,134,255,.35)}
.ag-wp-stage.is-dragging{cursor:grabbing}
.ag-wp-stage img{width:100%;height:100%;object-fit:cover;display:block;border-radius:inherit}
.ag-wp-rig{position:relative;width:90px;height:90px;display:grid;place-items:center;will-change:transform;transform-origin:center 72%}
.ag-wp-rig.is-spring{transition:transform .58s cubic-bezier(.18,1.58,.38,1)}
.ag-wp-rig.is-bounce{animation:ag-wp-boing .46s cubic-bezier(.22,1.4,.36,1)}
.ag-wp-rig.is-dizzy{animation:ag-wp-wobble .38s ease-in-out infinite}
.ag-wp-sprite{width:90px;height:90px;overflow:visible;animation:ag-wp-float 3.4s ease-in-out infinite}
.ag-wp-stage.is-dragging .ag-wp-sprite,.ag-wp-stage[data-mood="sleep"] .ag-wp-sprite{animation-play-state:paused}
.ag-wp-eye-grp{transform-origin:48px 51px;animation:ag-wp-blink 4.5s ease-in-out infinite}
.ag-wp-stage[data-mood="surprised"] .ag-wp-eye-grp,.ag-wp-stage[data-mood="happy"] .ag-wp-eye-grp,.ag-wp-stage[data-mood="dizzy"] .ag-wp-eye-grp,.ag-wp-stage[data-mood="sleep"] .ag-wp-eye-grp{animation:none}
.ag-wp-tail{transform-origin:66px 64px;animation:ag-wp-wag 2.1s ease-in-out infinite}
.ag-wp-stage:hover .ag-wp-tail,.ag-wp-stage[data-mood="happy"] .ag-wp-tail{animation-duration:.85s}
.ag-wp-stage[data-mood="sleep"] .ag-wp-tail{animation-duration:4.6s}
.ag-wp-paws{transform-origin:48px 70px}
.ag-wp-stage.is-dragging .ag-wp-paws{animation:ag-wp-kick .22s ease-in-out infinite alternate}
.ag-wp-star1{animation:ag-wp-twinkle 2.4s ease-in-out infinite}
.ag-wp-star2{animation:ag-wp-twinkle 3.1s ease-in-out .9s infinite}
.ag-wp-blush{opacity:.42;transition:opacity .22s ease}
.ag-wp-stage:hover .ag-wp-blush,.ag-wp-stage[data-mood="happy"] .ag-wp-blush,.ag-wp-stage[data-mood="dizzy"] .ag-wp-blush{opacity:.92}
.ag-wp-mood{display:none}
.ag-wp-stage[data-mood="idle"] .ag-wp-m-idle,.ag-wp-stage:not([data-mood]) .ag-wp-m-idle{display:inline}
.ag-wp-stage[data-mood="happy"] .ag-wp-m-happy{display:inline}
.ag-wp-stage[data-mood="surprised"] .ag-wp-m-surprised{display:inline}
.ag-wp-stage[data-mood="dizzy"] .ag-wp-m-dizzy{display:inline}
.ag-wp-stage[data-mood="sleep"] .ag-wp-m-sleep{display:inline}
.ag-wp-bubble{position:fixed;left:0;top:0;transform:translate(-50%,-100%) scale(.9);opacity:0;pointer-events:none;z-index:9996;padding:4px 10px;border-radius:999px;white-space:nowrap;font-size:11.5px;font-weight:600;color:var(--foreground);background:var(--ag-cs-menu-bg-l,var(--ag-cs-panel-bg,#fff));border:1px solid color-mix(in srgb,var(--primary,#3186ff) 38%,var(--ag-cs-border-1,rgba(148,163,184,.3)));box-shadow:0 8px 22px -6px rgba(15,23,42,.26);transition:opacity .16s ease,transform .2s cubic-bezier(.22,1.4,.36,1)}
.ag-wp-bubble.is-show{opacity:1;transform:translate(-50%,-100%) scale(1)}
.ag-wp-zzz{position:absolute;right:8px;top:6px;font-size:11px;font-weight:700;color:var(--primary,#60a5fa);opacity:0;pointer-events:none;transition:opacity .3s ease}
.ag-wp-stage[data-mood="sleep"] .ag-wp-zzz{opacity:.85;animation:ag-wp-zzz 2.2s ease-in-out infinite}
.ag-wp-fx{position:absolute;left:50%;top:36%;pointer-events:none;font-size:13px;z-index:18;animation:ag-wp-pop .78s cubic-bezier(.16,1,.3,1) forwards}
.ag-wp-body{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}
.ag-wp-title{font-size:15px;font-weight:600;color:var(--foreground);letter-spacing:-.01em}
.ag-wp-quote{position:relative;margin:0;padding:2px 0 2px 10px;border-left:2px solid color-mix(in srgb,var(--primary,#3186ff) 48%,transparent);cursor:pointer;transition:opacity .18s ease,border-color .18s ease}
.ag-wp-quote:hover{border-left-color:var(--primary,#2563eb)}
.ag-wp-qtext{font-family:'Newsreader','Noto Serif SC','Songti SC',Georgia,serif;font-size:12.8px;line-height:1.62;color:var(--secondary-foreground,var(--foreground));opacity:.88;transition:opacity .18s ease}
.ag-wp-quote:hover .ag-wp-qtext{opacity:1}
.ag-wp-qby{display:inline-block;margin-left:6px;font-family:var(--font-sans);font-size:10.5px;color:var(--muted-foreground);opacity:.78;white-space:nowrap}
.ag-wp-acts{display:flex;align-items:center;gap:8px;margin-top:4px;flex-wrap:wrap}
.ag-wp-btn{appearance:none;border:1px solid var(--ag-cs-border-1,rgba(148,163,184,.25));background:var(--ag-cs-pill-bg,rgba(148,163,184,.1));color:var(--foreground);border-radius:999px;padding:4px 11px;font:inherit;font-size:11.5px;font-weight:500;cursor:pointer;display:inline-flex;align-items:center;gap:4px;transition:all .15s ease}
.ag-wp-btn:hover{border-color:color-mix(in srgb,var(--primary,#3186ff) 52%,transparent);background:color-mix(in srgb,var(--primary,#3186ff) 12%,transparent)}
.ag-wp-btn.is-primary{border-color:color-mix(in srgb,var(--primary,#3186ff) 42%,transparent);background:color-mix(in srgb,var(--primary,#3186ff) 14%,transparent);color:var(--primary,#2563eb);font-weight:600}
.ag-wp-btn.is-ghost{opacity:.78;font-size:11px;padding:3px 9px}
.ag-wp-btn.is-ghost:hover{opacity:1}
@keyframes ag-wp-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-4.5px)}}
@keyframes ag-wp-blink{0%,45%,51%,100%{transform:scaleY(1)}48%{transform:scaleY(.12)}}
@keyframes ag-wp-wag{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(14deg)}}
@keyframes ag-wp-twinkle{0%,100%{opacity:.35;transform:scale(.85)}50%{opacity:1;transform:scale(1.18)}}
@keyframes ag-wp-boing{0%{transform:scale(1,1)}28%{transform:scale(1.18,.82) translateY(5px)}56%{transform:scale(.9,1.14) translateY(-10px)}78%{transform:scale(1.06,.95) translateY(1px)}100%{transform:scale(1,1) translateY(0)}}
@keyframes ag-wp-wobble{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}
@keyframes ag-wp-kick{0%{transform:translateY(-1.5px) rotate(-5deg)}100%{transform:translateY(2px) rotate(5deg)}}
@keyframes ag-wp-zzz{0%,100%{transform:translate(0,2px) scale(.9);opacity:.55}50%{transform:translate(4px,-5px) scale(1.08);opacity:1}}
@keyframes ag-wp-pop{0%{opacity:1;transform:translate(var(--fx-x,0px),0) scale(.6)}100%{opacity:0;transform:translate(calc(var(--fx-x,0px) * 1.8),var(--fx-y,-36px)) scale(1.15)}}
`;
    const DEFAULT_WELCOME_SVG = `<svg class="ag-wp-sprite" viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="agWpBody" x1="18" y1="18" x2="78" y2="82" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#E0F2FE"/><stop offset="52%" stop-color="#C7D2FE"/><stop offset="100%" stop-color="#DDD6FE"/>
        </linearGradient>
        <linearGradient id="agWpEar" x1="20" y1="16" x2="40" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FBCFE8"/><stop offset="100%" stop-color="#C4B5FD"/>
        </linearGradient>
        <linearGradient id="agWpGem" x1="42" y1="18" x2="54" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38BDF8"/><stop offset="50%" stop-color="#3B82F6"/><stop offset="100%" stop-color="#8B5CF6"/>
        </linearGradient>
      </defs>
      <g class="ag-wp-star1" style="transform-origin:16px 22px"><path d="M16 14l1.6 5.2L23 21l-5.4 1.6L16 28l-1.6-5.4L9 21l5.4-1.8L16 14z" fill="#60A5FA"/></g>
      <g class="ag-wp-star2" style="transform-origin:80px 20px"><path d="M80 14l1.2 3.8L85 19l-3.8 1.2L80 24l-1.2-3.8L75 19l3.8-1.2L80 14z" fill="#A78BFA"/></g>
      <path class="ag-wp-tail" d="M67 65c9-2 15-9 13-16-1.5-5-7-5-8.5-1" stroke="#818CF8" stroke-width="5.5" stroke-linecap="round"/>
      <ellipse cx="48" cy="82" rx="22" ry="4.5" fill="rgba(59,130,246,.16)"/>
      <path d="M25 41L21 20c-.5-2.6 2.5-4.3 4.6-2.7L38 27c3.1-1.2 6.5-1.8 10-1.8s6.9.6 10 1.8l12.4-9.7c2.1-1.6 5.1.1 4.6 2.7L71 41c2.5 4.2 3.8 9 3.8 14 0 14.2-12 24-26.8 24S21.2 69.2 21.2 55c0-5 1.3-9.8 3.8-14z" fill="url(#agWpBody)" stroke="#60A5FA" stroke-opacity=".55" stroke-width="1.5"/>
      <path d="M26.5 34L24.5 23l8.8 6.8" fill="url(#agWpEar)" opacity=".85"/>
      <path d="M69.5 34L71.5 23l-8.8 6.8" fill="url(#agWpEar)" opacity=".85"/>
      <path d="M48 25l4.2 6.2L48 36l-4.2-4.8L48 25z" fill="url(#agWpGem)"/>
      <g class="ag-wp-eye-grp">
        <g class="ag-wp-mood ag-wp-m-idle">
          <ellipse cx="37.5" cy="51.5" rx="5.2" ry="5.5" fill="#FFF" opacity=".92"/>
          <ellipse cx="58.5" cy="51.5" rx="5.2" ry="5.5" fill="#FFF" opacity=".92"/>
          <g class="ag-wp-pupils">
            <ellipse cx="37.5" cy="51.5" rx="3.2" ry="3.7" fill="#1E293B"/>
            <ellipse cx="58.5" cy="51.5" rx="3.2" ry="3.7" fill="#1E293B"/>
            <circle cx="38.8" cy="50" r="1.25" fill="#FFF"/>
            <circle cx="59.8" cy="50" r="1.25" fill="#FFF"/>
          </g>
        </g>
        <g class="ag-wp-mood ag-wp-m-happy">
          <path d="M33 52.5c1.8-3.4 7.2-3.4 9 0" stroke="#1E293B" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M54 52.5c1.8-3.4 7.2-3.4 9 0" stroke="#1E293B" stroke-width="2.4" stroke-linecap="round"/>
        </g>
        <g class="ag-wp-mood ag-wp-m-surprised">
          <circle cx="37.5" cy="51" r="5.5" fill="#FFF" stroke="#1E293B" stroke-width="1.6"/>
          <circle cx="58.5" cy="51" r="5.5" fill="#FFF" stroke="#1E293B" stroke-width="1.6"/>
          <circle cx="37.5" cy="51" r="2.1" fill="#1E293B"/>
          <circle cx="58.5" cy="51" r="2.1" fill="#1E293B"/>
        </g>
        <g class="ag-wp-mood ag-wp-m-dizzy">
          <path d="M34 48l6 3.5-6 3.5" stroke="#1E293B" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M62 48l-6 3.5 6 3.5" stroke="#1E293B" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        </g>
        <g class="ag-wp-mood ag-wp-m-sleep">
          <path d="M33.5 52c2.2 1.8 5.8 1.8 8 0" stroke="#475569" stroke-width="2.1" stroke-linecap="round"/>
          <path d="M54.5 52c2.2 1.8 5.8 1.8 8 0" stroke="#475569" stroke-width="2.1" stroke-linecap="round"/>
        </g>
      </g>
      <ellipse class="ag-wp-blush" cx="29.5" cy="56.5" rx="4.6" ry="2.5" fill="#F472B6"/>
      <ellipse class="ag-wp-blush" cx="66.5" cy="56.5" rx="4.6" ry="2.5" fill="#F472B6"/>
      <path class="ag-wp-mood ag-wp-m-idle ag-wp-m-happy" d="M44.5 57c1.2 1.8 2.4 2.2 3.5.7 1.1 1.5 2.3 1.1 3.5-.7" stroke="#334155" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
      <ellipse class="ag-wp-mood ag-wp-m-surprised" cx="48" cy="59.5" rx="2.7" ry="3.4" fill="#F472B6" stroke="#334155" stroke-width="1.4"/>
      <path class="ag-wp-mood ag-wp-m-dizzy" d="M44.5 59c1.2-1.5 2.3 1.5 3.5 0s2.3 1.5 3.5 0" stroke="#334155" stroke-width="1.8" stroke-linecap="round"/>
      <circle class="ag-wp-mood ag-wp-m-sleep" cx="48" cy="58.5" r="1.6" fill="#64748B"/>
      <g class="ag-wp-paws">
        <ellipse cx="36" cy="70" rx="5" ry="3.2" fill="#FFF" opacity=".82"/>
        <ellipse cx="60" cy="70" rx="5" ry="3.2" fill="#FFF" opacity=".82"/>
      </g>
    </svg>`;

    const POKE_LINES = ['喵！干嘛戳我！', '抓到一只摸鱼的 👀', '本喵在盯着你的额度~', '再戳就收你小鱼干！', '呼噜呼噜 ✨', '快去写代码别逗我啦', '灵感加载 100% ⚡'];
    const DIZZY_LINES = ['别戳啦要转晕了！', '哼！不理你三秒！', '喵星信号过载 @_@'];
    const DRAG_LINES = ['哇啊啊放开我！', '救命被揪住了！', '不要把本喵拉长呀！'];
    const DROP_LINES = ['吓喵一跳！', '落地满分 10/10 ✨', '弹性还不错吧~'];
    const PET_LINES = ['呼噜呼噜…好舒服 ♥', '再多撸两下~', '开心到冒星星 ✨'];

    const attachKittyInteractions = (stage, rig, bubble) => {
      const win = getWin();
      const doc = getDoc();
      if (!win || !stage || !rig) return () => {};
      const pupils = rig.querySelector?.('.ag-wp-pupils');
      let mood = 'idle', moodTimer = 0, bubbleTimer = 0, sleepTimer = 0, rafId = 0;
      let pokeCount = 0, lastPokeAt = 0;
      let dragging = false, moved = false, startX = 0, startY = 0, pullX = 0, pullY = 0;
      let lastPetX = 0, lastPetDir = 0, petSwings = 0, lastPetAt = 0;
      let targetPx = 0, targetPy = 0, curPx = 0, curPy = 0, targetTilt = 0, curTilt = 0;
      const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
      const setMood = (m, revertMs = 0) => {
        mood = m;
        stage.setAttribute('data-mood', m);
        if (moodTimer) { cT(moodTimer); moodTimer = 0; }
        if (revertMs > 0) moodTimer = sT(() => { moodTimer = 0; if (!dragging) setMood('idle'); }, revertMs);
      };
      const positionBubble = () => {
        if (!bubble || !stage.isConnected) return;
        const r = stage.getBoundingClientRect();
        if (!r || r.width <= 0) return;
        const vw = win.innerWidth || 1280;
        const cx = Math.max(84, Math.min(vw - 84, Math.round(r.left + r.width / 2)));
        const top = Math.max(38, Math.round(r.top - 8));
        bubble.style.left = `${cx}px`;
        bubble.style.top = `${top}px`;
      };
      const showBubble = (txt, ms = 1800) => {
        if (!bubble) return;
        bubble.textContent = txt;
        positionBubble();
        bubble.classList.add('is-show');
        if (bubbleTimer) cT(bubbleTimer);
        bubbleTimer = sT(() => { bubbleTimer = 0; bubble.classList.remove('is-show'); }, ms);
      };
      const spawnFx = (symbols = ['✨', '♥', '⭐']) => {
        if (!doc) return;
        for (let i = 0; i < symbols.length; i++) {
          const el = mk('span', 'ag-wp-fx', symbols[i]);
          const dx = Math.round((Math.random() - 0.5) * 34);
          const dy = -Math.round(24 + Math.random() * 22);
          el.style.setProperty('--fx-x', `${dx}px`);
          el.style.setProperty('--fx-y', `${dy}px`);
          stage.appendChild(el);
          sT(() => { try { el.remove(); } catch {} }, 820);
        }
      };
      const resetSleep = () => {
        if (mood === 'sleep') {
          setMood('surprised', 420);
          showBubble('唔！被发现了！', 1200);
        }
        if (sleepTimer) cT(sleepTimer);
        sleepTimer = sT(() => { if (!dragging && mood === 'idle') setMood('sleep'); }, 15000);
      };
      const stepAnim = () => {
        rafId = 0;
        if (!stage.isConnected) return;
        curPx += (targetPx - curPx) * 0.22;
        curPy += (targetPy - curPy) * 0.22;
        curTilt += (targetTilt - curTilt) * 0.16;
        if (pupils) pupils.style.transform = `translate(${curPx.toFixed(2)}px, ${curPy.toFixed(2)}px)`;
        if (!dragging && !rig.classList.contains('is-bounce') && !rig.classList.contains('is-dizzy')) {
          rig.style.transform = Math.abs(curTilt) > 0.08 ? `rotate(${curTilt.toFixed(2)}deg)` : '';
        }
        if (Math.abs(targetPx - curPx) > 0.04 || Math.abs(targetPy - curPy) > 0.04 || Math.abs(targetTilt - curTilt) > 0.06) {
          rafId = win.requestAnimationFrame?.(stepAnim) || 0;
        }
      };
      const kickAnim = () => { if (!rafId && win.requestAnimationFrame) rafId = win.requestAnimationFrame(stepAnim); };

      const forceRelease = (silent = false) => {
        if (!dragging) return;
        dragging = false;
        const wasMoved = moved;
        moved = false;
        stage.classList.remove('is-dragging');
        if (wasMoved) {
          rig.classList.add('is-spring');
          rig.style.transform = 'translate(0px, 0px) rotate(0deg) scale(1, 1)';
          setMood(silent ? 'idle' : 'happy', silent ? 0 : 1200);
          if (!silent) {
            showBubble(pick(DROP_LINES), 1600);
            spawnFx(['✨', '💫']);
          }
          sT(() => rig.classList.remove('is-spring'), 620);
        }
      };

      const onWinMove = (ev) => {
        if (!stage.isConnected) return;
        if (dragging && ev.buttons === 0) {
          forceRelease(false);
          return;
        }
        const r = stage.getBoundingClientRect();
        if (!r || r.width <= 0) return;
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const dx = ev.clientX - cx, dy = ev.clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < 140 && mood === 'sleep') resetSleep();
        const scale = Math.min(1, dist / 90);
        const ang = Math.atan2(dy, dx);
        targetPx = Math.cos(ang) * 3.4 * scale;
        targetPy = Math.sin(ang) * 2.5 * scale;
        targetTilt = dist < 240 ? Math.max(-6, Math.min(6, (dx / 180) * 6)) : 0;
        kickAnim();
      };

      const onStageMove = (ev) => {
        if (dragging) {
          if (ev.buttons === 0) {
            forceRelease(false);
            return;
          }
          const dx = ev.clientX - startX, dy = ev.clientY - startY;
          if (!moved && Math.hypot(dx, dy) > 5) {
            moved = true;
            stage.classList.add('is-dragging');
            rig.classList.remove('is-spring', 'is-bounce', 'is-dizzy');
            setMood('surprised');
            showBubble(pick(DRAG_LINES), 2000);
          }
          if (moved) {
            // 软橡皮筋阻尼，最多拉动 ±40px
            const damp = (v) => Math.sign(v) * Math.min(40, Math.pow(Math.abs(v), 0.78) * 1.4);
            pullX = damp(dx);
            pullY = damp(dy);
            const stretch = 1 + Math.min(0.22, Math.hypot(pullX, pullY) / 180);
            const squash = 1 / Math.sqrt(stretch);
            const rot = Math.max(-18, Math.min(18, pullX * 0.42));
            rig.style.transform = `translate(${pullX.toFixed(1)}px, ${pullY.toFixed(1)}px) rotate(${rot.toFixed(1)}deg) scale(${squash.toFixed(3)}, ${stretch.toFixed(3)})`;
          }
          return;
        }
        // 轻揉撸毛检测：来回滑动 5 次触发开心咪咪眼
        const now = Date.now();
        if (now - lastPetAt > 1200) { petSwings = 0; lastPetDir = 0; }
        const stepX = ev.clientX - lastPetX;
        if (Math.abs(stepX) > 6) {
          const dir = stepX > 0 ? 1 : -1;
          if (lastPetDir && dir !== lastPetDir) {
            petSwings++;
            lastPetAt = now;
            if (petSwings >= 5 && mood !== 'happy' && mood !== 'dizzy') {
              petSwings = 0;
              setMood('happy', 2000);
              showBubble(pick(PET_LINES), 1800);
              spawnFx(['♥', '✨']);
            }
          }
          lastPetDir = dir;
          lastPetX = ev.clientX;
        }
      };

      const onDown = (ev) => {
        if (ev.button !== 0) return;
        resetSleep();
        dragging = true;
        moved = false;
        startX = ev.clientX;
        startY = ev.clientY;
        pullX = pullY = 0;
        try { stage.setPointerCapture?.(ev.pointerId); } catch {}
      };

      const onUp = (ev) => {
        if (!dragging) return;
        dragging = false;
        try { stage.releasePointerCapture?.(ev.pointerId); } catch {}
        stage.classList.remove('is-dragging');
        if (moved) {
          moved = false;
          rig.classList.add('is-spring');
          rig.style.transform = 'translate(0px, 0px) rotate(0deg) scale(1, 1)';
          setMood('happy', 1200);
          showBubble(pick(DROP_LINES), 1600);
          spawnFx(['✨', '💫']);
          sT(() => rig.classList.remove('is-spring'), 620);
          return;
        }
        // 单击戳一戳 & 连续连戳彩蛋
        const now = Date.now();
        pokeCount = (now - lastPokeAt < 1800) ? pokeCount + 1 : 1;
        lastPokeAt = now;
        if (pokeCount >= 4) {
          pokeCount = 0;
          rig.classList.remove('is-bounce');
          rig.classList.add('is-dizzy');
          setMood('dizzy', 2400);
          showBubble(pick(DIZZY_LINES), 2300);
          spawnFx(['💫', '⚡', '💢']);
          sT(() => rig.classList.remove('is-dizzy'), 2400);
        } else {
          rig.classList.remove('is-bounce', 'is-dizzy');
          void rig.offsetWidth;
          rig.classList.add('is-bounce');
          setMood('happy', 1100);
          showBubble(pick(POKE_LINES), 1700);
          spawnFx(['✨', '♥']);
          sT(() => rig.classList.remove('is-bounce'), 500);
        }
      };

      const onEnter = () => resetSleep();
      const onBlurOrLost = () => forceRelease(false);
      stage.setAttribute('data-mood', 'idle');
      resetSleep();
      win.addEventListener?.('pointermove', onWinMove, { passive: true });
      win.addEventListener?.('blur', onBlurOrLost);
      win.addEventListener?.('pointerup', onBlurOrLost);
      stage.addEventListener('pointerenter', onEnter);
      stage.addEventListener('pointermove', onStageMove);
      stage.addEventListener('pointerdown', onDown);
      stage.addEventListener('pointerup', onUp);
      stage.addEventListener('pointercancel', onUp);
      stage.addEventListener('lostpointercapture', onBlurOrLost);

      return () => {
        if (rafId && win.cancelAnimationFrame) win.cancelAnimationFrame(rafId);
        if (moodTimer) cT(moodTimer);
        if (bubbleTimer) cT(bubbleTimer);
        if (sleepTimer) cT(sleepTimer);
        win.removeEventListener?.('pointermove', onWinMove);
        win.removeEventListener?.('blur', onBlurOrLost);
        win.removeEventListener?.('pointerup', onBlurOrLost);
        stage.removeEventListener('pointerenter', onEnter);
        stage.removeEventListener('pointermove', onStageMove);
        stage.removeEventListener('pointerdown', onDown);
        stage.removeEventListener('pointerup', onUp);
        stage.removeEventListener('pointercancel', onUp);
        stage.removeEventListener('lostpointercapture', onBlurOrLost);
        try { bubble?.remove?.(); } catch {}
      };
    };

    const POETIC_QUOTES = [
      ['行到水穷处，坐看云起时。', '王维'],
      ['万物皆有裂痕，那是光照进来的地方。', '莱昂纳德·科恩'],
      ['且将新火试新茶，诗酒趁年华。', '苏轼'],
      ['在隆冬，我终于知道，我身上有一个不可战胜的夏天。', '加缪'],
      ['天地有大美而不言，四时有明法而不议。', '庄子'],
      ['生活不是等待风暴过去，而是学会在雨中翩翩起舞。', '维维安·格林'],
      ['我一直以为天堂应该是图书馆的模样。', '博尔赫斯'],
      ['且停停，慢行行，细看沿途风与云。', '佚名'],
      ['要爱惜你心中的疑问，像爱惜锁着的房间和陌生的书。', '里尔克'],
      ['醉后不知天在水，满船清梦压星河。', '唐温如'],
      ['凡是过去，皆为序章。', '莎士比亚'],
      ['我们都在阴沟里，但仍有人仰望星空。', '王尔德'],
      ['山重水复疑无路，柳暗花明又一村。', '陆游'],
      ['如果一个人在黑暗中走得足够久，眼睛也会学会辨认微光。', '卡尔维诺'],
      ['人不是为了被记住而活着，而是为了把此刻活得清澈。', '梭罗'],
      ['生如夏花之绚烂，死如秋叶之静美。', '泰戈尔'],
      ['竹杖芒鞋轻胜马，谁怕？一蓑烟雨任平生。', '苏轼'],
      ['凡所有相，皆是虚妄；心若澄明，万象自安。', '金刚经'],
      ['真正重要的东西，用眼睛是看不见的，要用心去寻找。', '圣埃克苏佩里'],
      ['慢一点，灵魂才跟得上脚步。', '古谚'],
      ['你所热爱的，终将在不经意间回赠你温柔的回响。', '佚名'],
      ['知止而后有定，定而后能静，静而后能安。', '礼记·大学'],
      ['星光不问赶路人，时光不负有心人。', '大冰'],
      ['世界以痛吻我，要我报之以歌。', '泰戈尔'],
    ];
    let welcomeQuoteIdx = Math.floor(Math.random() * POETIC_QUOTES.length);

    const getWelcomeTitle = () => {
      const h = new Date().getHours();
      if (h < 6) return '夜色沉静，早点歇息 🌙';
      if (h < 12) return '早安，清风正好 ✨';
      if (h < 18) return '午后静好，慢慢来 🌤️';
      return '暮色温柔，灯火可亲 ✨';
    };

    const renderHomePanel = (force = false) => {
      if (isDestroyed()) return;
      const panel = ensurePanelSeat();
      if (!panel) return;
      const d = getDoc();
      if (!d) return;
      let stEl = d.getElementById?.(WELCOME_CSS_ID);
      if (!stEl) {
        stEl = mk('style', '', WELCOME_CSS, { id: WELCOME_CSS_ID, 'data-ag-owned': '1' });
        (d.head || d.documentElement)?.appendChild?.(stEl);
      } else if (stEl.textContent !== WELCOME_CSS) {
        stEl.textContent = WELCOME_CSS;
      }
      let customMedia = '';
      try { customMedia = String(getWin()?.localStorage?.getItem?.(WELCOME_MEDIA_KEY) || ''); } catch {}
      const hourBucket = Math.floor(new Date().getHours() / 6);
      const rKey = `welcome-v104|${hourBucket}|${welcomeQuoteIdx}|${customMedia ? customMedia.length : 0}`;
      if (!force && rKey === lastPanelRenderKey && panel.childElementCount > 0) return;
      lastPanelRenderKey = rKey;

      if (welcomeCleanup) { try { welcomeCleanup(); } catch {} welcomeCleanup = null; }
      const clrEl = (e) => { const u = G.__agPrismSvgUtil; if (u) u.mount(e); else if (e.replaceChildren) e.replaceChildren(); else for (let c; (c = e.firstChild || e.children?.[0]); ) e.removeChild ? e.removeChild(c) : (e.children.length = 0); };
      const gTitle = getWelcomeTitle();
      const [qText, qAuthor] = POETIC_QUOTES[welcomeQuoteIdx % POETIC_QUOTES.length];

      runGuardedMut(() => {
        clrEl(panel);
        if (panel.style) panel.style.overflow = 'visible';
        const card = dv('ag-wp-card');
        const stageWrap = dv('ag-wp-stage-wrap');
        const stage = dv('ag-wp-stage', { title: '点我戳一戳、揉一揉，或按住把我拉走试试~' });
        ap(stageWrap, stage);
        if (customMedia && customMedia.startsWith('data:image/')) {
          const img = mk('img', '', null, { src: customMedia, alt: 'Welcome animation' });
          ap(stage, img);
        } else {
          const bubble = dv('ag-wp-bubble', { 'data-ag-owned': '1', 'data-ag-no-i18n': '1', translate: 'no' });
          if (d.body) d.body.appendChild(bubble);
          const rig = dv('ag-wp-rig');
          rig.innerHTML = DEFAULT_WELCOME_SVG;
          const zzz = sp('ag-wp-zzz', 'zZ');
          ap(stage, rig, zzz);
          welcomeCleanup = attachKittyInteractions(stage, rig, bubble);
        }
        const body = dv('ag-wp-body');
        const qBox = dv('ag-wp-quote', { title: '点击换一句诗意短句' });
        const qTxtEl = sp('ag-wp-qtext', `“${qText}”`);
        const qByEl = sp('ag-wp-qby', `—— ${qAuthor}`);
        ap(qBox, qTxtEl, qByEl);
        qBox.addEventListener('click', () => {
          welcomeQuoteIdx = (welcomeQuoteIdx + 1) % POETIC_QUOTES.length;
          renderHomePanel(true);
        });
        ap(body, dv('ag-wp-title', gTitle), qBox);
        const acts = dv('ag-wp-acts');
        ap(acts, bt('ag-wp-btn is-primary', '顶栏额度与热力图 ↗', () => {
          try { getWin()?.__agPrismBillingPillOpen?.(); } catch {}
        }));
        const fileInp = mk('input', '', null, { type: 'file', accept: 'image/gif,image/webp,image/png,image/apng,image/jpeg', hidden: 'true' });
        fileInp.style.display = 'none';
        fileInp.addEventListener('change', () => {
          const f = fileInp.files?.[0];
          if (!f) return;
          if (f.size > 3.5 * 1024 * 1024) {
            try { getWin()?.alert?.('动图文件建议小于 3.5 MB，以保证界面流畅保存。'); } catch {}
            return;
          }
          const reader = new (getWin()?.FileReader || FileReader)();
          reader.onload = () => {
            const res = typeof reader.result === 'string' ? reader.result : '';
            if (res.startsWith('data:image/')) {
              try { getWin()?.localStorage?.setItem?.(WELCOME_MEDIA_KEY, res); } catch {}
              renderHomePanel(true);
            }
          };
          reader.readAsDataURL(f);
        });
        ap(acts, bt('ag-wp-btn is-ghost', customMedia ? '更换动图' : '换上我的动图', () => fileInp.click()), fileInp);
        if (customMedia) {
          ap(acts, bt('ag-wp-btn is-ghost', '恢复小猫精灵', () => {
            try { getWin()?.localStorage?.removeItem?.(WELCOME_MEDIA_KEY); } catch {}
            renderHomePanel(true);
          }));
        }
        ap(body, acts);
        ap(card, stageWrap, body);
        ap(panel, card);
      });
    };

    const _unusedLegacyRenderHomePanel = (force = false) => {
      if (isDestroyed() || !usageCore) return;
      const panel = ensurePanelSeat();
      if (!panel) return;
      const fmtTok = usageCore.formatCompactTokens, fmtCnt = usageCore.formatHomeCount, fmtD = usageCore.homeShortDate;
      const lang = normStudioLang(getLang()), rawUi = uiText(lang), hm = getWin()?.__agPrismHomeI18n || G.__agPrismHomeI18n, hs = hm && (hm[lang] || (!lang.startsWith('zh') && hm.en));
      const ui = hs ? { ...hs } : {};
      if (rawUi) for (const k in rawUi) if (rawUi[k] !== undefined && rawUi[k] !== '') ui[k] = rawUi[k];
      const fb = studioFb(lang), skeleton = !usageHasData;
      const aggKey = `${usageDataEpoch}|${usageRecords.size}|${activeRange}|${activeWorkspace}|${+includeArchived}|${metricMode}|${lang}|${bookPick}`;
      if (!cachedAggData || cachedAggKey !== aggKey) {
        cachedAggData = usageCore.aggregateUsageRollup([...usageRecords.values()], activeRange, bookPick, lang, undefined, { workspace: activeWorkspace, includeArchived, metricMode });
        cachedAggKey = aggKey;
      }
      const data = cachedAggData, dm = data.model || '—', wsList = Array.isArray(data.workspaces) ? data.workspaces : [];
      if (activeWorkspace !== 'all' && wsList.length && !wsList.some((w) => w.id === activeWorkspace)) { activeWorkspace = 'all'; return renderHomePanel(true); }
      const isQuotasTab = activeTab === 'quotas', arch = toNum(data.archivedSessions), hasArch = !!(data.hasArchived || arch > 0);
      const renderKey = [curScope, lang, ui.tabOverview || '', ui.homeScopeAll || '', activeTab, activeRange, activeWorkspace, +includeArchived, metricMode, +hasArch, +modelsExpanded, +isExpanded, +skeleton, needsQuotaUi() ? `${+!!quotaPending}:${quotaEpoch}` : 0, usageRecords.size, data.sessions, arch, data.calls, data.tokens, data.subagentTokens || 0, data.cacheHitRate?.toFixed(3) ?? '-', data.activeDays, dm].join('|');
      if (!force && renderKey === lastPanelRenderKey && panel.childElementCount > 0) return;
      lastPanelRenderKey = renderKey;

      const d = getDoc(), ae = d?.activeElement;
      let focusSel = '';
      if (ae && panel.contains?.(ae)) for (const a of ['data-ag-hs-expand', 'data-ag-scope-toggle', 'data-metric-mode', 'data-tab', 'data-range', 'data-ag-cs-ws-filter']) { const v = ae.getAttribute?.(a); if (v != null) { focusSel = a.startsWith('data-ag-') && a !== 'data-ag-cs-ws-filter' ? `[${a}]` : `[${a}="${v}"]`; break; } }

      const clrEl = (e) => { const u = G.__agPrismSvgUtil; if (u) u.mount(e); else if (e.replaceChildren) e.replaceChildren(); else for (let c; (c = e.firstChild || e.children?.[0]); ) e.removeChild ? e.removeChild(c) : (e.children.length = 0); };
      runGuardedMut(() => { clrEl(panel);
      const headLeft = dv(HC + 'head-left'), tabs = dv(HC + 'tabs');
      for (const [id, k, fbT] of [['overview', 'tabOverview', 'Overview'], ['models', 'tabModels', 'Models'], ['quotas', 'tabQuotas', 'Quotas']]) {
        ap(tabs, bt(HC + 'tab', ui[k] || fbT, () => {
          activeTab = id;
          if (id !== 'models') { focusedModelId = ''; modelsFocusCtl = null; syncEscListener(false); }
          if (id === 'quotas') warmQuotaSnap();
          renderHomePanel();
        }, dAct('data-tab', id, activeTab === id)));
      }
      ap(headLeft, tabs);
      const scopeLabel = formatScopeBadge(curScope);
      if (scopeLabel) { const badge = markNoTr(sp('ag-cs-home-scope-badge', scopeLabel, { 'data-scope': curScope, 'data-scope-kind': curScope.startsWith('ssh:') ? 'ssh' : 'remote' })); badge.title = scopeLabel; ap(headLeft, badge); }

      const scL = 'homeScopeAll,homeScopeActive,homeScopeActiveCount,homeScopeArchivedCount,homeLocalOnlyTag,homeLocalScopeNote,homeScopeHistoryNote'.split(',').map((k, i) => ui[k] || fb[11 + i]);
      const headRight = dv(HC + 'head-right');
      if (!isQuotasTab) {
        if (wsList.length) {
          const sel = mk('select', HC + 'ws-select', { 'data-ag-cs-ws-filter': '1', 'aria-label': ui.workspaceFilterAria || 'Workspace filter' });
          const addOpt = (v, t) => { const o = mk('option', '', t); o.value = v; ap(sel, o); };
          addOpt('all', ui.workspaceAll || 'All Projects');
          for (const ws of wsList) addOpt(ws.id, `${detectedCurrentWorkspace && ws.id === detectedCurrentWorkspace ? '● ' : ''}${ws.id} (${fmtTok(ws.tokens)})`);
          sel.value = activeWorkspace;
          sel.addEventListener('change', () => { activeWorkspace = sel.value || 'all'; renderHomePanel(); });
          ap(headRight, sel);
        }
        if (!skeleton && (hasArch || !includeArchived)) {
          const tTip = `${scL[0]} / ${scL[1]}`, sv = isFn(d?.createElementNS) ? ap(mkSv(d, 'svg', ['viewBox', '0 0 24 24', 'aria-hidden', 'true', 'focusable', 'false']), mkSv(d, 'path', ['d', 'M7 10h14l-4-4m0 8H3l4 4'])) : null;
          const tg = ap(bt('ag-cs-hs-tg', '', () => { includeArchived = !includeArchived; try { getLs()?.setItem(scopePrefKey, includeArchived ? 'all' : 'active'); } catch {} cachedAggKey = ''; renderHomePanel(true); }, { 'data-ag-scope-toggle': includeArchived ? 'all' : 'active', 'aria-pressed': String(!includeArchived), 'aria-label': tTip }), sv, sp('', includeArchived ? scL[0] : scL[1]));
          tg.title = scL[6] ? `${tTip} · ${scL[6]}` : tTip;
          ap(headRight, tg);
        }
        const mFb = METRIC_FB[normStudioLang(lang)] || METRIC_FB.en;
        const metrics = dv(HC + 'metrics', { 'data-ag-token-scope': '1', role: 'group' });
        for (const [mId, mLbl, mTip] of [['all', mFb[0], mFb[3]], ['billable', mFb[1], mFb[4]]]) {
          ap(metrics, bt(HC + 'metric', mLbl, () => {
            if (metricMode === mId) return;
            metricMode = mId;
            try { getLs()?.setItem(tokenScopePrefKey, metricMode); } catch {}
            cachedAggKey = '';
            renderHomePanel(true);
          }, { ...dAct('data-metric-mode', mId, metricMode === mId), 'aria-pressed': String(metricMode === mId), title: mTip }));
        }
        ap(headRight, metrics);
        const ranges = dv(HC + 'ranges');
        for (const r of usageCore.HOME_RANGES) ap(ranges, bt(HC + 'range', usageCore.homeRangeLabel?.(r, lang) || r.labelEn, () => { activeRange = r.id; renderHomePanel(); }, dAct('data-range', r.id, activeRange === r.id)));
        ap(headRight, ranges);
      }
      if (expApi) {
        ap(headRight, expApi.createExpandToggleButton(d, isExpanded, lang, () => {
          isExpanded = !isExpanded;
          expApi.writeExpandedPref(getLs(), isExpanded);
          if (isExpanded) warmQuotaSnap();
          expApi.animatePanelToggle(panelEl, isExpanded, () => { expApi.syncExpandedAttrs(panelSeat, panelEl, isExpanded); renderHomePanel(true); }, d, getWin());
        }));
      }
      ap(panel, ap(dv(HC + 'panel-head'), headLeft, headRight));
      if (isQuotasTab) return renderQuotasView(panel, lang, ui);

      const makeLocalNote = () => null;
      const ac = fmtCnt(toNum(data.activeSessions)), ar = fmtCnt(arch), arSplit = arch > 0 ? `${scL[2]} ${ac} · ${scL[3]} ${ar}` : '', sS = arSplit || (!includeArchived ? scL[1] : ''), stC = HC + 'stat', skA = skeleton ? { 'data-skeleton': '' } : null, fmt = usageCore.homeShortDateFormat(lang);
      if (activeTab === 'overview') {
        const cacheVal = isFin(data.cacheHitRate) ? usageCore.fmtPct(data.cacheHitRate * 100, 1) : '—';
        const cacheTitle = isFin(data.cacheHitRate) ? `${ui.cacheRead || 'Cache'}: ${fmtTok(data.cacheReadTokens || 0)} / ${fmtTok(data.totalInput || 0)}${data.peakHour ? ` · ${data.peakHour}` : ''}` : data.peakHour || '—';
        const subTok = toNum(data.subagentTokens), subSes = toNum(data.subagentSessions), subPct = data.tokens > 0 && subTok > 0 ? Math.round((subTok / data.tokens) * 100) : 0;
        const uL = 'subagentsUnit,tokenUnit,swarmBadge'.split(',').map((k, i) => ui[k] || fb[i]);
        const swarmSub = subTok > 0 ? (isFn(ui.swarmSplitSub) ? ui.swarmSplitSub(100 - subPct, subPct) : ui.swarmSplitFmt ? ui.swarmSplitFmt.replace('{0}', 100 - subPct).replace('{1}', subPct) : `Main ${100 - subPct}% · ${uL[2]} ${subPct}%`) : '';
        const sT = `${data.sessions}${subSes > 0 ? ` + ${subSes} ${uL[0]}` : ''}${arSplit ? ` (${arSplit})` : ''}`;
        const sTip = arch > 0 && scL[6] ? `${sT} · ${scL[6]}` : sT;
        const stats = dv(stC + 's');
        for (const [k, lb, vt, tt, stx] of [
          ['sessions', ui.kpiSessions || 'Sessions', fmtCnt(data.sessions), sTip, sS],
          ['calls', ui.kpiCalls || 'Messages', fmtCnt(data.calls), data.calls],
          ['tokens', metricMode === 'billable' ? (ui.kpiBillableTokens || (METRIC_FB[normStudioLang(lang)] || METRIC_FB.en)[2]) : (ui.kpiTokens || 'Total tokens'), fmtTok(data.tokens), `${fmtCnt(data.tokens)} ${uL[1]}${swarmSub ? ` (${swarmSub})` : ''}`, swarmSub || scL[4]],
          ['days', ui.kpiDays || 'Active days', fmtCnt(data.activeDays), data.activeDays],
          ['cache', ui.kpiCacheHit || 'Cache Hit Rate', cacheVal, cacheTitle, scL[4]],
          ['model', ui.kpiFavModel || 'Favorite model', dm, dm],
        ]) {
          const cell = dv(stC, { 'data-stat': k, ...skA }), val = sp(stC + '-value', skeleton ? '' : vt), sEl = !skeleton && stx ? sp(stC + '-sub', stx) : null;
          if (!skeleton) { val.title = tt; if (sEl) sEl.title = tt; }
          ap(stats, ap(cell, sp(stC + '-label', lb), val, sEl));
        }
        const heat = dv(HC + 'heat', { ...skA, 'data-local-only': '1' }), heatFrag = isFn(d?.createDocumentFragment) ? d.createDocumentFragment() : heat;
        for (const c of data.grid.cells) {
          const lv = c.level, tip = skeleton ? '' : `${fmtD(fmt, c.date)} — ${fmtTok(c.tokens)} ${uL[1]}`;
          ap(heatFrag, sp(HC + 'heat-cell', skeleton ? { 'data-level': lv } : { 'data-level': lv, 'data-tip': tip, 'aria-label': tip }));
        }
        if (heatFrag !== heat) ap(heat, heatFrag);
        ap(heat, heatTipEl = markNoTr(sp(HC + 'heat-hint', { 'aria-hidden': 'true' })));
        heat.addEventListener('mouseover', (ev) => { const t = ev.target?.closest?.('.' + HC + 'heat-cell'); if (t) showHeatTip(t, heat); });
        heat.addEventListener('mouseleave', hideHeatTip);
        const funEl = data.funBook ? sp(HC + 'fun', data.funBook) : null, noteEl = makeLocalNote();
        if (isExpanded && expApi) {
          expApi.renderExpandedOverview({
            panel, doc: d, mainNodes: [stats, heat, funEl, noteEl], lang, ui, fb, liveQuotaSnap, quotaPending, usageCore,
            quotaCooldownSec: quotaCooldownSec(),
            onSyncQuota: syncQuotaNow,
            onInspectQuotas: () => { activeTab = 'quotas'; warmQuotaSnap(); renderHomePanel(); },
          });
          return;
        }
        ap(panel, stats, heat, funEl, noteEl);
      } else {
        const emptyMsg = ui.noModelUsage || 'No model usage data yet';
        const emptyModelsText = !includeArchived && arch > 0 ? `${emptyMsg} (${scL[3]} ${ar})` : emptyMsg;
        modelsFocusCtl = chartApi?.renderModelsView?.({
          panel, doc: d, data, ui, fb, lang, modelsExpanded, focusedModelId, emptyModelsText,
          onToggleExpanded: () => { modelsExpanded = !modelsExpanded; renderHomePanel(); },
          onFocusChange: (nextId) => {
            focusedModelId = nextId || '';
            syncEscListener(Boolean(focusedModelId));
          },
          makeLocalNote, fmtTok, fmtD, fmt, usageCore, runGuardedMut, isDestroyed,
        }) || null;
        syncEscListener(Boolean(focusedModelId));
      }
      });
      if (focusSel) try { panel.querySelector?.(focusSel)?.focus?.(); } catch {}
    };

    const dispose = () => {
      if (disposed) return;
      if (welcomeCleanup) { try { welcomeCleanup(); } catch {} welcomeCleanup = null; }
      syncEscListener(false);
      modelsFocusCtl = null;
      focusedModelId = '';
      flushUsageCacheNow();
      disposed = true; unmountPanelSeat(); restoreGreetings(); usageRecords.clear();
      cachedAggData = null; clearQuota();
    };

    return {
      scheduleUsageRollupRefresh, refreshUsageRollup, refreshLiveTelemetrySnapshot, syncGreeting, restoreGreetings, parkPanelSeat, unmountPanelSeat, renderHomePanel, flushUsageCacheNow, clearQuota, dispose,
      wasHero: () => wasHero, getScopeKey: () => curScope,
      getUsageRecordsCount: () => cacheStore?.n() ?? usageRecords.size,
      hasConnectedPanel: () => !!(panelEl && panelEl.isConnected),
    };
  };

  const resolveHomeModelColours = (...a) => getModelsChartApi()?.resolveHomeModelColours?.(...a) || {};
  const api = { createHomeStudioPanelController, hasPersistedTokens, resolveHomeModelColours };
  if (typeof module === 'object' && module.exports) module.exports = api;
  G.__agPrismHomeStudioPanel = G.__agHomeStudioPanel = api;
})(typeof globalThis < 'u' ? globalThis : window);
