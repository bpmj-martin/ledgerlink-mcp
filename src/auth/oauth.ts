import { createServer, type IncomingMessage, type ServerResponse } from 'http';
import open from 'open';
import { saveTokens, type TokenData } from './token-store.js';

const AUTH_URL = 'https://appcenter.intuit.com/connect/oauth2';
const TOKEN_URL = 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer';
const SCOPES = 'com.intuit.quickbooks.accounting';

export interface OAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export function getAuthorizationUrl(config: OAuthConfig): string {
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: SCOPES,
    state: Math.random().toString(36).substring(7),
  });
  return `${AUTH_URL}?${params.toString()}`;
}

export async function exchangeCodeForTokens(
  code: string,
  realmId: string,
  config: OAuthConfig,
): Promise<TokenData> {
  const basicAuth = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64');

  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'Accept': 'application/json',
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: config.redirectUri,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Token exchange failed: ${error}`);
  }

  const data = await response.json();
  const now = Date.now();

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    realmId,
    expiresAt: now + data.expires_in * 1000,
    refreshTokenExpiresAt: now + data.x_refresh_token_expires_in * 1000,
  };
}

export async function refreshAccessToken(
  refreshToken: string,
  config: OAuthConfig,
): Promise<{
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  refreshTokenExpiresIn: number;
}> {
  const basicAuth = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64');

  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'Accept': 'application/json',
    },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Token refresh failed: ${error}`);
  }

  const data = await response.json();
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresIn: data.expires_in,
    refreshTokenExpiresIn: data.x_refresh_token_expires_in,
  };
}

/**
 * Interactive OAuth flow: starts local HTTP server, opens browser,
 * waits for Intuit callback, exchanges code for tokens.
 * Same pattern as `gh auth login` or `gcloud auth login`.
 */
export async function runAuthFlow(config: OAuthConfig): Promise<TokenData> {
  return new Promise((resolve, reject) => {
    const httpServer = createServer(async (req: IncomingMessage, res: ServerResponse) => {
      const url = new URL(req.url!, 'http://localhost:3847');

      if (url.pathname !== '/callback') return;

      const code = url.searchParams.get('code');
      const realmId = url.searchParams.get('realmId');
      const error = url.searchParams.get('error');

      if (error) {
        res.writeHead(400, { 'Content-Type': 'text/html' });
        res.end(`<h1>Authorization failed</h1><p>${error}</p>`);
        httpServer.close();
        reject(new Error(`OAuth error: ${error}`));
        return;
      }

      if (!code || !realmId) {
        res.writeHead(400, { 'Content-Type': 'text/html' });
        res.end('<h1>Missing code or realmId</h1>');
        httpServer.close();
        reject(new Error('Missing code or realmId in callback'));
        return;
      }

      try {
        const tokens = await exchangeCodeForTokens(code, realmId, config);
        saveTokens(tokens);

        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(`
          <h1>LedgerLink MCP Authorized</h1>
          <p>Connected to QuickBooks company (Realm ID: ${realmId})</p>
          <p>You can close this window and return to your terminal.</p>
        `);

        httpServer.close();
        resolve(tokens);
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'text/html' });
        res.end(`<h1>Error</h1><p>${err}</p>`);
        httpServer.close();
        reject(err);
      }
    });

    httpServer.listen(3847, () => {
      const authUrl = getAuthorizationUrl(config);
      console.error('Opening browser for QuickBooks authorization...');
      console.error(`If browser doesn't open, visit: ${authUrl}`);
      open(authUrl);
    });
  });
}
