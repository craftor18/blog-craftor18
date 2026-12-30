#!/usr/bin/env node
/**
 * 子路径 / 根路径部署验证（无需额外依赖，使用 playwright-core）。
 *
 * 用法（先分别构建，再验证；BASE 必须与构建时的 BASE_PATH 一致）：
 *   BASE_PATH=/blog-craftor18/ SITE_URL=https://craftor18.github.io npm run build:fast
 *   DIST=dist BASE=/blog-craftor18/ OUT=screenshots/pages node scripts/verify-base.mjs
 *   （根路径：不设 BASE_PATH 构建，DIST=dist BASE=/ 验证）
 *
 * 做的事：
 *  1. 把 dist 复制到临时目录的 <base>/ 子目录下，起一个模拟 GitHub Pages 的静态服务器（含 404.html、目录补斜杠）。
 *  2. 静态爬取 dist 里所有 HTML：每个 href/src/srcset/action 都必须落在 base 内且文件真实存在。
 *  3. 用 Chrome 在 1280 / 375 宽度逐页检查：状态码、控制台报错、失败/越界请求、横向溢出、站内链接前缀。
 *  4. 点击导航与文章链接、搜索（结果链接带前缀并可打开）、深浅色切换（含刷新后保持）、/admin/ 能加载。
 */
import { chromium } from 'playwright-core';
import http from 'node:http';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, resolve } from 'node:path';

const DIST = resolve(process.env.DIST || 'dist');
const BASE_RAW = process.env.BASE || '/';
const BASE = '/' + BASE_RAW.replace(/^\/+|\/+$/g, '') + (BASE_RAW.replace(/^\/+|\/+$/g, '') ? '/' : '');
const PREFIX = BASE === '/' ? '' : BASE.slice(0, -1);
const OUT = resolve(process.env.OUT || 'screenshots/pages');
mkdirSync(OUT, { recursive: true });

// ---------- 静态服务器 ----------
const root = mkdtempSync(join(tmpdir(), 'pages-sim-'));
const siteDir = join(root, ...BASE.split('/').filter(Boolean));
mkdirSync(siteDir, { recursive: true });
cpSync(DIST, siteDir, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.xml': 'application/xml', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.yml': 'text/yaml', '.pf_meta': 'application/octet-stream', '.pf_index': 'application/octet-stream', '.pf_fragment': 'application/octet-stream', '.pagefind': 'application/octet-stream', '.wasm': 'application/wasm' };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const path = decodeURIComponent(u.pathname);
  const underBase = path === PREFIX || path.startsWith(BASE);
  let file = join(root, path);
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  if (existsSync(file) && statSync(file).isDirectory()) {
    if (!path.endsWith('/')) { res.writeHead(301, { Location: path + '/' + u.search }).end(); return; }
    file = join(file, 'index.html');
  }
  if (underBase && existsSync(file) && statSync(file).isFile()) {
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' }).end(readFileSync(file));
    return;
  }
  // 模拟 GitHub Pages：base 内未命中 → 站点自己的 404.html；base 外 → 通用 404
  const nf = join(siteDir, '404.html');
  if (underBase && existsSync(nf)) res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }).end(readFileSync(nf));
  else res.writeHead(404, { 'Content-Type': 'text/plain' }).end('GitHub Pages 404 (outside project path)');
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const ORIGIN = `http://127.0.0.1:${server.address().port}`;

const problems = [];
let checks = 0;
const fail = (where, msg) => { problems.push(`${where}: ${msg}`); };
const ok = () => { checks++; };

