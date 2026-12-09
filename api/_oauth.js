// 后台（Sveltia CMS）GitHub 登录用的 OAuth 小服务，运行在 Vercel Functions 上。
// 协议与 Netlify / Decap CMS 的外部 OAuth 客户端一致：
//   /api/auth      → 跳转到 GitHub 授权页
//   /api/callback  → 用 code 换 token，再通过 postMessage 交给打开它的后台页面
// 需要在 Vercel 项目里设置环境变量（不要写进仓库）：
//   GITHUB_CLIENT_ID、GITHUB_CLIENT_SECRET   —— GitHub OAuth App 的凭据
//   可选：OAUTH_ALLOWED_ORIGINS（逗号分隔，覆盖下面的默认白名单）、OAUTH_SCOPE（默认 public_repo,read:user）
import { randomBytes, timingSafeEqual } from 'node:crypto';

export const DEFAULT_ORIGINS = [
  'https://craftor18.top',
  'https://www.craftor18.top',
  'https://craftor18.github.io',
  'http://localhost:4321',
];

export const allowedOrigins = () =>
  (process.env.OAUTH_ALLOWED_ORIGINS || DEFAULT_ORIGINS.join(','))
    .split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean);

export const STATE_COOKIE = 'cms_oauth_state';

export const newState = () => randomBytes(24).toString('hex');

/** @param {string} a @param {string} b */
export const sameState = (a, b) => {
  if (!a || !b || a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
};

/** @param {string | undefined} header */
export const readCookie = (header, name) => {
  for (const part of (header || '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return '';
};

/** 当前请求对应的站点根地址（优先用请求的 Host，便于 www/预览域名） */
export const siteOrigin = (req) => {
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'craftor18.top';
  const proto = req.headers['x-forwarded-proto'] || 'https';
  return `${proto}://${host}`;
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** 返回给弹窗的页面：与后台完成 authorizing → authorization 握手 */
export const resultPage = ({ provider = 'github', token, error, errorCode }) => {
  const status = error ? 'error' : 'success';
  const payload = error ? { provider, error, errorCode } : { provider, token };
  const message = `authorization:${provider}:${status}:${JSON.stringify(payload)}`;
  const origins = JSON.stringify(allowedOrigins());
  // JSON 再转义 <，防止 </script> 注入
  const js = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="robots" content="noindex">
<title>后台登录 · 星屑生信手帐</title>
<style>body{font:16px/1.7 system-ui,sans-serif;max-width:36em;margin:3em auto;padding:0 1em;color:#333}</style></head>
<body><p id="msg">${error ? '登录失败：' + esc(error) : '登录成功，正在返回后台…'}</p>
<script>
(function () {
  var provider = ${js(provider)}, message = ${js(message)}, allowed = ${origins.replace(/</g, '\\u003c')};
  if (!window.opener) { document.getElementById('msg').textContent += '（请从后台页面点击「Sign In with GitHub」打开本页）'; return; }
  window.addEventListener('message', function (e) {
    if (e.source !== window.opener || allowed.indexOf(e.origin) < 0) return;
    if (e.data === 'authorizing:' + provider) {
      window.opener.postMessage(message, e.origin);
      setTimeout(function () { window.close(); }, 300);
    }
  });
  // 先告诉后台“我在授权”，后台回同样的消息后再把结果发给它（只发给白名单里的来源）
  allowed.forEach(function (o) { try { window.opener.postMessage('authorizing:' + provider, o); } catch (_) {} });
})();
</script></body></html>`;
};

/** @param {import('node:http').ServerResponse} res */
export const sendHtml = (res, status, html, headers = {}) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(html);
};

export const notConfiguredPage = () => `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="robots" content="noindex">
<title>后台登录尚未配置</title><style>body{font:16px/1.8 system-ui,sans-serif;max-width:40em;margin:3em auto;padding:0 1em;color:#333}code{background:#f3f3f3;padding:0 .3em}</style></head>
<body><h1>GitHub 登录还差最后一步</h1>
<p>站点的 OAuth 服务已经部署，但 Vercel 里还没有设置 <code>GITHUB_CLIENT_ID</code> 和 <code>GITHUB_CLIENT_SECRET</code>。</p>
<p>请在 GitHub 创建 OAuth App（回调地址 <code>https://craftor18.top/api/callback</code>），把两项凭据填到 Vercel 项目的环境变量后重新部署。</p>
<p>在此之前，可以关闭本窗口，在后台改用「Sign In Using Access Token」登录。</p></body></html>`;
