// 统一处理站点子路径（Astro `base`）。
// 根目录部署（Vercel / craftor18.top）时前缀为空；GitHub Pages 项目站时为 '/blog-craftor18'。
const PREFIX = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');

/** 前缀：'' 或 '/blog-craftor18'（无末尾斜杠） */
export const BASE_PREFIX = PREFIX;

const EXTERNAL = /^([a-z][a-z0-9+.-]*:|\/\/|#)/i;

/** 给站内根路径加上 base 前缀；外链与锚点原样返回；参数须是不带前缀的站内路径，不要重复调用。 */
export function withBase(path: string): string {
  if (EXTERNAL.test(path)) return path;
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${PREFIX}${p}`;
}

/** 去掉 base 前缀，得到站内路径（用于导航高亮等判断） */
export function stripBase(pathname: string): string {
  if (PREFIX && (pathname === PREFIX || pathname.startsWith(`${PREFIX}/`))) return pathname.slice(PREFIX.length) || '/';
  return pathname;
}
