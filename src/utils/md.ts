// 把后台里填写的短 Markdown（关于页简介等）在构建时转成 HTML。原始 HTML 不放行。
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeStringify from 'rehype-stringify';

export async function mdToHtml(md: string): Promise<string> {
  if (!md.trim()) return '';
  const out = await unified().use(remarkParse).use(remarkGfm).use(remarkRehype).use(rehypeStringify).process(md);
  return String(out);
}
