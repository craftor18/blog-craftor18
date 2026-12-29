#!/usr/bin/env node
/**
 * 每天收集生物信息学公开条目，整份覆盖 src/data/daily-digest.json。
 * 只保留当天这一份，不写往期文件。
 *
 * 来源：
 * - bioRxiv 生物信息学：https://connect.biorxiv.org/biorxiv_xml.php?subject=bioinformatics
 * - Nature 生物信息学主题：https://www.nature.com/subjects/bioinformatics.rss
 * 备用（仅当上面两个来源合起来不足 10 条时才用，例如某个源站故障）：
 * - bioRxiv 官方 API，只取 bioinformatics 分类：https://api.biorxiv.org/details/biorxiv/<起>/<止>/<游标>?category=bioinformatics
 *
 * 健壮性：每个来源单独抓取，带超时和重试；单个来源失败只记警告，不影响其他来源。
 * 所有来源合起来仍不足 10 条时，保留原来的快报并以失败退出，便于在 Actions 里看到。
 *
 * 选取规则：去掉讣告、撤稿和更正，按发表日期从新到旧，取 10 条。
 * 这是按新旧选取，不是按阅读量或引用量排名。
 */
import { writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BIORXIV = 'https://connect.biorxiv.org/biorxiv_xml.php?subject=bioinformatics';
const NATURE = 'https://www.nature.com/subjects/bioinformatics.rss';
const TARGET = resolve('src/data/daily-digest.json');
const WANT = 10;

const ATTEMPTS = Number(process.env.DIGEST_FETCH_ATTEMPTS || 3);
const TIMEOUT_MS = Number(process.env.DIGEST_FETCH_TIMEOUT_MS || 30000);
const RETRY_DELAY_MS = Number(process.env.DIGEST_RETRY_DELAY_MS || 5000);

const SKIP = /obituar|retraction|correction|erratum|讣告|撤稿/i;

function decode(text) {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function strip(text) {
  return decode(text || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tag(block, name) {
  const re = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i');
  const m = block.match(re);
  return m ? m[1] : '';
}

function isoDate(raw) {
  const s = strip(raw);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function shanghaiToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 抓取文本：超时 + 重试（网络错误、超时、429、5xx 会重试；其他 4xx 不重试）。 */
async function fetchText(url) {
  let lastErr;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    let retryable = true;
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 blog-daily-digest',
          Accept: 'application/rss+xml, application/xml, application/json, text/xml, */*',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.ok) return await res.text();
      retryable = res.status === 429 || res.status >= 500;
      lastErr = new Error(`${url} 返回 ${res.status}`);
    } catch (err) {
      lastErr = new Error(`${url} 请求失败：${err?.cause?.code || err?.name || err?.message || err}`);
    }
    if (!retryable || attempt === ATTEMPTS) break;
    console.warn(`第 ${attempt} 次抓取失败（${lastErr.message}），${RETRY_DELAY_MS / 1000} 秒后重试`);
    await sleep(RETRY_DELAY_MS * attempt);
  }
  throw lastErr;
}

function parseItems(xml, sourceFallback) {
  const blocks = xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi) || [];
  return blocks.map((block) => {
    const title = strip(tag(block, 'title'));
    let link = strip(tag(block, 'link'));
    link = link.replace(/\?rss=1$/, '');
    const published = isoDate(tag(block, 'dc:date') || tag(block, 'pubDate') || tag(block, 'prism:publicationDate'));
    const desc = strip(tag(block, 'description') || tag(block, 'content:encoded'));
    const source = strip(tag(block, 'dc:source')) || sourceFallback;
    return { title, url: link, published, desc, source };
  }).filter((item) => item.title && /^https?:\/\//.test(item.url) && !SKIP.test(item.title));
}

function clip(text, n = 220) {
  if (!text) return '';
  if (text.length <= n) return text;
  return text.slice(0, n).replace(/\s+\S*$/, '') + '…';
}

function summaryOf(item) {
  const excerpt = clip(item.desc);
  if (!excerpt) return `${item.source} 于 ${item.published || '近期'} 发布。原文见链接。`;
  return `${item.source}。摘要摘录：${excerpt}`;
}

function dedupe(pool) {
  const seen = new Set();
  const unique = [];
  for (const item of pool) {
    const key = item.title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return unique;
}

function shiftDate(ymd, days) {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** 备用：bioRxiv 官方 API 的 bioinformatics 分类，最近 10 天。 */
async function fetchBiorxivApiFallback() {
  const today = shanghaiToday();
  const from = shiftDate(today, -10);
  const out = [];
  // API 按日期从旧到新返回，必须翻完整个区间，最后再按日期排序，否则只会拿到最早的论文。
  for (let cursor = 0, page = 0; page < 40; page++) {
    const url = `https://api.biorxiv.org/details/biorxiv/${from}/${today}/${cursor}?category=bioinformatics`;
    const data = JSON.parse(await fetchText(url));
    const coll = Array.isArray(data.collection) ? data.collection : [];
    for (const p of coll) {
      if (p.category && String(p.category).toLowerCase() !== 'bioinformatics') continue;
      const title = strip(p.title);
      if (!title || !p.doi || SKIP.test(title)) continue;
      out.push({
        title,
        url: `https://www.biorxiv.org/content/${p.doi}v${p.version || 1}`,
        published: isoDate(p.date || ''),
        desc: strip(p.abstract || ''),
        source: 'bioRxiv',
      });
    }
    const total = Number(data.messages?.[0]?.total || 0);
    cursor += coll.length;
    if (!coll.length || cursor >= total) break;
  }
  return out;
}

async function collectSource(name, url, fallbackLabel) {
  try {
    const xml = await fetchText(url);
    const items = parseItems(xml, fallbackLabel);
    if (!items.length) {
      console.warn(`::warning::来源 ${name} 返回了内容，但没有解析出条目`);
      return [];
    }
    console.log(`来源 ${name}：${items.length} 条`);
    return items;
  } catch (err) {
    console.warn(`::warning::来源 ${name} 不可用，已跳过：${err.message}`);
    return [];
  }
}

const results = await Promise.all([
  collectSource('bioRxiv', BIORXIV, 'bioRxiv'),
  collectSource('Nature', NATURE, 'Nature'),
]);
let pool = results.flat();
let unique = dedupe(pool);

if (unique.length < WANT) {
  console.warn(`::warning::主要来源只有 ${unique.length} 条，改用备用 bioRxiv API 补足`);
  try {
    const extra = await fetchBiorxivApiFallback();
    console.log(`备用来源 bioRxiv API：${extra.length} 条`);
    pool = pool.concat(extra);
    unique = dedupe(pool);
  } catch (err) {
    console.warn(`::warning::备用来源 bioRxiv API 不可用：${err.message}`);
  }
}

unique.sort((a, b) => (b.published || '').localeCompare(a.published || ''));
const picked = unique.slice(0, WANT);
if (picked.length !== WANT) {
  console.error(`::error::只收集到 ${picked.length} 条，不足 ${WANT} 条，保留原来的快报。`);
  process.exit(1);
}

const today = shanghaiToday();
const next = {
  date: today,
  timezone: 'Asia/Shanghai',
  headline: '每日生信快报',
  note: '只保留当天这一期。下一天整份替换，不另存往期。条目按公开来源的发表日期从新到旧选取。',
  items: picked.map((item, i) => ({
    rank: i + 1,
    title: item.title,
    summary: summaryOf(item),
    source: item.source,
    published: item.published || today,
    url: item.url,
  })),
};

let prevDate = '';
try {
  prevDate = JSON.parse(readFileSync(TARGET, 'utf8')).date || '';
} catch {}

writeFileSync(TARGET, JSON.stringify(next, null, 2) + '\n');
console.log(`已用 ${today} 的 ${WANT} 条覆盖 ${prevDate || '原有'} 快报。`);
for (const item of next.items) {
  console.log(`${item.rank}. ${item.published} ${item.source} ${item.title}`);
}
