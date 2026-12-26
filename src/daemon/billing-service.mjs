// Antigravity Prism Billing — 本地只读日均额度、实时模型价格折算(CNY/USD)与订阅回本计算服务
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import https from 'node:https';
import { resolveUsageCachePath } from './constants.mjs';
import { readUsageSnapshot } from './telemetry-cache-reader.mjs';
import { writeFileAtomicSync } from './fs-atomic.mjs';

const DEFAULT_PREFS = Object.freeze({
  currency: 'CNY',
  monthlyPriceCNY: 145,
  monthlyBudgetCNY: 0, // 0 = 不限预算，>0 显示本月预算进度条与超额提醒
  usdToCny: 7.2,
  pillMode: 'daily', // 'daily' | 'today' | '30d' | 'roi'
  range: '30d',      // 'today' | '7d' | '30d' | 'all'
});

// 2026 内置兜底公开费率（美元 / 百万 Token），优先使用同步后的在线价格目录覆盖
const BUILTIN_PRICING = Object.freeze({
  'gemini-4-neon':       { input: 2.0,  cacheRead: 0.20, cacheWrite: 2.5,  output: 12.0 },
  'gemini-4-carbon':     { input: 1.25, cacheRead: 0.125, cacheWrite: 1.56, output: 10.0 },
  'gemini-4-argon':      { input: 2.5,  cacheRead: 0.25, cacheWrite: 3.12, output: 15.0 },
  'gemini-4-hydrogen':   { input: 0.30, cacheRead: 0.03, cacheWrite: 0.38, output: 2.5 },
  'gemini-4-helium':     { input: 0.25, cacheRead: 0.025, cacheWrite: 0.31, output: 1.5 },
  'gemini-3.8-flash':    { input: 0.30, cacheRead: 0.03, cacheWrite: 0.38, output: 2.5 },
  'gemini-3-flash':      { input: 0.30, cacheRead: 0.03, cacheWrite: 0.38, output: 2.5 },
  'gemini-3-pro':        { input: 1.25, cacheRead: 0.125, cacheWrite: 1.56, output: 10.0 },
  'gemini-2.5-pro':      { input: 1.25, cacheRead: 0.125, cacheWrite: 1.56, output: 10.0 },
  'gemini-2.5-flash':    { input: 0.30, cacheRead: 0.03, cacheWrite: 0.38, output: 2.5 },
  'claude-opus-4-6':     { input: 15.0, cacheRead: 1.50, cacheWrite: 18.75, output: 75.0 },
  'claude-opus-4-5':     { input: 15.0, cacheRead: 1.50, cacheWrite: 18.75, output: 75.0 },
  'claude-sonnet-4-6':   { input: 3.0,  cacheRead: 0.30, cacheWrite: 3.75, output: 15.0 },
  'claude-sonnet-4-5':   { input: 3.0,  cacheRead: 0.30, cacheWrite: 3.75, output: 15.0 },
  'claude-haiku-4-5':    { input: 0.80, cacheRead: 0.08, cacheWrite: 1.0,  output: 4.0 },
  'gpt-5':               { input: 2.50, cacheRead: 0.25, cacheWrite: 2.50, output: 10.0 },
  'gpt-oss-120b':        { input: 0.60, cacheRead: 0.06, cacheWrite: 0.75, output: 2.4 },
  'orchestrator':        { input: 2.0,  cacheRead: 0.20, cacheWrite: 2.5,  output: 12.0 },
});

const MODEL_ALIASES = Object.freeze({
  model_placeholder_m532: 'gemini-4-neon',
  model_placeholder_m535: 'gemini-4-neon',
  model_placeholder_m427: 'gemini-4-carbon',
  model_placeholder_m318: 'gemini-3.8-flash',
  model_placeholder_m319: 'gemini-3.8-flash',
  model_placeholder_m320: 'gemini-3.8-flash',
  model_placeholder_m35: 'claude-sonnet-4-6',
  model_placeholder_m26: 'claude-opus-4-6',
  model_openai_gpt_oss_120b_medium: 'gpt-oss-120b',
});

let legacyLedgerCache = { sig: '', dayMap: null };
let pricingCatalogCache = { sig: '', models: null, updatedAt: '', source: 'builtin' };

const toNum = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

const pad2 = (n) => (n < 10 ? `0${n}` : String(n));

export function localDayKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function addDaysKey(now, deltaDays) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + deltaDays);
  return localDayKey(d);
}

