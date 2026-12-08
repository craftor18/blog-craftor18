#!/usr/bin/env node
/**
 * 可选：从 Notion 数据库同步文章到 src/content/{notes,logs}/
 *
 * 需要的环境变量（只放在本地 .env 或 Vercel 环境变量里，切勿提交到 Git）：
 *   NOTION_TOKEN        Notion 内部集成（Internal Integration）的 secret
 *   NOTION_DATABASE_ID  要同步的数据库 ID（并在 Notion 中把该数据库“连接”给集成）
 *
 * 数据库建议的属性（名称可在下方 PROPS 中修改）：
 *   标题 Name(title) · 栏目 Section(select: 学习笔记/工作日志 或 notes/logs)
 *   分类 Category(select) · 标签 Tags(multi_select) · 日期 Date(date)
 *   摘要 Description(rich_text) · 网址 Slug(rich_text，可选) · 状态 Status(select/status，值为 Published 才同步)
 *
 * 用法：npm run notion:sync        （未设置环境变量时会直接跳过，不影响构建）
 *       npm run notion:sync -- --dry  （只打印不写文件）
 */
import { mkdir, writeFile, readdir, unlink, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
// 简易 .env 读取（不引入额外依赖）
const envFile = join(ROOT, '.env');
if (existsSync(envFile)) {
  for (const line of (await readFile(envFile, 'utf8')).split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}
const TOKEN = process.env.NOTION_TOKEN;
const DB = process.env.NOTION_DATABASE_ID;
const DRY = process.argv.includes('--dry');
const PROPS = { title: 'Name', section: 'Section', category: 'Category', tags: 'Tags', date: 'Date', description: 'Description', slug: 'Slug', status: 'Status' };
const PUBLISHED = ['Published', '已发布', '发布'];

if (!TOKEN || !DB) {
  console.log('[notion-sync] 未设置 NOTION_TOKEN / NOTION_DATABASE_ID，跳过 Notion 同步。');
  process.exit(0);
}

const API = 'https://api.notion.com/v1';
const headers = { Authorization: `Bearer ${TOKEN}`, 'Notion-Version': '2022-06-28', 'Content-Type': 'application/json' };
async function notion(path, body) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(API + path, { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined });
    if (res.status === 429) { await new Promise((r) => setTimeout(r, 1000 * (attempt + 1))); continue; }
    if (!res.ok) throw new Error(`Notion API ${res.status}: ${await res.text()}`);
    return res.json();
  }
  throw new Error('Notion API: too many retries');
}

const plain = (rt = []) => rt.map((t) => t.plain_text).join('');
function rich(rt = []) {
  return rt.map((t) => {
    if (t.type === 'equation') return `$${t.equation.expression}$`;
    let s = t.plain_text;
    if (!s) return '';
    const a = t.annotations || {};
    if (a.code) s = '`' + s + '`';
    if (a.bold) s = `**${s}**`;
    if (a.italic) s = `*${s}*`;
    if (a.strikethrough) s = `~~${s}~~`;
    if (t.href) s = `[${s}](${t.href})`;
    return s;
  }).join('');
}
async function children(id) {
  const out = [];
  let cursor;
  do {
    const r = await notion(`/blocks/${id}/children?page_size=100${cursor ? `&start_cursor=${cursor}` : ''}`);
    out.push(...r.results);
    cursor = r.has_more ? r.next_cursor : undefined;
  } while (cursor);
  return out;
}
async function blocksToMd(id, depth = 0) {
  const lines = [];
  const pad = '  '.repeat(depth);
  let n = 0;
  for (const b of await children(id)) {
    const v = b[b.type] || {};
    n = b.type === 'numbered_list_item' ? n + 1 : 0;
    let s = '';
    switch (b.type) {
      case 'paragraph': s = rich(v.rich_text); break;
      case 'heading_1': s = `## ${rich(v.rich_text)}`; break; // 页面标题已是 h1，正文从 h2 开始
      case 'heading_2': s = `### ${rich(v.rich_text)}`; break;
      case 'heading_3': s = `#### ${rich(v.rich_text)}`; break;
      case 'bulleted_list_item': s = `${pad}- ${rich(v.rich_text)}`; break;
      case 'numbered_list_item': s = `${pad}${n}. ${rich(v.rich_text)}`; break;
      case 'to_do': s = `${pad}- [${v.checked ? 'x' : ' '}] ${rich(v.rich_text)}`; break;
      case 'quote': s = `> ${rich(v.rich_text)}`; break;
      case 'callout': s = `> ${v.icon?.emoji ?? '💡'} ${rich(v.rich_text)}`; break;
      case 'code': s = '```' + (v.language === 'plain text' ? 'text' : v.language || '') + '\n' + plain(v.rich_text) + '\n```'; break;
      case 'equation': s = `$$\n${v.expression}\n$$`; break;
      case 'divider': s = '---'; break;
      case 'image': {
        const url = v.type === 'external' ? v.external.url : v.file?.url;
        // 注意：Notion 托管文件的链接约 1 小时过期，长期使用建议改成外链图床或手动下载到 public/images/
        s = url ? `![${plain(v.caption)}](${url})` : '';
        break;
      }
      case 'bookmark': case 'link_preview': s = `[${v.url}](${v.url})`; break;
      case 'toggle': s = `<details><summary>${plain(v.rich_text)}</summary>\n\n${await blocksToMd(b.id)}\n\n</details>`; break;
      case 'table': {
        const rows = await children(b.id);
        const cells = rows.map((r) => r.table_row.cells.map((c) => rich(c).replace(/\|/g, '\\|')));
        if (cells.length) {
          s = [`| ${cells[0].join(' | ')} |`, `| ${cells[0].map(() => '---').join(' | ')} |`, ...cells.slice(1).map((c) => `| ${c.join(' | ')} |`)].join('\n');
        }
        break;
      }
      default: s = '';
    }
    if (s) lines.push(s);
    if (b.has_children && !['toggle', 'table'].includes(b.type)) lines.push(await blocksToMd(b.id, depth + 1));
  }
  return lines.join('\n\n');
}
const yamlStr = (s) => JSON.stringify(String(s ?? ''));
const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\w-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');

