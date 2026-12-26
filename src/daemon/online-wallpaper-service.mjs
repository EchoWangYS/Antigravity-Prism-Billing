// Antigravity-Prism-Billing — Online Wallpaper Discovery & Local Cache Service (Zero API Key, China-Friendly)
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const WALLPAPER_SAVE_DIR = () => path.join(os.homedir(), 'Pictures', 'Antigravity-Wallpapers');
const MAX_THUMB_BYTES = 220 * 1024;
const MAX_FULL_BYTES = 25 * 1024 * 1024;
const MIN_FULL_BYTES = 6 * 1024;
const THUMB_CACHE = new Map();
const LIST_CACHE = new Map();
const LIST_CACHE_TTL_MS = 10 * 60 * 1000;

export const ONLINE_360_CATEGORIES = Object.freeze([
  { id: '36', label: '4K 专区' },
  { id: '9', label: '风景大片' },
  { id: '15', label: '小清新' },
  { id: '26', label: '动漫卡通' },
  { id: '14', label: '萌宠动物' },
  { id: '10', label: '炫酷时尚' },
]);

export const ONLINE_HOT_KEYWORDS = Object.freeze([
  '春日', '樱花', '极简浅色', '水墨国风', '星空极光', '森林治愈', '雪山海景', '动漫风景',
]);

function detectImageType(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: '.jpg', mime: 'image/jpeg' };
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return { ext: '.png', mime: 'image/png' };
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return { ext: '.webp', mime: 'image/webp' };
  if (buf.subarray(0, 4).toString('ascii') === 'GIF8') return { ext: '.gif', mime: 'image/gif' };
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii');
    if (brand === 'avif' || brand === 'avis') return { ext: '.avif', mime: 'image/avif' };
  }
  return null;
}