export function normalizeModelKey(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const low = s.toLowerCase();
  if (MODEL_ALIASES[low]) return MODEL_ALIASES[low];
  const cleaned = low
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s*\[[^\]]*\]\s*/g, ' ')
    .replace(/[^a-z0-9.+-]+/g, '-')
    .replace(/^-|-$/g, '');
  if (BUILTIN_PRICING[cleaned]) return cleaned;
  if (/neon/.test(cleaned)) return 'gemini-4-neon';
  if (/carbon/.test(cleaned)) return 'gemini-4-carbon';
  if (/argon/.test(cleaned)) return 'gemini-4-argon';
  if (/hydrogen/.test(cleaned)) return 'gemini-4-hydrogen';
  if (/helium/.test(cleaned)) return 'gemini-4-helium';
  if (/orchestrator/.test(cleaned)) return 'orchestrator';
  if (/claude.*opus.*4[.-]?6/.test(cleaned)) return 'claude-opus-4-6';
  if (/claude.*opus/.test(cleaned)) return 'claude-opus-4-5';
  if (/claude.*sonnet.*4[.-]?6/.test(cleaned)) return 'claude-sonnet-4-6';
  if (/claude.*sonnet/.test(cleaned)) return 'claude-sonnet-4-5';
  if (/claude.*haiku/.test(cleaned)) return 'claude-haiku-4-5';
  if (/gemini.*3\.?8.*flash/.test(cleaned)) return 'gemini-3.8-flash';
  if (/gemini.*3.*pro/.test(cleaned)) return 'gemini-3-pro';
  if (/gemini.*3.*flash/.test(cleaned)) return 'gemini-3-flash';
  if (/gemini.*2\.?5.*pro/.test(cleaned)) return 'gemini-2.5-pro';
  if (/gemini.*2\.?5.*flash/.test(cleaned)) return 'gemini-2.5-flash';
  if (/gpt-oss/.test(cleaned)) return 'gpt-oss-120b';
  if (/gpt-5/.test(cleaned)) return 'gpt-5';
  return cleaned;
}

export function prettyModelName(raw) {
  const s = String(raw || '').trim();
  if (!s) return 'Unknown';
  const low = s.toLowerCase();
  if (low === 'model_placeholder_m532' || low === 'gemini-4-neon') return 'Gemini 4 Neon';
  if (low === 'model_placeholder_m427' || low === 'gemini-4-carbon') return 'Gemini 4 Carbon';
  if (low === 'model_placeholder_m318' || low === 'gemini-3.8-flash') return 'Gemini 3.8 Flash';
  if (low === 'model_placeholder_m35' || low === 'claude-sonnet-4-6') return 'Claude Sonnet 4.6';
  if (low === 'model_placeholder_m26' || low === 'claude-opus-4-6') return 'Claude Opus 4.6';
  const g4m = low.match(/^gemini-4-(neon|carbon|argon|hydrogen|helium)(?:-tiered)?(?:-(low|medium|high|xhigh))?$/);
  if (g4m) {
    const fam = g4m[1][0].toUpperCase() + g4m[1].slice(1);
    const tier = g4m[2] ? ` (${g4m[2] === 'xhigh' ? 'XHigh' : g4m[2][0].toUpperCase() + g4m[2].slice(1)})` : '';
    return `Gemini 4 ${fam}${tier}`;
  }
  let cleaned = s.replace(/\s*\[\d+[km]\]/gi, '').trim();
  // 合并 "Gemini Neon (High)" 与 "Gemini 4 Neon (High)" 等同系列名称
  cleaned = cleaned.replace(/^Gemini\s+(Neon|Carbon|Argon|Hydrogen|Helium)\b/i, 'Gemini 4 $1');
  return cleaned;
}

