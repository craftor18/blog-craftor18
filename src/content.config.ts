import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const postSchema = z.object({
  title: z.string(),
  description: z.string().default(''),
  pubDate: z.coerce.date(),
  updatedDate: z.coerce.date().optional(),
  category: z.string().default('未分类'),
  tags: z.array(z.string()).default([]),
  draft: z.boolean().default(false),
  pinned: z.boolean().default(false),
  /** 示例文章标记，正式内容请删除或设为 false */
  sample: z.boolean().default(false),
  /** 工作日志可选字段 */
  mood: z.string().optional(),
  hours: z.number().optional(),
  /** 内容来源：手写 / CMS / Notion 同步 */
  source: z.enum(['local', 'cms', 'notion']).default('local'),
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
