import { getCollection, type CollectionEntry } from 'astro:content';
import type { SectionKey } from '../site.config';
import { execFileSync } from 'node:child_process';
import { basename } from 'node:path';
import { withBase } from './base';

/** 补齐后的文章：title / pubDate 一定存在（上传的 Markdown 可能没写 frontmatter） */
export type Post = (CollectionEntry<'notes'> | CollectionEntry<'logs'>) & {
  section: SectionKey;
  data: { title: string; pubDate: Date };
};

const isProd = import.meta.env.PROD;

/** 正文里第一个一级标题（跳过代码块） */
export function firstHeading(body = ''): string | undefined {
  const text = body.replace(/```[\s\S]*?```/g, '');
  const m = text.match(/^#[ \t]+(.+?)[ \t#]*$/m);
  return m?.[1].trim() || undefined;
}

/** 文件名形如 2026-12-09-xxx.md 时取其中的日期（按北京时间当天 00:00） */
function dateFromName(name: string): Date | undefined {
  const m = name.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return undefined;
  const d = new Date(`${m[1]}-${m[2]}-${m[3]}T00:00:00+08:00`);
  return Number.isNaN(d.valueOf()) ? undefined : d;
}

/** 文件第一次提交到 Git 的时间；拿不到（浅克隆 / 未提交）时返回 undefined */
function gitAddedDate(filePath?: string): Date | undefined {
  if (!filePath) return undefined;
  try {
    const out = execFileSync('git', ['log', '--follow', '--diff-filter=A', '--format=%cI', '--', filePath], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      .trim().split('\n').filter(Boolean).pop();
    const d = out ? new Date(out) : undefined;
    return d && !Number.isNaN(d.valueOf()) ? d : undefined;
  } catch {
    return undefined;
  }
}

const buildTime = new Date();
const titleFromName = (id: string) => basename(id).replace(/^\d{4}-\d{2}-\d{2}-?/, '').replace(/[-_]+/g, ' ').trim() || basename(id);

function normalize(e: CollectionEntry<'notes'> | CollectionEntry<'logs'>, section: SectionKey): Post {
  const d = e.data;
  if (d.categories && d.category === '未分类') d.category = d.categories;
  d.title ||= firstHeading(e.body) || titleFromName(e.id);
  d.pubDate ??= d.date ?? dateFromName(basename(e.filePath ?? e.id)) ?? gitAddedDate(e.filePath) ?? buildTime;
  return Object.assign(e, { section }) as Post;
}

const cache = new Map<SectionKey, Post[]>();

export async function getPosts(section?: SectionKey): Promise<Post[]> {
  const sections: SectionKey[] = section ? [section] : ['notes', 'logs'];
  const all: Post[] = [];
  for (const s of sections) {
    let list = cache.get(s);
    if (!list) {
      const entries = await getCollection(s, ({ data }) => (isProd ? !data.draft : true));
      list = entries.map((e) => normalize(e, s));
      if (isProd) cache.set(s, list);
    }
    all.push(...list);
  }
  return all.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}

export const postUrl = (p: Post) => withBase(`/${p.section}/${p.id}/`);

export const slugify = (s: string) =>
  s.trim().toLowerCase().replace(/[\s/\\?#%]+/g, '-').replace(/^-+|-+$/g, '');

export const tagUrl = (t: string) => withBase(`/tags/${slugify(t)}/`);
export const categoryUrl = (c: string) => withBase(`/categories/${slugify(c)}/`);

export function countBy(posts: Post[], pick: (p: Post) => string[]) {
  const m = new Map<string, number>();
  for (const p of posts) for (const k of pick(p)) m.set(k, (m.get(k) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh'));
}

/** 中文按字、英文按词统计字数，并估算阅读时间（300 字/分钟） */
export function readingStats(body = '') {
  const text = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*_`\-\[\]()!|]/g, ' ');
  const cjk = (text.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) || []).length;
  const words = (text.replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, ' ').match(/[A-Za-z0-9]+/g) || []).length;
  const count = cjk + words;
  return { words: count, minutes: Math.max(1, Math.round(count / 300)) };
}

/** 统一按 Asia/Shanghai 时区格式化，避免 Vercel(UTC) 与本地构建结果不一致 */
const dtf = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' });
export const fmtDate = (d: Date) => dtf.format(d);
export const dateParts = (d: Date) => {
  const [y, m, day] = fmtDate(d).split('-').map(Number);
  return { y, m, d: day };
};