function readJsonSafe(filePath) {
  try {
    if (!filePath || !fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

export function loadBillingPrefs(configDir) {
  const prefPath = path.join(configDir, 'billing-prefs.json');
  const raw = readJsonSafe(prefPath);
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PREFS };
  const currency = raw.currency === 'USD' ? 'USD' : 'CNY';
  const monthlyPriceCNY = Number.isFinite(Number(raw.monthlyPriceCNY)) && Number(raw.monthlyPriceCNY) >= 0
    ? Number(raw.monthlyPriceCNY) : DEFAULT_PREFS.monthlyPriceCNY;
  const monthlyBudgetCNY = Number.isFinite(Number(raw.monthlyBudgetCNY)) && Number(raw.monthlyBudgetCNY) >= 0
    ? Number(raw.monthlyBudgetCNY) : DEFAULT_PREFS.monthlyBudgetCNY;
  const usdToCny = Number.isFinite(Number(raw.usdToCny)) && Number(raw.usdToCny) > 0.5 && Number(raw.usdToCny) < 30
    ? Number(raw.usdToCny) : DEFAULT_PREFS.usdToCny;
  const pillMode = ['daily', 'today', '30d', 'roi'].includes(raw.pillMode) ? raw.pillMode : DEFAULT_PREFS.pillMode;
  const range = ['today', '7d', '30d', 'all'].includes(raw.range) ? raw.range : DEFAULT_PREFS.range;
  return { currency, monthlyPriceCNY, monthlyBudgetCNY, usdToCny, pillMode, range };
}

export function saveBillingPrefs(configDir, patch = {}) {
  const cur = loadBillingPrefs(configDir);
  const next = { ...cur };
  if (patch.currency === 'CNY' || patch.currency === 'USD') next.currency = patch.currency;
  if (patch.monthlyPriceCNY !== undefined && Number.isFinite(Number(patch.monthlyPriceCNY)) && Number(patch.monthlyPriceCNY) >= 0) {
    next.monthlyPriceCNY = Math.round(Number(patch.monthlyPriceCNY) * 100) / 100;
  }
  if (patch.monthlyBudgetCNY !== undefined && Number.isFinite(Number(patch.monthlyBudgetCNY)) && Number(patch.monthlyBudgetCNY) >= 0) {
    next.monthlyBudgetCNY = Math.round(Number(patch.monthlyBudgetCNY) * 100) / 100;
  }
  if (patch.usdToCny !== undefined && Number.isFinite(Number(patch.usdToCny)) && Number(patch.usdToCny) > 0.5 && Number(patch.usdToCny) < 30) {
    next.usdToCny = Math.round(Number(patch.usdToCny) * 1000) / 1000;
  }
  if (['daily', 'today', '30d', 'roi'].includes(patch.pillMode)) next.pillMode = patch.pillMode;
  if (['today', '7d', '30d', 'all'].includes(patch.range)) next.range = patch.range;
  fs.mkdirSync(configDir, { recursive: true });
  writeFileAtomicSync(path.join(configDir, 'billing-prefs.json'), JSON.stringify(next, null, 2));
  return next;
}

function loadExternalPricingCatalog(configDir) {
  const candidates = [
    path.join(configDir, 'billing-pricing-cache.json'),
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'AntigravityContextMeter', 'pricing_catalog_cache.json') : '',
  ].filter(Boolean);

  for (const fp of candidates) {
    try {
      const st = fs.statSync(fp);
      const sig = `${fp}:${st.size}:${st.mtimeMs}`;
      if (pricingCatalogCache.sig === sig && pricingCatalogCache.models) {
        return pricingCatalogCache;
      }
      const parsed = readJsonSafe(fp);
      if (parsed?.models && typeof parsed.models === 'object') {
        const flat = {};
        for (const [k, rules] of Object.entries(parsed.models)) {
          const arr = Array.isArray(rules) ? rules : [rules];
          const r = arr.find((x) => x && Number.isFinite(Number(x.inputPerMillion ?? x.input)));
          if (!r) continue;
          const inp = Number(r.inputPerMillion ?? r.input ?? 0);
          const out = Number(r.outputPerMillion ?? r.output ?? 0);
          const cr = Number(r.cacheReadPerMillion ?? r.cacheRead ?? inp * 0.1);
          const cw = Number(r.cacheWritePerMillion ?? r.cacheWrite ?? inp * 1.25);
          if (inp > 0 || out > 0) {
            flat[k.toLowerCase()] = { input: inp, output: out, cacheRead: cr, cacheWrite: cw };
          }
        }
        pricingCatalogCache = {
          sig,
          models: flat,
          updatedAt: String(parsed.updatedAt || new Date(st.mtimeMs).toISOString()),
          source: fp.includes('billing-pricing-cache') ? 'synced' : 'local-catalog',
        };
        return pricingCatalogCache;
      }
    } catch {}
  }
  return { sig: 'builtin', models: {}, updatedAt: '', source: 'builtin' };
}

export function resolveModelPricing(rawModel, externalModels = {}) {
  const key = normalizeModelKey(rawModel);
  if (!key) return null;
  if (externalModels[key]) return { key, ...externalModels[key] };
  const rawLow = String(rawModel || '').trim().toLowerCase();
  if (externalModels[rawLow]) return { key, ...externalModels[rawLow] };
  if (BUILTIN_PRICING[key]) return { key, ...BUILTIN_PRICING[key] };
  // Fuzzy prefix match against external catalog
  for (const [k, v] of Object.entries(externalModels)) {
    if (k === key || k.startsWith(key) || key.startsWith(k)) return { key, ...v };
  }
  return null;
}

export function estimateUsageCostUSD(entry, externalModels = {}) {
  const pricing = resolveModelPricing(entry.modelKey || entry.model, externalModels);
  if (!pricing) return { costUSD: 0, savingsUSD: 0, priced: false };
  const inp = toNum(entry.input);
  const cr = toNum(entry.cacheRead);
  const cw = toNum(entry.cacheWrite);
  const out = toNum(entry.output);
  const costUSD = (inp * pricing.input + cr * pricing.cacheRead + cw * pricing.cacheWrite + out * pricing.output) / 1e6;
  const fullPromptUSD = (cr * pricing.input) / 1e6;
  const actualCacheUSD = (cr * pricing.cacheRead) / 1e6;
  const savingsUSD = Math.max(0, fullPromptUSD - actualCacheUSD);
  return { costUSD, savingsUSD, priced: true };
}

function emptyModelBucket(name) {
  return { name, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0, calls: 0, costUSD: 0, savingsUSD: 0 };
}

function emptyDayBucket() {
  return { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0, calls: 0, costUSD: 0, savingsUSD: 0, models: new Map() };
}

function addModelUsage(dayBucket, modelName, vals) {
  const mName = prettyModelName(modelName);
  let mb = dayBucket.models.get(mName);
  if (!mb) {
    mb = emptyModelBucket(mName);
    dayBucket.models.set(mName, mb);
  }
  for (const target of [dayBucket, mb]) {
    target.input += vals.input;
    target.output += vals.output;
    target.cacheRead += vals.cacheRead;
    target.cacheWrite += vals.cacheWrite;
    target.total += vals.total;
    target.calls += vals.calls;
    target.costUSD += vals.costUSD;
    target.savingsUSD += vals.savingsUSD;
  }
}

function readLegacyLedgerDays(externalModels) {
  const ledgerPath = path.join(os.homedir(), '.gemini', 'antigravity', 'pricing_ledger_v1.json');
  try {
    const st = fs.statSync(ledgerPath);
    const sig = `${ledgerPath}:${st.size}:${st.mtimeMs}:${pricingCatalogCache.sig}`;
    if (legacyLedgerCache.sig === sig && legacyLedgerCache.dayMap) {
      return legacyLedgerCache.dayMap;
    }
    const raw = readJsonSafe(ledgerPath);
    const calls = raw?.calls && typeof raw.calls === 'object' ? raw.calls : null;
    if (!calls) return new Map();
    const dayMap = new Map();
    for (const c of Object.values(calls)) {
      if (!c || typeof c !== 'object') continue;
      const dk = typeof c.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(c.date)
        ? c.date.slice(0, 10)
        : (c.timestamp ? localDayKey(new Date(Number(c.timestamp))) : '');
      if (!dk) continue;
      const input = toNum(c.inputTokens ?? c.input);
      const cacheRead = toNum(c.cacheReadTokens ?? c.cacheTokens ?? c.cacheRead);
      const cacheWrite = toNum(c.cacheWriteTokens ?? c.cacheWrite);
      const output = toNum(c.outputTokens ?? c.output);
      const total = toNum(c.totalTokens) || (input + cacheRead + cacheWrite + output);
      if (total <= 0) continue;
      const modelStr = c.modelLabel || c.model || c.modelKey || 'Unknown';
      const est = estimateUsageCostUSD({ model: modelStr, modelKey: c.modelKey, input, cacheRead, cacheWrite, output }, externalModels);
      const costUSD = (c.isPriced && Number.isFinite(Number(c.costUSD)) && Number(c.costUSD) > 0)
        ? Number(c.costUSD)
        : est.costUSD;
      let db = dayMap.get(dk);
      if (!db) {
        db = emptyDayBucket();
        dayMap.set(dk, db);
      }
      addModelUsage(db, modelStr, {
        input, output, cacheRead, cacheWrite, total, calls: 1,
        costUSD, savingsUSD: est.savingsUSD,
      });
    }
    legacyLedgerCache = { sig, dayMap };
    return dayMap;
  } catch {
    return new Map();
  }
}

function readPrismUsageDays(configDir, ctx, externalModels) {
  const dayMap = new Map();
  const seenRecords = new Map();
  const tel = ctx?.rpc?.telemetrySubsystem || ctx?.telemetrySubsystem || null;

  // 1) Disk obsidian-prism-usage-rollup-cache.json (resolveUsageCachePath takes a file path or null, NOT configDir)
  try {
    const cachePath = (typeof tel?.resolveUsageCachePath === 'function' ? tel.resolveUsageCachePath() : '')
      || resolveUsageCachePath();
    const snap = readUsageSnapshot(cachePath);
    if (snap?.scopesMap && typeof snap.scopesMap.entries === 'function') {
      for (const [scopeKey, bucket] of snap.scopesMap.entries()) {
        if (!bucket || typeof bucket.entries !== 'function') continue;
        for (const [id, entry] of bucket.entries()) {
          if (entry?.record?.days) seenRecords.set(`${scopeKey}:${id}`, entry.record);
        }
      }
    }
  } catch {}

  // 2) Live in-memory telemetry cache (freshest unsaved turns before disk flush)
  try {
    const memScopes = tel?._usageDiskCache;
    if (memScopes && typeof memScopes.entries === 'function') {
      for (const [scopeKey, bucket] of memScopes.entries()) {
        if (!bucket || typeof bucket.entries !== 'function') continue;
        for (const [id, entry] of bucket.entries()) {
          if (entry?.record?.days) seenRecords.set(`${scopeKey}:${id}`, entry.record);
        }
      }
    }
  } catch {}

  for (const rec of seenRecords.values()) {
    const days = rec?.days;
    if (!days || typeof days !== 'object') continue;
    for (const [dk, dObj] of Object.entries(days)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dk) || !dObj || typeof dObj !== 'object') continue;
      let db = dayMap.get(dk);
      if (!db) {
        db = emptyDayBucket();
        dayMap.set(dk, db);
      }
      const models = dObj.models && typeof dObj.models === 'object' ? dObj.models : null;
      if (models && Object.keys(models).length > 0) {
        for (const [mKey, mObj] of Object.entries(models)) {
          const input = toNum(mObj?.input);
          const output = toNum(mObj?.output);
          const cacheRead = toNum(mObj?.cacheRead);
          const cacheWrite = toNum(mObj?.cacheWrite);
          const total = toNum(mObj?.total) || (input + output + cacheRead + cacheWrite);
          if (total <= 0) continue;
          const calls = Math.max(1, toNum(mObj?.calls));
          const est = estimateUsageCostUSD({ model: mKey, input, cacheRead, cacheWrite, output }, externalModels);
          addModelUsage(db, mKey, {
            input, output, cacheRead, cacheWrite, total, calls,
            costUSD: est.costUSD, savingsUSD: est.savingsUSD,
          });
        }
      } else {
        const input = toNum(dObj.input);
        const output = toNum(dObj.output);
        const cacheRead = toNum(dObj.cacheRead);
        const cacheWrite = toNum(dObj.cacheWrite);
        const total = toNum(dObj.total || dObj.tokens) || (input + output + cacheRead + cacheWrite);
        if (total <= 0) continue;
        const est = estimateUsageCostUSD({ model: 'gemini-4-neon', input, cacheRead, cacheWrite, output }, externalModels);
        addModelUsage(db, 'Gemini', {
          input, output, cacheRead, cacheWrite, total, calls: Math.max(1, toNum(dObj.calls)),
          costUSD: est.costUSD, savingsUSD: est.savingsUSD,
        });
      }
    }
  }
  return dayMap;
}