const pages = [];
let cursor;
do {
  const r = await notion(`/databases/${DB}/query`, { page_size: 100, start_cursor: cursor });
  pages.push(...r.results);
  cursor = r.has_more ? r.next_cursor : undefined;
} while (cursor);

const written = new Set();
for (const p of pages) {
  const pr = p.properties;
  const get = (k) => pr[PROPS[k]];
  const status = get('status')?.select?.name ?? get('status')?.status?.name;
  if (get('status') && !PUBLISHED.includes(status)) continue;
  const title = plain(get('title')?.title) || '无标题';
  const secRaw = get('section')?.select?.name ?? '学习笔记';
  const section = /log|日志/i.test(secRaw) ? 'logs' : 'notes';
  const date = get('date')?.date?.start ?? p.created_time;
  const slug = plain(get('slug')?.rich_text) || `${date.slice(0, 10)}-${slugify(title) || p.id.slice(0, 8)}`;
  const fm = [
    '---',
    `title: ${yamlStr(title)}`,
    `description: ${yamlStr(plain(get('description')?.rich_text))}`,
    `pubDate: ${date}`,
    `updatedDate: ${p.last_edited_time}`,
    `category: ${yamlStr(get('category')?.select?.name ?? '未分类')}`,
    `tags: [${(get('tags')?.multi_select ?? []).map((t) => yamlStr(t.name)).join(', ')}]`,
    'source: notion',
    `notionId: ${yamlStr(p.id)}`,
    '---',
    '',
  ].join('\n');
  const body = await blocksToMd(p.id);
  const file = join(ROOT, 'src/content', section, `notion-${slug}.md`);
  written.add(file);
  if (DRY) console.log('[dry]', file, title);
  else {
    await mkdir(join(ROOT, 'src/content', section), { recursive: true });
    await writeFile(file, fm + body + '\n');
    console.log('[notion-sync] 写入', file);
  }
}
// 清理 Notion 中已删除/取消发布的文章（只删除 notion- 前缀的文件）
for (const section of ['notes', 'logs']) {
  const dir = join(ROOT, 'src/content', section);
  if (!existsSync(dir)) continue;
  for (const f of await readdir(dir)) {
    const full = join(dir, f);
    if (f.startsWith('notion-') && extname(f) === '.md' && !written.has(full)) {
      if (DRY) console.log('[dry] 将删除', full); else { await unlink(full); console.log('[notion-sync] 删除', full); }
    }
  }
}
console.log(`[notion-sync] 完成：${written.size} 篇`);
