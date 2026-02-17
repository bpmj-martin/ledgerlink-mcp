import {
  loadTokens,
  saveTokens,
  isTokenExpired,
  isRefreshTokenExpired,
  type TokenData,
} from '../auth/token-store.js';
import { refreshAccessToken } from '../auth/oauth.js';
import { RateLimiter } from '../utils/rate-limiter.js';

const SANDBOX_BASE = 'https://sandbox-quickbooks.api.intuit.com';
const PRODUCTION_BASE = 'https://quickbooks.api.intuit.com';

export class QuickBooksClient {
  private tokens: TokenData;
  private baseUrl: string;
  private clientId: string;
  private clientSecret: string;
  private rateLimiter = new RateLimiter();

  constructor() {
    const tokens = loadTokens();
    if (!tokens) {
      throw new Error('Not authenticated. Run: ledgerlink-mcp auth');
    }
    this.tokens = tokens;
    this.baseUrl =
      process.env.QB_ENVIRONMENT === 'production'
        ? PRODUCTION_BASE
        : SANDBOX_BASE;
    this.clientId = process.env.QB_CLIENT_ID || '';
    this.clientSecret = process.env.QB_CLIENT_SECRET || '';
  }

  private async ensureValidToken(): Promise<void> {
    if (isRefreshTokenExpired(this.tokens)) {
      throw new Error(
        'Refresh token expired. Please re-authenticate: ledgerlink-mcp auth',
      );
    }

    if (isTokenExpired(this.tokens)) {
      const refreshed = await refreshAccessToken(this.tokens.refreshToken, {
        clientId: this.clientId,
        clientSecret: this.clientSecret,
        redirectUri: '',
      });

      this.tokens = {
        ...this.tokens,
        accessToken: refreshed.accessToken,
        refreshToken: refreshed.refreshToken,
        expiresAt: Date.now() + refreshed.expiresIn * 1000,
        refreshTokenExpiresAt:
          Date.now() + refreshed.refreshTokenExpiresIn * 1000,
      };
      saveTokens(this.tokens);
    }
  }

  async request<T>(method: string, path: string, body?: object): Promise<T> {
    await this.rateLimiter.acquire();
    await this.ensureValidToken();

    const url = `${this.baseUrl}/v3/company/${this.tokens.realmId}${path}`;

    const response = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${this.tokens.accessToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    // Token expired mid-request — force refresh and retry once
    if (response.status === 401) {
      this.tokens.expiresAt = 0;
      await this.ensureValidToken();
      return this.request(method, path, body);
    }

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      const qbError = (errorBody as any)?.Fault?.Error?.[0];
      const message = qbError
        ? `QuickBooks Error ${qbError.code}: ${qbError.Message} — ${qbError.Detail}`
        : `HTTP ${response.status}: ${response.statusText}`;
      throw new Error(message);
    }

    return response.json() as Promise<T>;
  }

  async query<T>(entityQuery: string): Promise<T> {
    const encoded = encodeURIComponent(entityQuery);
    return this.request('GET', `/query?query=${encoded}`);
  }

  get realmId(): string {
    return this.tokens.realmId;
  }
}