let persistedLedgerCache = { sig: '', lastFlushAt: 0, lastHash: '' };

function readPersistedLedgerDays(configDir) {
  const fp = path.join(configDir, 'billing-ledger-history.json');
  const raw = readJsonSafe(fp);
  const dayMap = new Map();
  const days = raw?.days && typeof raw.days === 'object' ? raw.days : null;
  if (!days) return dayMap;
  for (const [dk, d] of Object.entries(days)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dk) || !d || typeof d !== 'object') continue;
    const db = emptyDayBucket();
    db.input = toNum(d.input);
    db.output = toNum(d.output);
    db.cacheRead = toNum(d.cacheRead);
    db.cacheWrite = toNum(d.cacheWrite);
    db.total = toNum(d.total);
    db.calls = toNum(d.calls);
    db.costUSD = toNum(d.costUSD);
    db.savingsUSD = toNum(d.savingsUSD);
    if (d.models && typeof d.models === 'object') {
      for (const [mName, m] of Object.entries(d.models)) {
        if (!m || typeof m !== 'object') continue;
        db.models.set(mName, {
          name: mName,
          input: toNum(m.input),
          output: toNum(m.output),
          cacheRead: toNum(m.cacheRead),
          cacheWrite: toNum(m.cacheWrite),
          total: toNum(m.total),
          calls: toNum(m.calls),
          costUSD: toNum(m.costUSD),
          savingsUSD: toNum(m.savingsUSD),
        });
      }
    }
    if (db.total > 0) dayMap.set(dk, db);
  }
  return dayMap;
}

