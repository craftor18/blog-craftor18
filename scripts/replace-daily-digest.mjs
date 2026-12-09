#!/usr/bin/env node
/**
 * 用一份新的「每日生信快报」整份替换 src/data/daily-digest.json。
 * 不追加、不另存往期。必须正好 10 条，且每条都有标题、摘要、来源、日期和链接。
 *
 * 用法：node scripts/replace-daily-digest.mjs path/to/next-day.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const input = process.argv[2];
if (!input) {
  console.error('用法：node scripts/replace-daily-digest.mjs <新一期.json>');
  process.exit(1);
}

const next = JSON.parse(readFileSync(resolve(input), 'utf8'));
const requiredTop = ['date', 'headline', 'items'];
for (const key of requiredTop) {
  if (next[key] == null) {
    console.error(`缺少字段：${key}`);
    process.exit(1);
  }
}
if (!/^\d{4}-\d{2}-\d{2}$/.test(next.date)) {
  console.error('date 必须是 YYYY-MM-DD');
  process.exit(1);
}
if (!Array.isArray(next.items) || next.items.length !== 10) {
  console.error(`必须正好 10 条，当前是 ${Array.isArray(next.items) ? next.items.length : '非数组'}`);
  process.exit(1);
}

const ranks = new Set();
for (const [i, item] of next.items.entries()) {
  for (const key of ['rank', 'title', 'summary', 'source', 'published', 'url']) {
    if (item[key] == null || item[key] === '') {
      console.error(`第 ${i + 1} 条缺少 ${key}`);
      process.exit(1);
    }
  }
  if (!/^https?:\/\//.test(item.url)) {
    console.error(`第 ${i + 1} 条链接不是 http(s)：${item.url}`);
    process.exit(1);
  }
  if (ranks.has(item.rank)) {
    console.error(`序号重复：${item.rank}`);
    process.exit(1);
  }
  ranks.add(item.rank);
}

const target = resolve('src/data/daily-digest.json');
const prev = JSON.parse(readFileSync(target, 'utf8'));
writeFileSync(target, JSON.stringify(next, null, 2) + '\n');
console.log(`已用 ${next.date} 的 10 条替换 ${prev.date} 的内容。往期没有另存。`);