function isSafeHttpUrl(raw) {
  try {
    const u = new URL(String(raw || '').trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

async function fetchBufferWithTimeout(url, { timeoutMs = 8000, maxBytes = MAX_FULL_BYTES, referer = '' } = {}) {
  if (!isSafeHttpUrl(url)) throw new Error('invalid_url');
  const ac = new AbortController();
  const tm = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const headers = {
      'User-Agent': UA,
      'Accept': 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
    };
    if (referer) headers.Referer = referer;
    const res = await fetch(url, { signal: ac.signal, headers, redirect: 'follow' });
    if (!res.ok) throw new Error(`http_${res.status}`);
    const cl = Number(res.headers.get('content-length') || 0);
    if (cl > maxBytes) throw new Error('file_too_large');
    const arr = new Uint8Array(await res.arrayBuffer());
    if (arr.byteLength > maxBytes) throw new Error('file_too_large');
    return Buffer.from(arr);
  } finally {
    clearTimeout(tm);
  }
}

async function fetchTextWithTimeout(url, { timeoutMs = 8000 } = {}) {
  if (!isSafeHttpUrl(url)) throw new Error('invalid_url');
  const ac = new AbortController();
  const tm = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ac.signal,
      headers: {
        'User-Agent': UA,
        'Accept': 'application/json,text/html,text/plain,*/*',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      },
      redirect: 'follow',
    });
    if (!res.ok) throw new Error(`http_${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(tm);
  }
}

function cacheThumb(key, dataUrl) {
  if (THUMB_CACHE.has(key)) THUMB_CACHE.delete(key);
  THUMB_CACHE.set(key, dataUrl);
  while (THUMB_CACHE.size > 160) {
    const first = THUMB_CACHE.keys().next().value;
    if (first === undefined) break;
    THUMB_CACHE.delete(first);
  }
}

async function fetchThumbDataUrl(thumbUrl, referer = '') {
  if (!isSafeHttpUrl(thumbUrl)) return '';
  if (THUMB_CACHE.has(thumbUrl)) return THUMB_CACHE.get(thumbUrl);
  try {
    const buf = await fetchBufferWithTimeout(thumbUrl, { timeoutMs: 4500, maxBytes: MAX_THUMB_BYTES, referer });
    const img = detectImageType(buf);
    if (!img) return '';
    const dataUrl = `data:${img.mime};base64,${buf.toString('base64')}`;
    cacheThumb(thumbUrl, dataUrl);
    return dataUrl;
  } catch {
    return '';
  }
}

async function hydrateThumbs(items, concurrency = 6) {
  const out = items.map((x) => ({ ...x, thumbDataUrl: '' }));
  let cursor = 0;
  const worker = async () => {
    while (cursor < out.length) {
      const idx = cursor++;
      const it = out[idx];
      if (!it?.thumbUrl) continue;
      it.thumbDataUrl = await fetchThumbDataUrl(it.thumbUrl, it.referer || '');
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, out.length) }, worker));
  return out;
}

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function cleanTitle(raw, fallback = '在线壁纸') {
  const s = decodeHtmlEntities(raw).replace(/\s+/g, ' ').replace(/[_|｜\-—].*?(彼岸|壁纸|桌面|新浪|搜狐|网易|百度|千图|摄图).*$/i, '').trim();
  return (s || fallback).slice(0, 38);
}

async function fetchBingDaily(page = 1) {
  const p = Math.max(1, Math.min(2, Number(page) || 1));
  const idx = (p - 1) * 8;
  const url = `https://cn.bing.com/HPImageArchive.aspx?format=js&idx=${idx}&n=8&mkt=zh-CN`;
  const raw = await fetchTextWithTimeout(url, { timeoutMs: 7000 });
  const parsed = JSON.parse(raw);
  const imgs = Array.isArray(parsed?.images) ? parsed.images : [];
  const items = imgs.map((im) => {
    const base = String(im?.urlbase || '').trim();
    const sd = String(im?.startdate || '');
    const dateTag = sd.length === 8 ? `${sd.slice(4, 6)}-${sd.slice(6, 8)}` : '每日';
    const rawTitle = String(im?.title || '').trim() || String(im?.copyright || '').split('(')[0].trim() || '必应每日壁纸';
    return {
      id: `bing_${sd || crypto.createHash('sha1').update(base).digest('hex').slice(0, 10)}`,
      source: 'bing-daily',
      title: cleanTitle(rawTitle, '必应每日壁纸'),
      badge: `${dateTag} · 4K`,
      thumbUrl: base ? `https://cn.bing.com${base}_400x240.jpg` : `https://cn.bing.com${im.url}`,
      fullUrl: base ? `https://cn.bing.com${base}_UHD.jpg` : `https://cn.bing.com${im.url}`,
      fallbackUrl: base ? `https://cn.bing.com${base}_1920x1080.jpg` : '',
      referer: 'https://cn.bing.com/',
    };
  });
  return { items, hasMore: p < 2 };
}

async function fetchBingSearch(query, page = 1) {
  const q = String(query || '').trim() || '风景';
  const p = Math.max(1, Math.min(8, Number(page) || 1));
  const first = (p - 1) * 12 + 1;
  const searchKw = /壁纸|wallpaper/i.test(q) ? q : `${q} 高清壁纸`;
  const url = `https://cn.bing.com/images/async?q=${encodeURIComponent(searchKw)}&first=${first}&count=20&qft=+filterui:aspect-wide+filterui:imagesize-wallpaper`;
  const html = await fetchTextWithTimeout(url, { timeoutMs: 8000 });
  const re = /m="(\{[^"]+\})"/g;
  const seen = new Set();
  const items = [];
  let m;
  while ((m = re.exec(html)) && items.length < 12) {
    try {
      const obj = JSON.parse(decodeHtmlEntities(m[1]));
      const murl = String(obj?.murl || '').trim();
      const turl = String(obj?.turl || '').trim();
      if (!isSafeHttpUrl(murl) || !isSafeHttpUrl(turl) || seen.has(murl)) continue;
      if (/\.(?:gif|svg|ico)(?:[?#]|$)/i.test(murl)) continue;
      seen.add(murl);
      const idHash = crypto.createHash('sha1').update(murl).digest('hex').slice(0, 12);
      const thumbSep = turl.includes('?') ? '&' : '?';
      items.push({
        id: `bimg_${idHash}`,
        source: 'bing-search',
        title: cleanTitle(obj.t || q, q),
        badge: '高清搜图',
        thumbUrl: `${turl}${thumbSep}w=320&h=180&c=7`,
        fullUrl: murl,
        fallbackUrl: `${turl}${thumbSep}w=1920&h=1080&c=7`,
        referer: isSafeHttpUrl(obj?.purl) ? obj.purl : 'https://cn.bing.com/',
      });
    } catch {}
  }
  return { items, hasMore: items.length >= 8 && p < 8 };
}

async function fetch360Category(categoryId = '36', page = 1) {
  const cid = ONLINE_360_CATEGORIES.some((c) => c.id === String(categoryId)) ? String(categoryId) : '36';
  const p = Math.max(1, Math.min(10, Number(page) || 1));
  const start = (p - 1) * 12;
  const url = `http://wallpaper.apc.360.cn/index.php?c=WallPaper&a=getAppsByCategory&cid=${encodeURIComponent(cid)}&start=${start}&count=12&from=360chrome`;
  const raw = await fetchTextWithTimeout(url, { timeoutMs: 8000 });
  const parsed = JSON.parse(raw);
  const list = Array.isArray(parsed?.data) ? parsed.data : [];
  const catName = ONLINE_360_CATEGORIES.find((c) => c.id === cid)?.label || '精选';
  const items = list
    .filter((x) => x && isSafeHttpUrl(x.url))
    .map((x) => {
      const fullUrl = String(x.url || '').trim();
      const rawThumb = [x.img_1024_768, x.url_thumb, fullUrl].find((u) => isSafeHttpUrl(u)) || fullUrl;
      const thumbUrl = rawThumb.replace(/\/(?:bdr\/__\d+|bdm\/\d+_\d+_\d+)\//, '/bdm/360_220_75/');
      const fallbackUrl = [x.img_1600_900, x.img_1440_900, x.url_mid, x.img_1024_768].find((u) => isSafeHttpUrl(u)) || '';
      const rawTag = String(x.utag || '').trim().split(/\s+/).slice(0, 3).join(' ');
      const resTag = String(x.resolution || '').trim() || 'HD';
      return {
        id: `w360_${String(x.id || crypto.createHash('sha1').update(fullUrl).digest('hex').slice(0, 10))}`,
        source: '360',
        title: cleanTitle(rawTag || catName, catName),
        badge: resTag.length <= 12 ? resTag : '4K',
        thumbUrl,
        fullUrl,
        fallbackUrl,
        referer: '',
      };
    });
  return { items, hasMore: items.length >= 12 && p < 10 };
}

export async function listOnlineWallpapers(payload = {}) {
  const rawMode = String(payload.mode || 'bing-daily').trim();
  const mode = rawMode === 'search' || rawMode === '360' ? rawMode : 'bing-daily';
  const query = String(payload.query || '').trim();
  const categoryId = String(payload.categoryId || '36').trim();
  const page = Math.max(1, Number(payload.page) || 1);
  const cacheKey = `${mode}|${query.toLowerCase()}|${categoryId}|${page}`;
  const cached = LIST_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.at < LIST_CACHE_TTL_MS && !payload.force) {
    return { ok: true, mode, query, categoryId, page, ...cached.data, categories: ONLINE_360_CATEGORIES, hotKeywords: ONLINE_HOT_KEYWORDS };
  }
  try {
    let data;
    if (mode === 'search') data = await fetchBingSearch(query, page);
    else if (mode === '360') data = await fetch360Category(categoryId, page);
    else data = await fetchBingDaily(page);
    const hydrated = await hydrateThumbs(data.items, 6);
    const result = { items: hydrated, hasMore: Boolean(data.hasMore) };
    LIST_CACHE.set(cacheKey, { at: Date.now(), data: result });
    while (LIST_CACHE.size > 40) {
      const first = LIST_CACHE.keys().next().value;
      if (first === undefined) break;
      LIST_CACHE.delete(first);
    }
    return { ok: true, mode, query, categoryId, page, ...result, categories: ONLINE_360_CATEGORIES, hotKeywords: ONLINE_HOT_KEYWORDS };
  } catch (err) {
    return {
      ok: false,
      mode,
      query,
      categoryId,
      page,
      items: [],
      hasMore: false,
      categories: ONLINE_360_CATEGORIES,
      hotKeywords: ONLINE_HOT_KEYWORDS,
      error: String(err?.message || err || 'online_wallpaper_fetch_failed'),
    };
  }
}

export async function downloadOnlineWallpaper(payload = {}) {
  const fullUrl = String(payload.fullUrl || '').trim();
  const fallbackUrl = String(payload.fallbackUrl || '').trim();
  const thumbUrl = String(payload.thumbUrl || '').trim();
  const referer = String(payload.referer || '').trim();
  const source = String(payload.source || 'online').replace(/[^a-z0-9_-]/gi, '').slice(0, 16) || 'online';
  const rawId = String(payload.id || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 32);
  const title = cleanTitle(payload.title || '', 'online-wallpaper');

  const candidates = [];
  if (isSafeHttpUrl(fullUrl)) candidates.push({ url: fullUrl, referer });
  if (isSafeHttpUrl(fullUrl) && referer) candidates.push({ url: fullUrl, referer: '' });
  if (isSafeHttpUrl(fallbackUrl)) candidates.push({ url: fallbackUrl, referer: 'https://cn.bing.com/' });
  if (isSafeHttpUrl(thumbUrl)) candidates.push({ url: thumbUrl, referer: 'https://cn.bing.com/' });
  if (!candidates.length) {
    return { ok: false, error: 'missing_wallpaper_url' };
  }

  const saveDir = WALLPAPER_SAVE_DIR();
  fs.mkdirSync(saveDir, { recursive: true });
  const hash = crypto.createHash('sha1').update(fullUrl || fallbackUrl || thumbUrl).digest('hex').slice(0, 12);
  const baseName = `${source}_${rawId || hash}_${hash.slice(0, 6)}`;

  // Reuse already-downloaded file if present and valid
  for (const ext of ['.jpg', '.png', '.webp', '.avif']) {
    const existing = path.join(saveDir, baseName + ext);
    try {
      const st = fs.statSync(existing);
      if (st.isFile() && st.size >= MIN_FULL_BYTES) {
        return { ok: true, savedPath: existing, fileName: path.basename(existing), bytes: st.size, cached: true, title };
      }
    } catch {}
  }

  let lastErr = 'download_failed';
  for (const cand of candidates) {
    try {
      const buf = await fetchBufferWithTimeout(cand.url, { timeoutMs: 14000, maxBytes: MAX_FULL_BYTES, referer: cand.referer });
      if (buf.length < MIN_FULL_BYTES) { lastErr = 'image_too_small'; continue; }
      const img = detectImageType(buf);
      if (!img) { lastErr = 'invalid_image_magic'; continue; }
      const targetPath = path.join(saveDir, baseName + img.ext);
      const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpPath, buf);
      fs.renameSync(tmpPath, targetPath);
      return { ok: true, savedPath: targetPath, fileName: path.basename(targetPath), bytes: buf.length, cached: false, title };
    } catch (err) {
      lastErr = String(err?.message || err || 'download_failed');
    }
  }
  return { ok: false, error: lastErr };
}