function flushPersistedLedgerDays(configDir, mergedDays) {
  try {
    const nowMs = Date.now();
    if (nowMs - persistedLedgerCache.lastFlushAt < 45000 && persistedLedgerCache.lastHash) return;
    let totalTokens = 0;
    const outDays = {};
    const keys = [...mergedDays.keys()].sort();
    for (const dk of keys) {
      const db = mergedDays.get(dk);
      if (!db || db.total <= 0) continue;
      totalTokens += Math.round(db.total);
      const modelsObj = {};
      for (const [mName, mb] of db.models.entries()) {
        modelsObj[mName] = {
          input: Math.round(mb.input),
          output: Math.round(mb.output),
          cacheRead: Math.round(mb.cacheRead),
          cacheWrite: Math.round(mb.cacheWrite),
          total: Math.round(mb.total),
          calls: Math.round(mb.calls),
          costUSD: Number(mb.costUSD.toFixed(6)),
          savingsUSD: Number(mb.savingsUSD.toFixed(6)),
        };
      }
      outDays[dk] = {
        input: Math.round(db.input),
        output: Math.round(db.output),
        cacheRead: Math.round(db.cacheRead),
        cacheWrite: Math.round(db.cacheWrite),
        total: Math.round(db.total),
        calls: Math.round(db.calls),
        costUSD: Number(db.costUSD.toFixed(6)),
        savingsUSD: Number(db.savingsUSD.toFixed(6)),
        models: modelsObj,
      };
    }
    const hash = `${keys.length}:${totalTokens}`;
    if (hash === persistedLedgerCache.lastHash) return;
    fs.mkdirSync(configDir, { recursive: true });
    writeFileAtomicSync(
      path.join(configDir, 'billing-ledger-history.json'),
      JSON.stringify({ schemaVersion: 1, updatedAt: new Date().toISOString(), days: outDays })
    );
    persistedLedgerCache.lastFlushAt = nowMs;
    persistedLedgerCache.lastHash = hash;
  } catch {}
}

