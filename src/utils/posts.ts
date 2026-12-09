import { getCollection, type CollectionEntry } from 'astro:content';
import type { SectionKey } from '../site.config';
import { withBase } from './base';

export type Post = (CollectionEntry<'notes'> | CollectionEntry<'logs'>) & { section: SectionKey };

const isProd = import.meta.env.PROD;

export async function getPosts(section?: SectionKey): Promise<Post[]> {
  const sections: SectionKey[] = section ? [section] : ['notes', 'logs'];
  const all: Post[] = [];
  for (const s of sections) {
    const entries = await getCollection(s, ({ data }) => (isProd ? !data.draft : true));
    for (const e of entries) all.push(Object.assign(e, { section: s }) as Post);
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
