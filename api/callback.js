// GET /api/callback?code=...&state=...  → 用 code 换 access token，交给后台页面
import { readCookie, resultPage, sameState, sendHtml, siteOrigin, STATE_COOKIE } from './_oauth.js';

const clearCookie = `${STATE_COOKIE}=; Path=/api; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;

export default async function handler(req, res) {
  const url = new URL(req.url || '/', 'http://localhost');
  const done = (status, data) => sendHtml(res, status, resultPage({ provider: 'github', ...data }), { 'Set-Cookie': clearCookie });

  const ghError = url.searchParams.get('error');
  if (ghError) return done(401, { error: url.searchParams.get('error_description') || ghError, errorCode: ghError });

  const code = url.searchParams.get('code') || '';
  const state = url.searchParams.get('state') || '';
  if (!code || !sameState(state, readCookie(req.headers.cookie, STATE_COOKIE))) {
    return done(400, { error: '登录状态校验失败，请回到后台重新点击「Sign In with GitHub」', errorCode: 'invalid_state' });
  }
  const { GITHUB_CLIENT_ID: id, GITHUB_CLIENT_SECRET: secret } = process.env;
  if (!id || !secret) return done(503, { error: 'Vercel 环境变量 GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET 未设置', errorCode: 'not_configured' });

  try {
    const r = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'craftor18-blog-cms-oauth' },
      body: JSON.stringify({ client_id: id, client_secret: secret, code, redirect_uri: `${siteOrigin(req)}/api/callback` }),
    });
    const data = await r.json();
    if (!r.ok || !data.access_token) {
      return done(401, { error: data.error_description || data.error || `GitHub 返回 ${r.status}`, errorCode: data.error || 'token_exchange_failed' });
    }
    return done(200, { token: data.access_token });
  } catch (e) {
    return done(502, { error: `无法连接 GitHub：${e instanceof Error ? e.message : String(e)}`, errorCode: 'network' });
  }
}