function mergeDayMaps(prismDays, legacyDays, persistedDays = new Map()) {
  const allDates = new Set([...prismDays.keys(), ...legacyDays.keys(), ...persistedDays.keys()]);
  const merged = new Map();
  let legacyMaxDate = '';
  for (const d of legacyDays.keys()) if (d > legacyMaxDate) legacyMaxDate = d;

  for (const dk of allDates) {
    const p = prismDays.get(dk);
    const l = legacyDays.get(dk);
    const s = persistedDays.get(dk);
    let best = null;
    if (p && !l) best = p;
    else if (l && !p) best = l;
    else if (p && l) {
      best = (p.total >= l.total * 0.85 || dk > legacyMaxDate) ? p : l;
    }
    if (s && (!best || s.total > best.total * 1.02)) {
      best = s;
    }
    if (best) merged.set(dk, best);
  }
  return merged;
}

function aggregateRange(mergedDays, rangeId, now, usdToCny) {
  const todayStr = localDayKey(now);
  let startStr = null;
  if (rangeId === 'today') startStr = todayStr;
  else if (rangeId === '7d') startStr = addDaysKey(now, -6);
  else if (rangeId === '30d') startStr = addDaysKey(now, -29);

  let totalTokens = 0, inputTokens = 0, outputTokens = 0, cacheReadTokens = 0, cacheWriteTokens = 0;
  let calls = 0, costUSD = 0, savingsUSD = 0, activeDays = 0;
  const activeDayCostsUSD = [];
  const modelMap = new Map();

  for (const [dk, db] of mergedDays.entries()) {
    if (startStr && dk < startStr) continue;
    if (db.total <= 0) continue;
    activeDays += 1;
    activeDayCostsUSD.push(db.costUSD);
    totalTokens += db.total;
    inputTokens += db.input;
    outputTokens += db.output;
    cacheReadTokens += db.cacheRead;
    cacheWriteTokens += db.cacheWrite;
    calls += db.calls;
    costUSD += db.costUSD;
    savingsUSD += db.savingsUSD;
    for (const [mName, mb] of db.models.entries()) {
      let dst = modelMap.get(mName);
      if (!dst) {
        dst = emptyModelBucket(mName);
        modelMap.set(mName, dst);
      }
      dst.input += mb.input;
      dst.output += mb.output;
      dst.cacheRead += mb.cacheRead;
      dst.cacheWrite += mb.cacheWrite;
      dst.total += mb.total;
      dst.calls += mb.calls;
      dst.costUSD += mb.costUSD;
      dst.savingsUSD += mb.savingsUSD;
    }
  }

  const denomDays = Math.max(1, activeDays);
  const calendarDays = rangeId === 'today' ? 1 : rangeId === '7d' ? 7 : rangeId === '30d' ? 30 : denomDays;
  activeDayCostsUSD.sort((a, b) => a - b);
  const mid = Math.floor(activeDayCostsUSD.length / 2);
  const medianDailyUSD = activeDayCostsUSD.length === 0
    ? 0
    : activeDayCostsUSD.length % 2 === 1
      ? activeDayCostsUSD[mid]
      : (activeDayCostsUSD[mid - 1] + activeDayCostsUSD[mid]) / 2;
  const promptTokens = inputTokens + cacheReadTokens;
  const cacheHitRate = promptTokens > 0 ? Math.round((cacheReadTokens / promptTokens) * 1000) / 10 : 0;
  const costCNY = costUSD * usdToCny;
  const savingsCNY = savingsUSD * usdToCny;

  const byModel = [...modelMap.values()]
    .sort((a, b) => (b.costUSD - a.costUSD) || (b.total - a.total))
    .slice(0, 8)
    .map((m) => {
      const mp = m.input + m.cacheRead;
      return {
        name: m.name,
        tokens: Math.round(m.total),
        calls: Math.round(m.calls),
        cacheHitRate: mp > 0 ? Math.round((m.cacheRead / mp) * 1000) / 10 : 0,
        costUSD: Number(m.costUSD.toFixed(4)),
        costCNY: Number((m.costUSD * usdToCny).toFixed(2)),
        sharePct: costUSD > 0 ? Math.round((m.costUSD / costUSD) * 1000) / 10 : (totalTokens > 0 ? Math.round((m.total / totalTokens) * 1000) / 10 : 0),
      };
    });

  return {
    range: rangeId,
    activeDays,
    totalTokens: Math.round(totalTokens),
    inputTokens: Math.round(inputTokens),
    outputTokens: Math.round(outputTokens),
    cacheReadTokens: Math.round(cacheReadTokens),
    cacheWriteTokens: Math.round(cacheWriteTokens),
    calls: Math.round(calls),
    cacheHitRate,
    costUSD: Number(costUSD.toFixed(4)),
    costCNY: Number(costCNY.toFixed(2)),
    cacheSavingsUSD: Number(savingsUSD.toFixed(4)),
    cacheSavingsCNY: Number(savingsCNY.toFixed(2)),
    dailyAvgTokens: Math.round(totalTokens / denomDays),
    dailyAvgUSD: Number((costUSD / denomDays).toFixed(4)),
    dailyAvgCNY: Number((costCNY / denomDays).toFixed(2)),
    calendarDays,
    calendarAvgUSD: Number((costUSD / calendarDays).toFixed(4)),
    calendarAvgCNY: Number((costCNY / calendarDays).toFixed(2)),
    medianDailyUSD: Number(medianDailyUSD.toFixed(4)),
    medianDailyCNY: Number((medianDailyUSD * usdToCny).toFixed(2)),
    byModel,
  };
}

