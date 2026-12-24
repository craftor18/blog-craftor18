#!/usr/bin/env node
/**
 * 只读采集博客健康状态，写入 src/data/health-status.json。
 * 不调用任何 AI 接口，也不改站点内容。单项失败只记入该次快照，不让整次采集中断。
 *
 * 采集项：
 * - 正式站 craftor18.top 关键路径的 HTTP 状态、TTFB、总耗时
 * - HTTP → HTTPS 跳转、www → 主域名跳转
 * - GitHub Pages 镜像站可达性
 * - TLS 证书颁发者、有效期、剩余天数
 * - 域名到期（RDAP，失败再试 WHOIS；再失败则沿用上次有效值）
 * - 关键 GitHub Actions 最近一次运行
 *
 * 历史记录默认保留最近 48 次。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import tls from 'node:tls';

const TARGET = resolve('src/data/health-status.json');
const HISTORY_LIMIT = 48;
const TIMEOUT_MS = 15000;
const UA = 'blog-health-check/1.0 (+https://craftor18.top/)';
const DOMAIN = 'craftor18.top';
const PROD_ORIGIN = 'https://craftor18.top';
const MIRROR_ORIGIN = 'https://craftor18.github.io/blog-craftor18';
const REPO = process.env.GITHUB_REPOSITORY || 'craftor18/blog-craftor18';
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';

const PROD_PATHS = [
  { id: 'home', label: '首页', path: '/' },
  { id: 'notes', label: '学习笔记', path: '/notes/' },
  { id: 'daily', label: '每日快报', path: '/daily/' },
  { id: 'robots', label: 'robots.txt', path: '/robots.txt' },
  { id: 'sitemap', label: 'sitemap-index.xml', path: '/sitemap-index.xml' },
  { id: 'rss', label: 'RSS', path: '/rss.xml' },
  { id: 'admin', label: '后台', path: '/admin/' },
];

const MIRROR_PATHS = [
  { id: 'home', label: '镜像首页', path: '/' },
  { id: 'robots', label: '镜像 robots.txt', path: '/robots.txt' },
  { id: 'sitemap', label: '镜像 sitemap', path: '/sitemap-index.xml' },
  { id: 'rss', label: '镜像 RSS', path: '/rss.xml' },
  { id: 'admin', label: '镜像后台', path: '/admin/' },
];

const WORKFLOWS = [
  { id: 'daily-digest', file: 'daily-digest.yml', label: '每日生信快报' },
  { id: 'deploy-pages', file: 'deploy-pages.yml', label: 'GitHub Pages 部署' },
  { id: 'deploy-vercel', file: 'deploy-vercel.yml', label: 'Vercel 正式站部署' },
  { id: 'health-status', file: 'health-status.yml', label: '博客健康巡检' },
];

function shanghaiParts(date = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const map = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  return map;
}

function toCst(isoOrDate) {
  if (!isoOrDate) return '';
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return '';
  const p = shanghaiParts(d);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}

function daysUntil(iso) {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  return Math.floor((t - Date.now()) / 86400000);
}

function expiryLevel(days, warnAt, errorAt) {
  if (days == null) return 'warn';
  if (days < 0 || days <= errorAt) return 'error';
  if (days <= warnAt) return 'warn';
  return 'ok';
}

function worst(levels) {
  if (levels.includes('error')) return 'error';
  if (levels.includes('warn')) return 'warn';
  return 'ok';
}

function loadPrevious() {
  try {
    return JSON.parse(readFileSync(TARGET, 'utf8'));
  } catch {
    return null;
  }
}

function requestOnce(url, { method = 'GET', timeout = TIMEOUT_MS } = {}) {
  return new Promise((resolve) => {
    let parsed;
    try {
      parsed = new URL(url);
    } catch (err) {
      resolve({ ok: false, status: 0, ttfbMs: null, totalMs: null, location: '', error: String(err.message || err) });
      return;
    }
    const lib = parsed.protocol === 'http:' ? http : https;
    const start = performance.now();
    let ttfbMs = null;
    const req = lib.request(
      parsed,
      {
        method,
        timeout,
        headers: { 'User-Agent': UA, Accept: '*/*' },
      },
      (res) => {
        ttfbMs = Math.round(performance.now() - start);
        res.resume();
        res.on('end', () => {
          resolve({
            ok: (res.statusCode || 0) >= 200 && (res.statusCode || 0) < 400,
            status: res.statusCode || 0,
            ttfbMs,
            totalMs: Math.round(performance.now() - start),
            location: String(res.headers.location || ''),
            error: '',
          });
        });
      },
    );
    req.on('timeout', () => {
      req.destroy();
      resolve({
        ok: false,
        status: 0,
        ttfbMs,
        totalMs: Math.round(performance.now() - start),
        location: '',
        error: `超时 ${timeout}ms`,
      });
    });
    req.on('error', (err) => {
      resolve({
        ok: false,
        status: 0,
        ttfbMs,
        totalMs: Math.round(performance.now() - start),
        location: '',
        error: err.message || String(err),
      });
    });
    req.end();
  });
}

