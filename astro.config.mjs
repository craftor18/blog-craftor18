// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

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

// 正式域名。部署前可用环境变量 SITE_URL 覆盖（例如 Vercel 预览域名）。
const SITE = process.env.SITE_URL || 'https://craftor18.top';

export default defineConfig({
  site: SITE,
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  compressHTML: true,
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  integrations: [
    mdx(),
    sitemap({ filter: (page) => !page.includes('/admin') }),
  ],
  markdown: {
    // 使用 unified 处理器以便启用 remark-math / rehype-katex（数学公式）
    processor: unified({
      remarkPlugins: [remarkMath],
      rehypePlugins: [[rehypeKatex, { strict: false, throwOnError: false }], rehypeTaskListA11y],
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