export function getBillingSummary(ctx, configDir, payload = {}) {
  const prefs = loadBillingPrefs(configDir);
  const rangeId = ['today', '7d', '30d', 'all'].includes(payload?.range) ? payload.range : prefs.range;
  const pricingInfo = loadExternalPricingCatalog(configDir);
  const externalModels = pricingInfo.models || {};
  const prismDays = readPrismUsageDays(configDir, ctx, externalModels);
  const legacyDays = readLegacyLedgerDays(externalModels);
  const persistedDays = readPersistedLedgerDays(configDir);
  const mergedDays = mergeDayMaps(prismDays, legacyDays, persistedDays);
  flushPersistedLedgerDays(configDir, mergedDays);
  const now = new Date();

  const todayAgg = aggregateRange(mergedDays, 'today', now, prefs.usdToCny);
  const monthAgg = aggregateRange(mergedDays, '30d', now, prefs.usdToCny);
  const selected = rangeId === 'today' ? todayAgg
    : rangeId === '30d' ? monthAgg
      : aggregateRange(mergedDays, rangeId, now, prefs.usdToCny);

  // 自然月（本月）汇总，用于月度预算进度条
  const monthPrefix = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
  let calMonthUSD = 0;
  let calMonthTokens = 0;
  let calMonthActiveDays = 0;
  for (const [dk, db] of mergedDays.entries()) {
    if (dk.startsWith(monthPrefix) && db.total > 0) {
      calMonthUSD += db.costUSD;
      calMonthTokens += db.total;
      calMonthActiveDays += 1;
    }
  }
  const calMonthCNY = Number((calMonthUSD * prefs.usdToCny).toFixed(2));
  const budgetCNY = prefs.monthlyBudgetCNY || 0;
  const budgetPct = budgetCNY > 0 ? Math.round((calMonthCNY / budgetCNY) * 100) : 0;

  const subCNY = prefs.monthlyPriceCNY;
  const roiPct = subCNY > 0 ? Math.round((monthAgg.costCNY / subCNY) * 100) : 0;
  const roiMultiple = subCNY > 0 ? Number((monthAgg.costCNY / subCNY).toFixed(2)) : 0;
  const netCNY = Number((monthAgg.costCNY - subCNY).toFixed(2));

  const recentDays = [];
  for (let i = -6; i <= 0; i++) {
    const dk = addDaysKey(now, i);
    const db = mergedDays.get(dk);
    recentDays.push({
      date: dk,
      shortDate: dk.slice(5),
      tokens: Math.round(db?.total || 0),
      costUSD: Number((db?.costUSD || 0).toFixed(4)),
      costCNY: Number(((db?.costUSD || 0) * prefs.usdToCny).toFixed(2)),
    });
  }

  // 26 周（约半年）每日用量热力图（对齐周日起点，与原 Home Studio 视觉一致）
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const heatStart = new Date(todayMidnight);
  heatStart.setDate(heatStart.getDate() - 181);
  heatStart.setDate(heatStart.getDate() - heatStart.getDay());
  const heatCells = [];
  let heatPeak = 0;
  for (const cur = new Date(heatStart); cur <= todayMidnight; cur.setDate(cur.getDate() + 1)) {
    const dk = localDayKey(cur);
    const db = mergedDays.get(dk);
    const tokens = Math.round(db?.total || 0);
    const costUSD = Number((db?.costUSD || 0).toFixed(4));
    const costCNY = Number(((db?.costUSD || 0) * prefs.usdToCny).toFixed(2));
    if (tokens > heatPeak) heatPeak = tokens;
    heatCells.push({ date: dk, tokens, costUSD, costCNY, level: 0 });
  }
  for (const c of heatCells) {
    if (c.tokens > 0 && heatPeak > 0) {
      c.level = Math.max(1, Math.min(5, Math.ceil((c.tokens / heatPeak) * 5)));
    }
  }

  return {
    ok: true,
    generatedAt: now.toISOString(),
    prefs,
    pricing: {
      source: pricingInfo.source,
      updatedAt: pricingInfo.updatedAt,
      modelCount: Object.keys(externalModels).length + Object.keys(BUILTIN_PRICING).length,
    },
    sources: {
      prismDays: prismDays.size,
      legacyDays: legacyDays.size,
      mergedDays: mergedDays.size,
    },
    quick: {
      todayCNY: todayAgg.costCNY,
      todayUSD: todayAgg.costUSD,
      todayTokens: todayAgg.totalTokens,
      dailyAvgCNY: monthAgg.dailyAvgCNY,
      dailyAvgUSD: monthAgg.dailyAvgUSD,
      dailyAvgTokens: monthAgg.dailyAvgTokens,
      monthCNY: monthAgg.costCNY,
      monthUSD: monthAgg.costUSD,
      roiPct,
      roiMultiple,
    },
    subscription: {
      monthlyPriceCNY: subCNY,
      monthlyBudgetCNY: budgetCNY,
      usdToCny: prefs.usdToCny,
      month30dCNY: monthAgg.costCNY,
      month30dUSD: monthAgg.costUSD,
      calMonthLabel: monthPrefix,
      calMonthCNY,
      calMonthUSD: Number(calMonthUSD.toFixed(4)),
      calMonthTokens: Math.round(calMonthTokens),
      calMonthActiveDays,
      budgetPct,
      roiPct,
      roiMultiple,
      netCNY,
    },
    selected,
    recentDays,
    heatmap: { cells: heatCells, peak: heatPeak },
  };
}