async function fetchFollow(url, { maxRedirects = 5 } = {}) {
  let current = url;
  let hops = 0;
  let last = await requestOnce(current);
  while (last.status >= 300 && last.status < 400 && last.location && hops < maxRedirects) {
    current = new URL(last.location, current).href;
    hops += 1;
    last = await requestOnce(current);
  }
  return { ...last, finalUrl: current, hops };
}

async function checkEndpoint(origin, item) {
  const url = origin.replace(/\/$/, '') + item.path;
  const result = await fetchFollow(url);
  const expectOk = result.status === 200;
  return {
    id: item.id,
    label: item.label,
    url,
    status: result.status,
    ttfbMs: result.ttfbMs,
    totalMs: result.totalMs,
    hops: result.hops,
    ok: expectOk,
    error: expectOk ? '' : result.error || `HTTP ${result.status || '无响应'}`,
  };
}

async function checkRedirect(fromUrl, expectHostPrefix) {
  const result = await requestOnce(fromUrl);
  const location = result.location || '';
  const redirected = result.status >= 300 && result.status < 400;
  const toHttps = /^https:\/\//i.test(location);
  const hostOk = !expectHostPrefix || location.startsWith(expectHostPrefix);
  const ok = redirected && toHttps && hostOk;
  return {
    url: fromUrl,
    status: result.status,
    location,
    ttfbMs: result.ttfbMs,
    totalMs: result.totalMs,
    ok,
    error: ok ? '' : result.error || `未按预期跳转到 HTTPS（状态 ${result.status || '无'}，Location: ${location || '无'}）`,
  };
}

function checkTls(host) {
  return new Promise((resolve) => {
    const start = performance.now();
    const socket = tls.connect(
      {
        host,
        port: 443,
        servername: host,
        timeout: TIMEOUT_MS,
      },
      () => {
        const cert = socket.getPeerCertificate();
        const authorized = socket.authorized;
        socket.end();
        if (!cert || !cert.valid_to) {
          resolve({
            ok: false,
            host,
            issuer: '',
            subject: '',
            validFrom: '',
            validTo: '',
            validFromCst: '',
            validToCst: '',
            daysRemaining: null,
            level: 'error',
            authorized: false,
            stale: false,
            error: '未能读取证书',
            totalMs: Math.round(performance.now() - start),
          });
          return;
        }
        const validFrom = new Date(cert.valid_from).toISOString();
        const validTo = new Date(cert.valid_to).toISOString();
        const daysRemaining = daysUntil(validTo);
        const level = !authorized ? 'error' : expiryLevel(daysRemaining, 21, 7);
        const issuer = [cert.issuer?.O, cert.issuer?.CN].filter(Boolean).join(' / ') || JSON.stringify(cert.issuer || {});
        const subject = cert.subject?.CN || host;
        resolve({
          ok: authorized && level !== 'error',
          host,
          issuer,
          subject,
          validFrom,
          validTo,
          validFromCst: toCst(validFrom),
          validToCst: toCst(validTo),
          daysRemaining,
          level,
          authorized,
          stale: false,
          error: authorized ? '' : socket.authorizationError || '证书未通过校验',
          totalMs: Math.round(performance.now() - start),
        });
      },
    );
    socket.on('timeout', () => {
      socket.destroy();
      resolve({
        ok: false,
        host,
        issuer: '',
        subject: '',
        validFrom: '',
        validTo: '',
        validFromCst: '',
        validToCst: '',
        daysRemaining: null,
        level: 'error',
        authorized: false,
        stale: false,
        error: `TLS 超时 ${TIMEOUT_MS}ms`,
        totalMs: Math.round(performance.now() - start),
      });
    });
    socket.on('error', (err) => {
      resolve({
        ok: false,
        host,
        issuer: '',
        subject: '',
        validFrom: '',
        validTo: '',
        validFromCst: '',
        validToCst: '',
        daysRemaining: null,
        level: 'error',
        authorized: false,
        stale: false,
        error: err.message || String(err),
        totalMs: Math.round(performance.now() - start),
      });
    });
  });
}

