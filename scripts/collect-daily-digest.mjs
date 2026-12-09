#!/usr/bin/env node
/**
 * 每天收集生物信息学公开条目，整份覆盖 src/data/daily-digest.json。
 * 只保留当天这一份，不写往期文件。
 *
 * 来源：
 * - bioRxiv 生物信息学：https://connect.biorxiv.org/biorxiv_xml.php?subject=bioinformatics
 * - Nature 生物信息学主题：https://www.nature.com/subjects/bioinformatics.rss
 *
 * 选取规则：去掉讣告、撤稿和更正，按发表日期从新到旧，取 10 条。
 * 这是按新旧选取，不是按阅读量或引用量排名。
 */
import { writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BIORXIV = 'https://connect.biorxiv.org/biorxiv_xml.php?subject=bioinformatics';
const NATURE = 'https://www.nature.com/subjects/bioinformatics.rss';
const TARGET = resolve('src/data/daily-digest.json');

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

async function fetchText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 blog-daily-digest' } });
  if (!res.ok) throw new Error(`${url} 返回 ${res.status}`);
  return res.text();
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

const [bioXml, natXml] = await Promise.all([fetchText(BIORXIV), fetchText(NATURE)]);
const pool = [
  ...parseItems(bioXml, 'bioRxiv'),
  ...parseItems(natXml, 'Nature'),
];

const seen = new Set();
const unique = [];
for (const item of pool) {
  const key = item.title.toLowerCase();
  if (seen.has(key)) continue;
  seen.add(key);
  unique.push(item);
}

unique.sort((a, b) => (b.published || '').localeCompare(a.published || ''));
const picked = unique.slice(0, 10);
if (picked.length !== 10) {
  console.error(`只收集到 ${picked.length} 条，不足 10 条，保留原来的快报。`);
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
console.log(`已用 ${today} 的 10 条覆盖 ${prevDate || '原有'} 快报。`);
for (const item of next.items) {
  console.log(`${item.rank}. ${item.published} ${item.source} ${item.title}`);
}
