#!/usr/bin/env node
/**
 * 本地端到端检查：多视口截图 + 控制台错误 + 横向溢出 + 关键交互
 * 用法：先 npm run build && npm run preview，然后
 *   BASE=http://localhost:4321 CHROME_PATH=/path/to/chrome node scripts/verify.mjs
 * 输出：screenshots/*.png 与 screenshots/report.json
 */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
const axeSource = (await import('node:fs')).readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

const BASE = process.env.BASE || 'http://localhost:4321';
const OUT = process.env.OUT || 'screenshots';
mkdirSync(OUT, { recursive: true });

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const home = process.env.PLAYWRIGHT_BROWSERS_PATH || '/root/.cache/ms-playwright';
  if (existsSync(home)) {
    for (const d of readdirSync(home).filter((x) => x.startsWith('chromium-')).sort().reverse()) {
      for (const p of ['chrome-linux64/chrome', 'chrome-linux/chrome']) if (existsSync(join(home, d, p))) return join(home, d, p);
    }
  }
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']) if (existsSync(p)) return p;
  throw new Error('找不到 Chrome/Chromium，请设置 CHROME_PATH');
}

const PAGES = [
  ['home', '/'],
  ['notes', '/notes/'],
  ['logs', '/logs/'],
  ['post-fastq', '/notes/fastq-and-phred/'],
  ['post-mdx', '/notes/rnaseq-deseq2-pipeline/'],
  ['post-log', '/logs/2026-12-08-deseq2/'],
  ['categories', '/categories/'],
  ['category-one', '/categories/' + encodeURIComponent('转录组') + '/'],
  ['tags', '/tags/'],
  ['tag-one', '/tags/rna-seq/'],
  ['archive', '/archive/'],
  ['search', '/search/?q=' + encodeURIComponent('比对')],
  ['about', '/about/'],
  ['404', '/this-page-does-not-exist/'],
];
const VIEWPORTS = [
  ['375', { width: 375, height: 812 }, true],
  ['768', { width: 768, height: 1024 }, true],
  ['1280', { width: 1280, height: 800 }, false],
  ['1920', { width: 1920, height: 1080 }, false],
];
const DARK = ['home', 'post-fastq', 'search', 'archive'];

const browser = await chromium.launch({ executablePath: findChrome(), args: ['--no-sandbox', '--font-render-hinting=none'] });
const report = { base: BASE, startedAt: new Date().toISOString(), results: [], interactions: {} };