function fetchJson(url, timeout = TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      { timeout, headers: { 'User-Agent': UA, Accept: 'application/rdap+json, application/json' } },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const body = Buffer.concat(chunks).toString('utf8');
          if ((res.statusCode || 0) >= 300 && (res.statusCode || 0) < 400 && res.headers.location) {
            fetchJson(new URL(res.headers.location, url).href, timeout).then(resolve, reject);
            return;
          }
          if ((res.statusCode || 0) !== 200) {
            reject(new Error(`${url} 返回 ${res.statusCode}`));
            return;
          }
          try {
            resolve(JSON.parse(body));
          } catch (err) {
            reject(err);
          }
        });
      },
    );
    req.on('timeout', () => {
      req.destroy();
      reject(new Error(`超时 ${timeout}ms`));
    });
    req.on('error', reject);
  });
}

function whoisQuery(server, query, timeout = TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host: server, port: 43 });
    let data = '';
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error(`WHOIS 超时 ${timeout}ms`));
    }, timeout);
    socket.setEncoding('utf8');
    socket.on('connect', () => socket.write(`${query}\r\n`));
    socket.on('data', (chunk) => {
      data += chunk;
    });
    socket.on('end', () => {
      clearTimeout(timer);
      resolve(data);
    });
    socket.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

function parseWhoisExpiry(text) {
  const patterns = [
    /Registry Expiry Date:\s*(\S+)/i,
    /Expiration Time:\s*(\S+)/i,
    /Expiry Date:\s*(\S+)/i,
    /Expiration Date:\s*(\S+)/i,
    /paid-till:\s*(\S+)/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m?.[1]) {
      const d = new Date(m[1]);
      if (!Number.isNaN(d.getTime())) return d.toISOString();
    }
  }
  return '';
}

async function lookupDomainExpiry() {
  const errors = [];
  try {
    let rdapBase = 'https://rdap.zdnsgtld.com/top/';
    try {
      const bootstrap = await fetchJson('https://data.iana.org/rdap/dns.json', 10000);
      for (const svc of bootstrap.services || []) {
        const tlds = svc?.[0] || [];
        const urls = svc?.[1] || [];
        if (tlds.includes('top') && urls[0]) {
          rdapBase = urls[0].endsWith('/') ? urls[0] : `${urls[0]}/`;
          break;
        }
      }
    } catch (err) {
      errors.push(`IANA RDAP 引导失败：${err.message || err}`);
    }
    const rdap = await fetchJson(`${rdapBase}domain/${DOMAIN}`);
    const exp = (rdap.events || []).find((e) => e.eventAction === 'expiration')?.eventDate;
    if (exp) {
      const expiresAt = new Date(exp).toISOString();
      return { expiresAt, source: 'rdap', error: '' };
    }
    errors.push('RDAP 响应里没有到期时间');
  } catch (err) {
    errors.push(`RDAP 查询失败：${err.message || err}`);
  }

  try {
    const text = await whoisQuery('whois.nic.top', DOMAIN);
    const expiresAt = parseWhoisExpiry(text);
    if (expiresAt) return { expiresAt, source: 'whois', error: '' };
    errors.push('WHOIS 响应里没有到期时间');
  } catch (err) {
    errors.push(`WHOIS 查询失败：${err.message || err}`);
  }

  return { expiresAt: '', source: '', error: errors.join('；') };
}

function reuseDomain(prev, error) {
  const last = prev?.latest?.domain;
  if (last?.expiresAt) {
    const daysRemaining = daysUntil(last.expiresAt);
    return {
      ok: true,
      domain: DOMAIN,
      expiresAt: last.expiresAt,
      expiresAtCst: last.expiresAtCst || toCst(last.expiresAt),
      daysRemaining,
      level: expiryLevel(daysRemaining, 30, 7),
      source: 'cache',
      lookupStatus: 'stale',
      error: error || '本次查询失败，沿用上次有效值',
    };
  }
  return {
    ok: false,
    domain: DOMAIN,
    expiresAt: '',
    expiresAtCst: '',
    daysRemaining: null,
    level: 'warn',
    source: '',
    lookupStatus: 'unavailable',
    error: error || '域名到期查询失败，且没有可沿用的上次结果',
  };
}

