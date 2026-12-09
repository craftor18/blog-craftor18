import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// 上传的 Markdown 可能没有 frontmatter（或来自 Hexo/Hugo/Obsidian 等）：
// title / pubDate 都允许缺省，缺省值在 src/utils/posts.ts 里按「首个 # 标题 / 文件名日期 / 提交时间」补齐。
const tagList = z.preprocess(
  (v) => (typeof v === 'string' ? v.split(/[,，]/).map((t) => t.trim()).filter(Boolean) : v ?? []),
  z.array(z.coerce.string()),
);
const optDate = z.preprocess((v) => (v === '' || v === null ? undefined : v), z.coerce.date().optional());

const postSchema = z.object({
  title: z.preprocess((v) => (v === null || v === '' ? undefined : v), z.coerce.string().optional()),
  description: z.preprocess((v) => v ?? '', z.string()),
  pubDate: optDate,
  /** Hexo / Hugo 常用的 date 字段，作为 pubDate 的别名 */
  date: optDate,
  updatedDate: optDate,
  category: z.preprocess((v) => (v === null || v === '' ? undefined : Array.isArray(v) ? v[0] : v), z.coerce.string().default('未分类')),
  /** Hexo 常用的 categories 字段（取第一个），作为 category 的别名 */
  categories: z.preprocess((v) => (Array.isArray(v) ? v.flat(2)[0] : v) ?? undefined, z.coerce.string().optional()),
  tags: tagList,
  draft: z.preprocess((v) => v ?? false, z.boolean()),
  pinned: z.preprocess((v) => v ?? false, z.boolean()),
  /** 示例文章标记，正式内容请删除或设为 false */
  sample: z.preprocess((v) => v ?? false, z.boolean()),
  /** 工作日志可选字段 */
  // 后台保存时，没填的「心情 / 工时」会被写成 `mood: ''` / `hours: null`，这里按「未填」处理，避免保存一次就让构建失败
  mood: z.preprocess((v) => (v === null || v === '' ? undefined : v), z.string().optional()),
  hours: z.preprocess((v) => (v === null || v === '' ? undefined : v), z.number().optional()),
  /** 内容来源：手写 / CMS / Notion 同步 */
  source: z.string().default('local'),
});

const notes = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/notes' }),
  schema: postSchema,
});

const logs = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/logs' }),
  schema: postSchema,
});

export const collections = { notes, logs };