// ---------- 1. 静态爬取 ----------
function walk(dir, out = []) {
  for (const n of readdirSync(dir)) { const p = join(dir, n); statSync(p).isDirectory() ? walk(p, out) : out.push(p); }
  return out;
}
const htmlFiles = walk(siteDir).filter((f) => f.endsWith('.html'));
const refRe = /\b(?:href|src|action|poster|data-src)=("([^"]*)"|'([^']*)'|([^\s>"']+))/g;
const srcsetRe = /\bsrcset="([^"]*)"/g;
let staticRefs = 0;
function resolves(urlPath) {
  const p = decodeURIComponent(urlPath);
  let f = join(root, p);
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  return existsSync(f) && statSync(f).isFile();
}
for (const f of htmlFiles) {
  // 去掉内联 <script>/<style> 里的代码，避免把 JS 里的 "t.href)" 之类误当作引用
  const html = readFileSync(f, 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  const rel = '/' + f.slice(root.length + 1).replace(/\\/g, '/');
  const pageUrl = new URL(rel.replace(/index\.html$/, ''), ORIGIN);
  const values = [];
  for (const m of html.matchAll(refRe)) values.push(m[2] ?? m[3] ?? m[4]);
  for (const m of html.matchAll(srcsetRe)) for (const part of m[1].split(',')) values.push(part.trim().split(/\s+/)[0]);
  for (let v of values) {
    if (!v || v.startsWith('#') || /^(mailto:|tel:|data:|javascript:)/i.test(v)) continue;
    if (/^https?:\/\//i.test(v) && !v.startsWith(ORIGIN)) continue; // 外链
    v = v.replace(/&amp;/g, '&');
    const u = new URL(v, pageUrl);
    staticRefs++;
    if (u.origin !== ORIGIN) continue;
    if (!(u.pathname === PREFIX || u.pathname.startsWith(BASE))) { fail(`静态 ${rel}`, `引用跳出 base：${v}`); continue; }
    if (!resolves(u.pathname)) { fail(`静态 ${rel}`, `引用的文件不存在：${v}`); continue; }
    ok();
  }
}

console.log(`静态爬取：${htmlFiles.length} 个 HTML，${staticRefs} 处引用，问题 ${problems.length} 个`);
if (problems.length) console.log(problems.slice(0, 5).join('\n'));

// ---------- 2. 浏览器检查 ----------
function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const home = process.env.PLAYWRIGHT_BROWSERS_PATH || '/root/.cache/ms-playwright';
  if (existsSync(home)) {
    for (const d of readdirSync(home).filter((x) => x.startsWith('chromium-')).sort().reverse())
      for (const p of ['chrome-linux64/chrome', 'chrome-linux/chrome']) if (existsSync(join(home, d, p))) return join(home, d, p);
  }
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']) if (existsSync(p)) return p;
  throw new Error('找不到 Chrome，请设置 CHROME_PATH');
}
const browser = await chromium.launch({ executablePath: findChrome(), args: ['--no-sandbox'] });

const PAGES = [
  ['home', '/'], ['notes', '/notes/'], ['logs', '/logs/'],
  ['post-note', '/notes/fastq-and-phred/'], ['post-mdx', '/notes/rnaseq-deseq2-pipeline/'], ['post-log', '/logs/2026-12-08-deseq2/'],
  ['categories', '/categories/'], ['category-one', '/categories/' + encodeURIComponent('转录组') + '/'],
  ['tags', '/tags/'], ['tag-one', '/tags/rna-seq/'],
  ['archive', '/archive/'], ['search', '/search/'], ['about', '/about/'],
  ['404', '/this-page-does-not-exist/', 404], ['admin', '/admin/'], ['admin-health', '/admin/health/'],
];
const VIEWPORTS = [[1280, 800], [375, 812]];
const EXTERNAL_OK = (u) => !u.startsWith(ORIGIN) && !u.startsWith('data:') && !u.startsWith('blob:');
const inBase = (path) => path === PREFIX || path.startsWith(BASE);
const shot = (name) => join(OUT, name);
let pageChecks = 0;

for (const [w, h] of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, locale: 'zh-CN' });
  // 阻断外部网络（giscus/CDN/GitHub API 等）以保证结果可重复；只验证本站请求
  await ctx.route((u) => !u.href.startsWith(ORIGIN), (r) => r.abort('blockedbyclient'));
  for (const [name, path, expect = 200] of PAGES) {
    const where = `${w}px ${name}`;
    const page = await ctx.newPage();
    const errors = []; const badReq = []; const outside = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('response', (r) => {
      const u = r.url();
      if (u.startsWith(ORIGIN)) {
        const p = new URL(u).pathname;
        if (!inBase(p)) outside.push(p);
        if (r.status() >= 400 && !(r.request().isNavigationRequest() && expect === r.status() && r.request().frame() === page.mainFrame())) badReq.push(`${r.status()} ${p}`);
      }
    });
    const resp = await page.goto(ORIGIN + PREFIX + path, { waitUntil: 'networkidle' });
    if (resp.status() !== expect) fail(where, `状态码 ${resp.status()}，期望 ${expect}`); else ok();
    if (name === 'admin') await page.waitForTimeout(2500);
    // 控制台：后台页会尝试访问 GitHub API（已被阻断），忽略因阻断导致的 net::ERR_BLOCKED_BY_CLIENT / Failed to fetch
    // 404 页自身的「资源 404」控制台提示是浏览器对该文档的正常提示，不算报错
    const realErrors = errors.filter((e) => !/ERR_BLOCKED_BY_CLIENT|Failed to fetch|NetworkError|Failed to load resource: net::ERR_FAILED/.test(e) && !(expect === 404 && /Failed to load resource: the server responded with a status of 404/.test(e)));
    if (realErrors.length) fail(where, '控制台报错：' + realErrors.slice(0, 3).join(' | ')); else ok();
    if (badReq.length) fail(where, '资源 4xx/5xx：' + badReq.slice(0, 5).join(', ')); else ok();
    if (outside.length) fail(where, '请求跳出 base：' + [...new Set(outside)].slice(0, 5).join(', ')); else ok();
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (name !== 'admin' && ov > 1) fail(where, `横向溢出 ${ov}px`); else ok();
    // 站内链接都在 base 之内
    const links = await page.$$eval('a[href]', (as) => as.map((a) => a.href));
    for (const l of links) {
      const u = new URL(l);
      if (u.origin === ORIGIN && !inBase(u.pathname)) fail(where, `链接跳出 base：${l}`); else ok();
    }
    if (name === 'admin') {
      const text = (await page.evaluate(() => document.body.innerText)).trim();
      if (text.length < 10) fail(where, '后台页面没有渲染出内容'); else ok();
    }
    if (['home', 'post-note', 'about', 'archive', 'notes'].includes(name) && w === 1280 || name === 'home' && w === 375) {
      // 图片都加载成功
      const broken = await page.$$eval('img', (is) => is.filter((i) => i.complete && i.naturalWidth === 0 && i.currentSrc).map((i) => i.currentSrc));
      if (broken.length) fail(where, '图片未加载：' + broken.join(', ')); else ok();
    }
    if (name === 'home') await page.screenshot({ path: shot(`home-${w}.png`), fullPage: false });
    if (name === 'post-note') await page.screenshot({ path: shot(`post-${w}.png`), fullPage: false });
    if (name === 'admin') await page.screenshot({ path: shot(`admin-${w}.png`), fullPage: false });
    if (name === '404') await page.screenshot({ path: shot(`404-${w}.png`), fullPage: false });
    pageChecks++;
    await page.close();
  }

  // ---- 交互：导航点击不跳出 base ----
  {
    const where = `${w}px 导航点击`;
    const page = await ctx.newPage();
    await page.goto(ORIGIN + PREFIX + '/', { waitUntil: 'networkidle' });
    for (const label of ['学习笔记', '工作日志', '分类', '标签', '归档', '关于']) {
      if (w < 900) { await page.click('.menu-toggle'); }
      const link = page.locator('#site-nav a', { hasText: label }).first();
      // 分类 / 标签等可能收在「更多」下拉里：看不见时先展开
      if (!(await link.isVisible()) && (await page.locator('.more-btn').isVisible())) await page.click('.more-btn');
      await link.click();
      await page.waitForLoadState('networkidle');
      const p = new URL(page.url()).pathname;
      if (!inBase(p)) fail(where, `点击「${label}」跳到 ${p}`); else ok();
      if (await page.title() === '' || (await page.locator('h1').count()) === 0) fail(where, `「${label}」页面没有标题`); else ok();
    }
    // 品牌 logo 回首页
    await page.click('.brand'); await page.waitForLoadState('networkidle');
    if (new URL(page.url()).pathname !== PREFIX + '/') fail(where, 'logo 没回到首页'); else ok();
    // 进入文章 → 上一篇/下一篇 → 面包屑 → 标签
    await page.goto(ORIGIN + PREFIX + '/notes/', { waitUntil: 'networkidle' });
    await page.locator('.post-card .title a').first().click(); await page.waitForLoadState('networkidle');
    if (!inBase(new URL(page.url()).pathname) || !/\/(notes|logs)\/[^/]+\/$/.test(new URL(page.url()).pathname)) fail(where, '点开文章后地址异常：' + page.url()); else ok();
    const pn = page.locator('a.pn').first();
    if (await pn.count()) { await pn.click(); await page.waitForLoadState('networkidle'); if (!inBase(new URL(page.url()).pathname)) fail(where, '上一篇/下一篇跳出 base'); else ok(); }
    const tag = page.locator('a.chip[href*="/tags/"]').first();
    if (await tag.count()) { await tag.click(); await page.waitForLoadState('networkidle'); if (!new URL(page.url()).pathname.startsWith(BASE + 'tags/')) fail(where, '标签链接异常：' + page.url()); else ok(); }
    await page.goto(ORIGIN + PREFIX + '/notes/fastq-and-phred/', { waitUntil: 'networkidle' });
    await page.locator('.crumbs a').nth(1).click(); await page.waitForLoadState('networkidle');
    if (!inBase(new URL(page.url()).pathname)) fail(where, '面包屑跳出 base'); else ok();
    // 快捷键 / 跳转搜索
    await page.goto(ORIGIN + PREFIX + '/about/', { waitUntil: 'networkidle' });
    await Promise.all([page.waitForURL(/\/search\/$/, { timeout: 4000 }).catch(() => {}), page.keyboard.press('/')]);
    if (new URL(page.url()).pathname !== PREFIX + '/search/') fail(where, '快捷键 / 没有跳到站内搜索：' + page.url()); else ok();
    // 导航高亮
    await page.goto(ORIGIN + PREFIX + '/notes/', { waitUntil: 'networkidle' });
    const cur = await page.$$eval('#site-nav a[aria-current="page"]', (as) => as.map((a) => a.textContent.trim()));
    if (cur.join() !== '学习笔记') fail(where, '导航高亮异常：' + cur.join()); else ok();
    await page.goto(ORIGIN + PREFIX + '/', { waitUntil: 'networkidle' });
    const cur2 = await page.$$eval('#site-nav a[aria-current="page"]', (as) => as.map((a) => a.textContent.trim()));
    if (cur2.join() !== '首页') fail(where, '首页导航高亮异常：' + cur2.join()); else ok();
    await page.close();
  }

  // ---- 搜索 ----
  {
    const where = `${w}px 搜索`;
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/ERR_BLOCKED_BY_CLIENT/.test(m.text())) errors.push(m.text()); });
    await page.goto(ORIGIN + PREFIX + '/search/', { waitUntil: 'networkidle' });
    for (const q of ['DESeq2', '比对']) {
      await page.fill('#q', q);
      await page.waitForSelector('.results li', { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(400);
      const items = await page.$$eval('.results li h2 a', (as) => as.map((a) => a.getAttribute('href')));
      if (!items.length) fail(where, `搜索「${q}」没有结果`); else ok();
      for (const href of items) { if (!(href.startsWith(BASE) || (BASE === '/' && href.startsWith('/')))) fail(where, `搜索结果链接未带 base：${href}`); else ok(); }
      if (q === 'DESeq2') {
        await page.screenshot({ path: shot(`search-${w}.png`), fullPage: false });
        const href0 = items[0];
        const r = await page.request.get(ORIGIN + href0);
        if (r.status() !== 200) fail(where, `搜索结果链接打不开：${href0} → ${r.status()}`); else ok();
        await page.locator('.results li h2 a').first().click(); await page.waitForLoadState('networkidle');
        if (!inBase(new URL(page.url()).pathname) || (await page.locator('h1').count()) === 0) fail(where, '点击搜索结果后页面异常：' + page.url()); else ok();
        await page.goBack({ waitUntil: 'networkidle' });
      }
    }
    // 通过表单提交 + ?q= 直达
    await page.goto(ORIGIN + PREFIX + '/search/?q=' + encodeURIComponent('samtools'), { waitUntil: 'networkidle' });
    await page.waitForSelector('.results li', { timeout: 8000 }).catch(() => {});
    if (!(await page.$$('.results li')).length) fail(where, '?q=samtools 直达没有结果'); else ok();
    // 栏目筛选
    await page.fill('#q', 'DESeq2');
    await page.click('.filters [data-sec="📓 工作日志"]'); await page.waitForTimeout(800);
    const only = await page.$$eval('.results li h2 a', (as) => as.map((a) => a.getAttribute('href')));
    if (!only.length || only.some((h) => !h.includes('/logs/'))) fail(where, '栏目筛选异常：' + only.join()); else ok();
    if (errors.length) fail(where, '控制台：' + errors.slice(0, 3).join(' | ')); else ok();
    await page.close();
  }

  // ---- 深浅色 ----
  {
    const where = `${w}px 深浅色`;
    const page = await ctx.newPage();
    await page.goto(ORIGIN + PREFIX + '/', { waitUntil: 'networkidle' });
    const t0 = await page.evaluate(() => document.documentElement.dataset.theme);
    await page.click('.theme-toggle'); await page.waitForTimeout(500);
    const t1 = await page.evaluate(() => document.documentElement.dataset.theme);
    if (t0 === t1) fail(where, '切换后主题没变'); else ok();
    const bg1 = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.reload({ waitUntil: 'networkidle' });
    const t2 = await page.evaluate(() => document.documentElement.dataset.theme);
    if (t2 !== t1) fail(where, '刷新后主题没保持'); else ok();
    await page.goto(ORIGIN + PREFIX + '/notes/', { waitUntil: 'networkidle' });
    const t3 = await page.evaluate(() => document.documentElement.dataset.theme);
    if (t3 !== t1) fail(where, '换页后主题没保持'); else ok();
    if (t1 === 'dark' && w === 1280) { await page.goto(ORIGIN + PREFIX + '/', { waitUntil: 'networkidle' }); await page.screenshot({ path: shot('home-dark-1280.png') }); }
    await page.click('.theme-toggle'); await page.waitForTimeout(300);
    const t4 = await page.evaluate(() => document.documentElement.dataset.theme);
    if (t4 !== t0) fail(where, '再次切换没回到原主题'); else ok();
    void bg1;
    await page.close();
  }
  await ctx.close();
}