function reuseTls(prev, failed) {
  const last = prev?.latest?.tls;
  if (last?.validTo) {
    const daysRemaining = daysUntil(last.validTo);
    return {
      ...last,
      daysRemaining,
      level: expiryLevel(daysRemaining, 21, 7) === 'ok' ? 'warn' : expiryLevel(daysRemaining, 21, 7),
      ok: false,
      stale: true,
      error: failed.error || '本次 TLS 检查失败，沿用上次有效值',
    };
  }
  return failed;
}

async function githubJson(path) {
  const headers = {
    'User-Agent': UA,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
  const res = await fetch(`https://api.github.com${path}`, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`GitHub API ${path} 返回 ${res.status}`);
  return res.json();
}

async function checkWorkflows() {
  const items = [];
  for (const wf of WORKFLOWS) {
    try {
      const data = await githubJson(`/repos/${REPO}/actions/workflows/${wf.file}/runs?per_page=1`);
      const run = data.workflow_runs?.[0];
      if (!run) {
        items.push({
          id: wf.id,
          file: wf.file,
          label: wf.label,
          found: false,
          status: '',
          conclusion: '',
          updatedAt: '',
          updatedAtCst: '',
          url: `https://github.com/${REPO}/actions/workflows/${wf.file}`,
          ok: true,
          level: wf.id === 'health-status' ? 'ok' : 'warn',
          error: wf.id === 'health-status' ? '工作流尚未运行过' : '还没有运行记录',
        });
        continue;
      }
      const conclusion = run.conclusion || '';
      const status = run.status || '';
      const failed = status === 'completed' && conclusion && !['success', 'skipped', 'neutral'].includes(conclusion);
      items.push({
        id: wf.id,
        file: wf.file,
        label: wf.label,
        found: true,
        status,
        conclusion,
        updatedAt: run.updated_at || run.created_at || '',
        updatedAtCst: toCst(run.updated_at || run.created_at || ''),
        url: run.html_url || '',
        ok: !failed,
        level: failed ? 'warn' : 'ok',
        error: failed ? `最近一次结果：${conclusion}` : '',
      });
    } catch (err) {
      const message = err.message || String(err);
      const missing = /返回 404/.test(message);
      items.push({
        id: wf.id,
        file: wf.file,
        label: wf.label,
        found: false,
        status: '',
        conclusion: '',
        updatedAt: '',
        updatedAtCst: '',
        url: `https://github.com/${REPO}/actions/workflows/${wf.file}`,
        ok: missing && wf.id === 'health-status',
        level: missing && wf.id === 'health-status' ? 'ok' : 'warn',
        error: missing
          ? (wf.id === 'health-status' ? '工作流尚未出现在默认分支，或尚未运行过' : '找不到该工作流')
          : message,
      });
    }
  }
  return items;
}

function endpointLevel(endpoints, criticalIds) {
  const levels = [];
  for (const ep of endpoints) {
    if (ep.ok) continue;
    levels.push(criticalIds.includes(ep.id) ? 'error' : 'warn');
  }
  return worst(levels.length ? levels : ['ok']);
}

function summarize(snapshot) {
  const bits = [];
  if (snapshot.overall === 'ok') bits.push('各项检查正常');
  if (snapshot.production.level === 'error') bits.push('正式站关键路径异常');
  else if (snapshot.production.level === 'warn') bits.push('正式站部分路径异常');
  if (!snapshot.httpToHttps.ok) bits.push('HTTP 未能跳转到 HTTPS');
  if (snapshot.mirror.level !== 'ok') bits.push('GitHub Pages 镜像异常');
  if (snapshot.tls.level === 'error') bits.push('HTTPS 证书异常或即将到期');
  else if (snapshot.tls.level === 'warn') bits.push('HTTPS 证书需要关注');
  if (snapshot.domain.level === 'error') bits.push('域名即将到期或已过期');
  else if (snapshot.domain.level === 'warn') bits.push('域名到期信息需要关注');
  if (snapshot.workflows.some((w) => w.level !== 'ok')) bits.push('有工作流最近未成功');
  return bits.join('；') || '已完成巡检';
}

function compactHistory(snapshot) {
  return {
    collectedAt: snapshot.collectedAt,
    collectedAtCst: snapshot.collectedAtCst,
    overall: snapshot.overall,
    summary: snapshot.summary,
    productionHomeStatus: snapshot.production.endpoints.find((e) => e.id === 'home')?.status ?? 0,
    productionHomeTotalMs: snapshot.production.endpoints.find((e) => e.id === 'home')?.totalMs ?? null,
    mirrorHomeStatus: snapshot.mirror.endpoints.find((e) => e.id === 'home')?.status ?? 0,
    tlsDaysRemaining: snapshot.tls.daysRemaining,
    domainDaysRemaining: snapshot.domain.daysRemaining,
  };
}

async function main() {
  const prev = loadPrevious();
  const collectedAt = new Date().toISOString();
  const collectedAtCst = toCst(collectedAt);

  const productionEndpoints = [];
  for (const item of PROD_PATHS) productionEndpoints.push(await checkEndpoint(PROD_ORIGIN, item));
  const production = {
    origin: PROD_ORIGIN,
    endpoints: productionEndpoints,
    level: endpointLevel(productionEndpoints, ['home', 'robots', 'sitemap', 'rss']),
  };

  const httpToHttps = await checkRedirect(`http://${DOMAIN}/`, `${PROD_ORIGIN}/`);
  const wwwRedirect = await checkRedirect(`https://www.${DOMAIN}/`, `${PROD_ORIGIN}/`);

  const mirrorEndpoints = [];
  for (const item of MIRROR_PATHS) mirrorEndpoints.push(await checkEndpoint(MIRROR_ORIGIN, item));
  const mirror = {
    origin: MIRROR_ORIGIN,
    endpoints: mirrorEndpoints,
    level: endpointLevel(mirrorEndpoints, ['home']),
  };

  let tlsInfo = await checkTls(DOMAIN);
  if (!tlsInfo.validTo) tlsInfo = reuseTls(prev, tlsInfo);

  const looked = await lookupDomainExpiry();
  let domain;
  if (looked.expiresAt) {
    const daysRemaining = daysUntil(looked.expiresAt);
    domain = {
      ok: true,
      domain: DOMAIN,
      expiresAt: looked.expiresAt,
      expiresAtCst: toCst(looked.expiresAt),
      daysRemaining,
      level: expiryLevel(daysRemaining, 30, 7),
      source: looked.source,
      lookupStatus: 'fresh',
      error: '',
    };
  } else {
    domain = reuseDomain(prev, looked.error);
  }

  const workflows = await checkWorkflows();

  const overall = worst([
    production.level,
    httpToHttps.ok ? 'ok' : 'error',
    wwwRedirect.ok ? 'ok' : 'warn',
    mirror.level === 'ok' ? 'ok' : 'warn',
    tlsInfo.level,
    domain.level,
    worst(workflows.map((w) => w.level)),
  ]);

  const latest = {
    collectedAt,
    collectedAtCst,
    timezone: 'Asia/Shanghai',
    overall,
    summary: '',
    production,
    httpToHttps,
    wwwRedirect,
    mirror,
    tls: tlsInfo,
    domain,
    workflows,
  };
  latest.summary = summarize(latest);

  const history = [compactHistory(latest), ...((prev?.history || []).filter((h) => h?.collectedAt !== collectedAt))].slice(0, HISTORY_LIMIT);

  const next = {
    schemaVersion: 1,
    timezone: 'Asia/Shanghai',
    historyLimit: HISTORY_LIMIT,
    note: '由 scripts/collect-health.mjs 定时写入，不含 AI 调用。时间同时保留 ISO 与北京时间。',
    latest,
    history,
  };

  writeFileSync(TARGET, JSON.stringify(next, null, 2) + '\n');
  console.log(`健康巡检完成：${latest.overall} · ${collectedAtCst}（北京时间）`);
  console.log(latest.summary);
  console.log(`正式站首页 ${productionEndpoints[0]?.status} / ${productionEndpoints[0]?.totalMs}ms`);
  console.log(`镜像首页 ${mirrorEndpoints[0]?.status} / ${mirrorEndpoints[0]?.totalMs}ms`);
  console.log(`证书剩余 ${tlsInfo.daysRemaining ?? '未知'} 天；域名剩余 ${domain.daysRemaining ?? '未知'} 天（${domain.lookupStatus}）`);
}

main().catch((err) => {
  console.error('健康巡检脚本异常：', err);
  process.exit(1);
});
