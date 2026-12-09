// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { BASE, BASE_PREFIX } from './scripts/base-path.mjs';

// 为 GFM 任务列表的复选框补充无障碍标签
function rehypeTaskListA11y() {
  /** @param {any} node */
  const walk = (node) => {
    if (node.type === 'element' && node.tagName === 'input' && node.properties?.type === 'checkbox') {
      node.properties['aria-label'] = node.properties.checked ? '已完成' : '未完成';
    }
    // 可横向滚动的公式块需要可聚焦，方便键盘用户滚动
    const cls = node.properties?.className;
    if (node.type === 'element' && Array.isArray(cls) && cls.includes('katex-display')) {
      node.properties.tabIndex = 0;
    }
    node.children?.forEach(walk);
  };
  return (/** @type {any} */ tree) => walk(tree);
}

// 为 Markdown/MDX 正文里「从根目录写起」的站内链接与图片（如 [x](/notes/foo/)、![](/images/uploads/a.png)）
// 自动补上 base 前缀。根目录部署（BASE_PATH 未设置）时不做任何处理。
function rehypeBaseLinks() {
  /** @type {Record<string, string>} */
  const ATTRS = { a: 'href', img: 'src', source: 'src', video: 'src', audio: 'src' };
  /** @param {any} node */
  const walk = (node) => {
    const attr = node.type === 'element' ? ATTRS[node.tagName] : undefined;
    if (attr) {
      const v = node.properties?.[attr];
      if (typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') && v !== BASE_PREFIX && !v.startsWith(BASE_PREFIX + '/')) {
        node.properties[attr] = BASE_PREFIX + v;
      }
    }
    node.children?.forEach(walk);
  };
  return (/** @type {any} */ tree) => { if (BASE_PREFIX) walk(tree); };
}

// 上传的 Markdown 没写 frontmatter 的 title 时，标题取自正文第一个「# 标题」（见 src/utils/posts.ts）；
// 页面头部已经显示这个标题，所以把正文开头的这一行一级标题去掉，避免重复。
function remarkDropLeadingTitle() {
  return (/** @type {any} */ tree, /** @type {any} */ file) => {
    const fm = file?.data?.astro?.frontmatter;
    if (fm && fm.title) return;
    const i = tree.children?.findIndex((/** @type {any} */ n) => n.type !== 'yaml' && n.type !== 'toml');
    const first = i >= 0 ? tree.children[i] : undefined;
    if (first?.type === 'heading' && first.depth === 1) tree.children.splice(i, 1);
  };
}

// 站点地址（正式域名）。可用环境变量 SITE_URL 覆盖：
//   Vercel / craftor18.top：不设置 BASE_PATH，默认 https://craftor18.top
//   GitHub Pages 项目站：SITE_URL=https://craftor18.github.io  BASE_PATH=/blog-craftor18/
const SITE = process.env.SITE_URL || 'https://craftor18.top';

export default defineConfig({
  site: SITE,
  base: BASE,
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  compressHTML: true,
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  integrations: [
    mdx(),
    sitemap({ filter: (page) => !page.includes('/admin') && !page.includes('/random/') }),
  ],
  markdown: {
    // 使用 unified 处理器以便启用 remark-math / rehype-katex（数学公式）
    processor: unified({
      remarkPlugins: [remarkMath, remarkDropLeadingTitle],
      rehypePlugins: [[rehypeKatex, { strict: false, throwOnError: false }], rehypeTaskListA11y, rehypeBaseLinks],
      remarkRehype: { footnoteLabel: '脚注与参考', footnoteBackLabel: '返回正文' },
    }),
    shikiConfig: {
      themes: { light: 'github-light-high-contrast', dark: 'one-dark-pro' },
      defaultColor: false,
      wrap: false,
    },
  },
  image: {
    responsiveStyles: true,
  },
  devToolbar: { enabled: false },
});
