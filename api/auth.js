// GET /api/auth?provider=github&site_id=...&scope=...  → 302 到 GitHub 授权页
import { newState, notConfiguredPage, resultPage, sendHtml, siteOrigin, STATE_COOKIE } from './_oauth.js';

export default function handler(req, res) {
  const url = new URL(req.url || '/', 'http://localhost');
  const provider = url.searchParams.get('provider') || 'github';
  if (provider !== 'github') {
    return sendHtml(res, 400, resultPage({ provider, error: `不支持的登录方式：${provider}` }));
  }
  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId || !process.env.GITHUB_CLIENT_SECRET) return sendHtml(res, 503, notConfiguredPage());

  const state = newState();
  const authorize = new URL('https://github.com/login/oauth/authorize');
  authorize.searchParams.set('client_id', clientId);
  authorize.searchParams.set('redirect_uri', `${siteOrigin(req)}/api/callback`);
  authorize.searchParams.set('scope', process.env.OAUTH_SCOPE || 'public_repo,read:user');
  authorize.searchParams.set('state', state);
  authorize.searchParams.set('allow_signup', 'false');

  res.statusCode = 302;
  res.setHeader('Location', authorize.toString());
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Set-Cookie', `${STATE_COOKIE}=${state}; Path=/api; Max-Age=600; HttpOnly; Secure; SameSite=Lax`);
  res.end();
}