async function check(name, path, [vw, size, mobile], theme = 'light') {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, locale: 'zh-CN', colorScheme: theme });
  await ctx.addInitScript((t) => { try { localStorage.setItem('theme', t); localStorage.setItem('mascot', 'on'); } catch {} }, theme);
  const page = await ctx.newPage();
  const errors = [];
  const failed = [];
  page.on('console', (m) => { if (m.type() === 'error' && !(name === '404' && /status of 404/.test(m.text()))) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('response', (r) => { if (r.status() >= 400 && !(name === '404' && r.url().includes('this-page-does-not-exist'))) failed.push(`${r.status()} ${r.url()}`); });
  page.on('requestfailed', (r) => failed.push(`FAILED ${r.failure()?.errorText} ${r.url()}`));
  const t0 = Date.now();
  const resp = await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 45000 }).catch((e) => { errors.push('goto: ' + e.message); return null; });
  const loadMs = Date.now() - t0;
  await page.waitForTimeout(name === 'search' ? 1500 : 600);
  const overflow = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const sw = document.documentElement.scrollWidth;
    const offenders = [];
    if (sw > vw + 1) {
      for (const el of document.querySelectorAll('body *')) {
        const r = el.getBoundingClientRect();
        if (r.right > vw + 1 && getComputedStyle(el).position !== 'fixed') {
          offenders.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} right=${Math.round(r.right)}`);
          if (offenders.length > 6) break;
        }
      }
    }
    return { clientWidth: vw, scrollWidth: sw, overflow: sw > vw + 1, offenders };
  });
  // 等待一次性入场动画结束（无限循环的装饰动画除外），避免对比度检查误判
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
  let a11y = null;
  if (vw === '1280' || vw === '375') {
    await page.addScriptTag({ content: axeSource });
    a11y = await page.evaluate(async () => {
      const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } });
      return r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, sample: v.nodes.slice(0, 2).map((n) => n.target.join(' ') + ' :: ' + (n.failureSummary || '').slice(0, 160)) }));
    });
  }
  const file = `${name}-${vw}${theme === 'dark' ? '-dark' : ''}.png`;
  await page.screenshot({ path: join(OUT, file), fullPage: true });
  report.results.push({ name, path, viewport: vw, theme, status: resp?.status() ?? null, loadMs, errors, failed, a11y, ...overflow, screenshot: file });
  await ctx.close();
}

for (const v of VIEWPORTS) for (const [n, p] of PAGES) await check(n, p, v);
for (const v of [VIEWPORTS[0], VIEWPORTS[2]]) for (const [n, p] of PAGES.filter(([n]) => DARK.includes(n))) await check(n, p, v, 'dark');

// ---------- 交互检查 ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  const before = await page.evaluate(() => document.documentElement.dataset.theme);
  await page.click('.theme-toggle');
  await page.waitForTimeout(400);
  const after = await page.evaluate(() => document.documentElement.dataset.theme);
  await page.reload({ waitUntil: 'networkidle' });
  const persisted = await page.evaluate(() => document.documentElement.dataset.theme);
  report.interactions.themeToggle = { before, after, persistedAfterReload: persisted, ok: before !== after && after === persisted };

  await page.goto(BASE + '/notes/fastq-and-phred/', { waitUntil: 'networkidle' });
  report.interactions.post = await page.evaluate(() => ({
    katex: document.querySelectorAll('.katex').length,
    codeBlocks: document.querySelectorAll('pre.astro-code').length,
    copyButtons: document.querySelectorAll('.code-copy').length,
    tocLinks: document.querySelectorAll('.toc-side [data-toc]').length,
    table: document.querySelectorAll('.prose table').length,
    footnotes: document.querySelectorAll('.footnotes, [data-footnotes]').length,
  }));
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 2));
  await page.waitForTimeout(600);
  report.interactions.tocActive = await page.evaluate(() => document.querySelector('.toc-side a.active')?.textContent ?? null);
  report.interactions.progressBar = await page.evaluate(() => getComputedStyle(document.querySelector('.read-progress')).getPropertyValue('--p'));

  await page.goto(BASE + '/search/', { waitUntil: 'networkidle' });
  await page.fill('#q', 'samtools');
  await page.waitForTimeout(1500);
  const s1 = await page.evaluate(() => ({ status: document.querySelector('.status')?.textContent, n: document.querySelectorAll('.results li').length }));
  await page.fill('#q', '质量值');
  await page.waitForTimeout(1500);
  const s2 = await page.evaluate(() => ({ status: document.querySelector('.status')?.textContent, n: document.querySelectorAll('.results li').length, first: document.querySelector('.results h2')?.textContent }));
  await page.fill('#q', 'DESeq2');
  await page.waitForTimeout(1200);
  const s3all = await page.evaluate(() => document.querySelectorAll('.results li').length);
  await page.click('.filters [data-sec="📓 工作日志"]');
  await page.waitForTimeout(1200);
  const s3 = await page.evaluate(() => ({ status: document.querySelector('.status')?.textContent, n: document.querySelectorAll('.results li').length }));
  report.interactions.search = { samtools: s1, 质量值: s2, DESeq2_全部: s3all, DESeq2_仅工作日志: s3 };

  const rss = await page.goto(BASE + '/rss.xml');
  const rssText = await rss.text();
  report.interactions.rss = { status: rss.status(), items: (rssText.match(/<item>/g) || []).length, contentType: rss.headers()['content-type'] };
  const sm = await page.goto(BASE + '/sitemap-index.xml');
  report.interactions.sitemap = { status: sm.status() };
  const rb = await page.goto(BASE + '/robots.txt');
  report.interactions.robots = { status: rb.status(), text: (await rb.text()).trim() };
  for (const p of ['/admin/', '/admin/index.html', '/admin/import/', '/admin/config.yml', '/admin/cms/sveltia-cms.js', '/api/auth', '/api/callback']) {
    const r = await page.goto(BASE + p);
    const status = r?.status() ?? null;
    report.interactions['removed ' + p] = { status };
    if (status !== 404) throw new Error(p + ' 应返回 404，实际 ' + status);
  }
  const draft = await page.goto(BASE + '/logs/2026-12-09-draft/');
  report.interactions.draftHiddenInProd = { status: draft.status() };
  await ctx.close();
}
{
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.click('.menu-toggle');
  await page.waitForTimeout(500);
  const open = await page.evaluate(() => ({ expanded: document.querySelector('.menu-toggle')?.getAttribute('aria-expanded'), navVisible: getComputedStyle(document.getElementById('site-nav')).visibility }));
  await page.screenshot({ path: join(OUT, 'home-375-menu-open.png') });
  await page.click('#site-nav a[href="/archive/"]');
  await page.waitForLoadState('networkidle');
  report.interactions.mobileMenu = { ...open, navigatedTo: new URL(page.url()).pathname };
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.click('.mascot .face', { force: true });
  await page.waitForTimeout(400);
  report.interactions.mascot = await page.evaluate(() => ({ bubble: !document.querySelector('.mascot .bubble').hidden, text: document.querySelector('.mascot .bubble').textContent }));
  await page.screenshot({ path: join(OUT, 'home-375-mascot.png') });
  await ctx.close();
}

await browser.close();
const bad = report.results.filter((r) => r.errors.length || r.failed.length || r.overflow || (r.a11y && r.a11y.length) || (r.status !== 200 && !(r.name === '404' && r.status === 404)));
report.summary = { checks: report.results.length, problems: bad.length, problemList: bad.map((r) => ({ name: r.name, viewport: r.viewport, theme: r.theme, status: r.status, errors: r.errors, failed: r.failed, overflow: r.overflow, offenders: r.offenders, a11y: r.a11y })) };
writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ summary: report.summary, interactions: report.interactions }, null, 2));
