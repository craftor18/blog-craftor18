// 站点子路径（base）规范化：供 astro.config.mjs 与 scripts/copy-cms.mjs 共用。
// BASE_PATH 未设置 → '/'（Vercel / craftor18.top 根目录部署）
// BASE_PATH=/blog-craftor18/ → GitHub Pages 项目站（https://craftor18.github.io/blog-craftor18/）
/** @param {string | undefined} raw */
export function normalizeBase(raw) {
  const s = (raw ?? '').trim().replace(/^\/+|\/+$/g, '');
  return s ? `/${s}/` : '/';
}
export const BASE = normalizeBase(process.env.BASE_PATH);
/** 无末尾斜杠的前缀：'' 或 '/blog-craftor18' */
export const BASE_PREFIX = BASE === '/' ? '' : BASE.slice(0, -1);
