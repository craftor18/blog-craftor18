// 把 Sveltia CMS 的构建产物从 node_modules 复制到 public/admin/cms/（自托管，避免依赖 unpkg CDN）
// 并把界面语言包、界面字体改为从本站加载（国内访问 unpkg / jsdelivr 不稳定时后台仍能正常显示中文与图标）
import { cpSync, existsSync, mkdirSync, rmSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { BASE_PREFIX } from './base-path.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const pkg = join(root, 'node_modules', '@sveltia', 'cms');
const dist = join(pkg, 'dist');
const out = join(root, 'public', 'admin', 'cms');
if (!existsSync(join(dist, 'sveltia-cms.js'))) {
  console.error('[copy-cms] 找不到 node_modules/@sveltia/cms/dist/sveltia-cms.js，请先运行 npm install');
  process.exit(1);
}
const version = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8')).version;
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(dist, out, { recursive: true, filter: (src) => !src.endsWith('.map') && !src.endsWith('.mjs') });
if (existsSync(join(pkg, 'locales'))) cpSync(join(pkg, 'locales'), join(out, 'locales'), { recursive: true });

const FONT = 'https://cdn.jsdelivr.net/fontsource/fonts/';
// 版本检查请求改为读取本地 package.json（版本号固定，由 npm 依赖升级控制）
writeFileSync(join(out, 'package.json'), JSON.stringify({ name: '@sveltia/cms', version }));
const rewrites = [
  ['`https://unpkg.com/${t}${e?`@${e}`:``}/package.json`', '`'+BASE_PREFIX+'/admin/cms/package.json`'],
  [`https://unpkg.com/@sveltia/cms@${version}/locales`, BASE_PREFIX + '/admin/cms/locales'],
  [`${FONT}material-symbols-outlined:vf@`, null, BASE_PREFIX + '/admin/vendor/fonts/material-symbols-outlined.woff2'],
  [`${FONT}noto-mono@`, null, BASE_PREFIX + '/admin/vendor/fonts/noto-mono-400.woff2'],
  [`${FONT}source-sans-3:vf@`, 'italic', BASE_PREFIX + '/admin/vendor/fonts/source-sans-3-italic.woff2'],
  [`${FONT}source-sans-3:vf@`, 'normal', BASE_PREFIX + '/admin/vendor/fonts/source-sans-3.woff2'],
];
const files = [join(out, 'sveltia-cms.js'), ...readdirSync(join(out, 'chunks')).filter((f) => f.endsWith('.js')).map((f) => join(out, 'chunks', f))];
let hits = 0;
for (const f of files) {
  let s = readFileSync(f, 'utf8');
  const before = s;
  for (const [from, variant, to] of rewrites) {
    if (to === undefined) { s = s.split(from).join(variant); continue; }
    // 字体 URL 形如 <prefix><version>/latin-wght-normal.woff2
    const esc = from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(esc + '[^/]+/latin-[a-z0-9-]*' + (variant ? `-${variant}` : '[a-z0-9-]*') + '\\.woff2', 'g');
    s = s.replace(re, to);
  }
  if (s !== before) { writeFileSync(f, s); hits++; }
}
console.log(`[copy-cms] Sveltia CMS ${version} -> ${out}（已本地化语言包/字体：${hits} 个文件）`);
if (!hits) console.warn('[copy-cms] 未找到需要改写的 CDN 地址（Sveltia 版本可能已变化），后台仍可用，但语言包/字体会从 CDN 加载');