// PWA manifest / robots / sitemap / rss / favicon 可访问且路径正确
{
  const where = '站点文件';
  const ctx = await browser.newContext();
  for (const f of ['favicon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest', 'rss.xml', 'sitemap-index.xml', 'sitemap-0.xml', 'robots.txt', 'admin/config.yml', 'admin/cms/sveltia-cms.js', 'pagefind/pagefind.js']) {
    const r = await ctx.request.get(ORIGIN + PREFIX + '/' + f);
    if (r.status() !== 200) fail(where, `${f} → ${r.status()}`); else ok();
  }
  const mf = JSON.parse(readFileSync(join(siteDir, 'manifest.webmanifest'), 'utf8'));
  const mfUrl = new URL(PREFIX + '/manifest.webmanifest', ORIGIN);
  for (const u of [mf.start_url, ...mf.icons.map((i) => i.src)]) {
    const abs = new URL(u, mfUrl);
    if (!inBase(abs.pathname) || !resolves(abs.pathname)) fail(where, `manifest 引用异常：${u} → ${abs.pathname}`); else ok();
  }
  await ctx.close();
}
await browser.close();
server.close();
rmSync(root, { recursive: true, force: true });

const summary = { dist: DIST, base: BASE, htmlPagesCrawled: htmlFiles.length, staticRefsChecked: staticRefs, browserPageLoads: pageChecks, checks, problems };
writeFileSync(join(OUT, 'report.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ ...summary, problems: undefined, problemCount: problems.length }, null, 2));
if (problems.length) { console.log('PROBLEMS:\n' + problems.join('\n')); process.exit(1); }
console.log('ALL OK');
