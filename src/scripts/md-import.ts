// Markdown 导入工坊的解析逻辑（浏览器端运行，也可在 Node 里单测）。
// 规则与站点构建保持一致（见 src/content.config.ts、src/utils/posts.ts）：
//   标题：frontmatter.title → 正文第一个「# 标题」→ 文件名
//   日期：frontmatter.pubDate / date → 文件名里的 YYYY-MM-DD → 现在
//   分类：category → categories[0]（Hexo）→ 默认值
//   标签：tags 数组或逗号分隔字符串
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';

export type Section = 'notes' | 'logs';
export interface Parsed {
  fileName: string;
  section: Section;
  slug: string;
  title: string;
  titleFrom: 'frontmatter' | 'heading' | 'filename';
  description: string;
  pubDate: string; // ISO
  dateFrom: 'frontmatter' | 'filename' | 'now';
  category: string;
  tags: string[];
  draft: boolean;
  extra: Record<string, unknown>;
  body: string;
  dropLeadingH1: boolean;
  warnings: string[];
  fmError?: string;
}

const FM = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/;

export function firstHeading(body: string): string | undefined {
  const text = body.replace(/```[\s\S]*?```/g, '');
  const m = text.match(/^#[ \t]+(.+?)[ \t#]*$/m);
  return m?.[1].trim() || undefined;
}

export function slugFromName(name: string): string {
  return name
    .replace(/\.(md|markdown|mdown|txt)$/i, '')
    .trim()
    .replace(/[\s/\\?#%*:|"<>]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '') || `import-${Date.now()}`;
}

const toDate = (v: unknown): Date | undefined => {
  if (v instanceof Date) return Number.isNaN(v.valueOf()) ? undefined : v;
  if (typeof v === 'string' || typeof v === 'number') {
    const s = String(v).trim();
    if (!s) return undefined;
    const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T00:00:00+08:00` : s);
    return Number.isNaN(d.valueOf()) ? undefined : d;
  }
  return undefined;
};

export function parseMarkdown(fileName: string, text: string, section: Section = 'notes', defaultCategory = '未分类'): Parsed {
  const warnings: string[] = [];
  let fm: Record<string, unknown> = {};
  let body = text.replace(/^\uFEFF/, '');
  let fmError: string | undefined;
  const m = body.match(FM);
  if (m) {
    try {
      const v = parseYaml(m[1]);
      if (v && typeof v === 'object' && !Array.isArray(v)) fm = v as Record<string, unknown>;
    } catch (e) {
      fmError = `frontmatter 不是合法的 YAML，已忽略：${(e as Error).message.split('\n')[0]}`;
      warnings.push(fmError);
    }
    body = body.slice(m[0].length);
  }
  body = body.replace(/\r\n/g, '\n');

  const { title: fTitle, pubDate: fPub, date: fDate, description, category, categories, tags, draft, ...extra } = fm as Record<string, any>;
  delete extra.source;
  let title = typeof fTitle === 'string' || typeof fTitle === 'number' ? String(fTitle).trim() : '';
  let titleFrom: Parsed['titleFrom'] = 'frontmatter';
  const h1 = firstHeading(body);
  if (!title) {
    if (h1) { title = h1; titleFrom = 'heading'; }
    else { title = slugFromName(fileName).replace(/^\d{4}-\d{2}-\d{2}-?/, '').replace(/[-_]+/g, ' ').trim() || slugFromName(fileName); titleFrom = 'filename'; }
  }
  let d = toDate(fPub) ?? toDate(fDate);
  let dateFrom: Parsed['dateFrom'] = 'frontmatter';
  if (!d) {
    const nm = fileName.match(/(\d{4})-(\d{2})-(\d{2})/);
    d = nm ? toDate(`${nm[1]}-${nm[2]}-${nm[3]}`) : undefined;
    dateFrom = d ? 'filename' : 'now';
  }
  if (!d) d = new Date();
  const cat = typeof category === 'string' && category.trim() ? category.trim()
    : Array.isArray(category) && category.length ? String(category[0])
    : Array.isArray(categories) ? String(categories.flat(2)[0] ?? defaultCategory)
    : typeof categories === 'string' && categories.trim() ? categories.trim() : defaultCategory;
  const tagList = Array.isArray(tags) ? tags.map(String).map((t) => t.trim()).filter(Boolean)
    : typeof tags === 'string' ? tags.split(/[,，]/).map((t) => t.trim()).filter(Boolean) : [];
  if (extra.updatedDate) { const u = toDate(extra.updatedDate); if (u) extra.updatedDate = u.toISOString(); else delete extra.updatedDate; }
  for (const k of Object.keys(extra)) if (extra[k] === null || extra[k] === '') delete extra[k];

  // 诊断：本地图片、原始 HTML、MDX 语法
  const localImgs = [...body.matchAll(/!\[[^\]]*\]\((?!https?:|data:|\/)([^)\s]+)/g)].map((x) => x[1]);
  if (localImgs.length) warnings.push(`有 ${localImgs.length} 张图片引用的是本地相对路径（如 ${localImgs[0]}），发布后不会自动上传，网页上会显示不出来。可以先把图片传到后台「素材」再改成 /images/uploads/… 路径，或换成图床链接。`);
  if (/<(script|iframe|style)\b/i.test(body)) warnings.push('正文里有 <script> / <iframe> / <style> 这类 HTML，站点渲染时可能被原样输出或忽略，请确认是否需要。');
  if (/^\s*(import|export)\s.+from\s/m.test(body)) warnings.push('正文里有 import / export 语句（MDX 写法），保存为 .md 后会当作普通文本显示。');
  if (/\[\[[^\]]+\]\]/.test(body)) warnings.push('检测到 Obsidian 风格的 [[双链]]，网页上会显示为普通文字。');
  if (!body.trim()) warnings.push('正文是空的。');

  return {
    fileName, section, slug: slugFromName(fileName), title, titleFrom,
    description: typeof description === 'string' ? description : '',
    pubDate: d.toISOString(), dateFrom, category: cat, tags: tagList,
    draft: draft === true, extra, body,
    dropLeadingH1: titleFrom !== 'frontmatter' ? true : !!h1 && h1 === title,
    warnings, fmError,
  };
}

/** 去掉正文开头与标题相同的一级标题（站点页头已经显示标题） */
export function cleanBody(p: Parsed): string {
  let b = p.body.replace(/^\s*\n/, '');
  if (p.dropLeadingH1) {
    const m = b.match(/^#[ \t]+(.+?)[ \t#]*\n/);
    if (m && m[1].trim() === p.title.trim()) b = b.slice(m[0].length).replace(/^\s*\n/, '');
  }
  return b.endsWith('\n') ? b : `${b}\n`;
}

/** 生成最终写入仓库的 Markdown（frontmatter + 正文），与后台新建文章的字段一致 */
export function toMarkdown(p: Parsed): string {
  const fm: Record<string, unknown> = {
    title: p.title,
    ...(p.description ? { description: p.description } : {}),
    pubDate: p.pubDate,
    category: p.category || '未分类',
    tags: p.tags,
    draft: p.draft,
    ...p.extra,
    source: 'import',
  };
  return `---\n${stringifyYaml(fm, { lineWidth: 0 }).trimEnd()}\n---\n\n${cleanBody(p)}`;
}

export const repoPath = (p: Parsed) => `src/content/${p.section}/imported/${p.slug}.md`;
export const siteUrl = (p: Parsed) => `/${p.section}/imported/${p.slug}/`;

export function readingStats(body = '') {
  const text = body.replace(/```[\s\S]*?```/g, ' ').replace(/\$\$[\s\S]*?\$\$/g, ' ').replace(/<[^>]+>/g, ' ').replace(/[#>*_`\-\[\]()!|]/g, ' ');
  const cjk = (text.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) || []).length;
  const words = (text.replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, ' ').match(/[A-Za-z0-9]+/g) || []).length;
  const count = cjk + words;
  return { words: count, minutes: Math.max(1, Math.round(count / 300)) };
}

/** UTF-8 → base64（GitHub Contents API 需要） */
export function b64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