function fetchHttpsJson(url, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { 'User-Agent': 'AntigravityPrismBilling/1.0.0', Accept: 'application/json' }, timeout: timeoutMs }, (res) => {
      if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return fetchHttpsJson(res.headers.location, timeoutMs).then(resolve, reject);
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode}`));
      }
      const chunks = [];
      let total = 0;
      res.on('data', (c) => {
        total += c.length;
        if (total > 20 * 1024 * 1024) {
          req.destroy(new Error('Response too large'));
          return;
        }
        chunks.push(c);
      });
      res.on('end', () => {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        } catch (err) {
          reject(err);
        }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('Request timeout')));
  });
}

export async function refreshBillingPricing(configDir) {
  try {
    const raw = await fetchHttpsJson('https://models.dev/api.json', 12000);
    const models = {};
    if (raw && typeof raw === 'object') {
      for (const provider of Object.values(raw)) {
        const pModels = provider?.models;
        if (!pModels || typeof pModels !== 'object') continue;
        for (const [mid, info] of Object.entries(pModels)) {
          const cost = info?.cost;
          if (!cost || typeof cost !== 'object') continue;
          const inp = Number(cost.input);
          const out = Number(cost.output);
          if (!Number.isFinite(inp) && !Number.isFinite(out)) continue;
          const key = normalizeModelKey(mid);
          if (!key) continue;
          models[key] = [{
            inputPerMillion: Number.isFinite(inp) ? inp : 0,
            outputPerMillion: Number.isFinite(out) ? out : 0,
            cacheReadPerMillion: Number.isFinite(Number(cost.cache_read)) ? Number(cost.cache_read) : (Number.isFinite(inp) ? inp * 0.1 : 0),
            cacheWritePerMillion: Number.isFinite(Number(cost.cache_write)) ? Number(cost.cache_write) : (Number.isFinite(inp) ? inp * 1.25 : 0),
          }];
        }
      }
    }
    const payload = {
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      source: 'models.dev',
      modelCount: Object.keys(models).length,
      models,
    };
    fs.mkdirSync(configDir, { recursive: true });
    writeFileAtomicSync(path.join(configDir, 'billing-pricing-cache.json'), JSON.stringify(payload));
    pricingCatalogCache = { sig: '', models: null, updatedAt: '', source: 'builtin' };
    return { ok: true, modelCount: payload.modelCount, updatedAt: payload.updatedAt };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
}
