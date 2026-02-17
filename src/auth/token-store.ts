import { readFileSync, writeFileSync, mkdirSync, existsSync, chmodSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';

export interface TokenData {
  accessToken: string;
  refreshToken: string;
  realmId: string;
  expiresAt: number;
  refreshTokenExpiresAt: number;
}

const CONFIG_DIR = join(homedir(), '.ledgerlink');
const TOKEN_FILE = join(CONFIG_DIR, 'tokens.json');

export function ensureConfigDir(): void {
  if (!existsSync(CONFIG_DIR)) {
    mkdirSync(CONFIG_DIR, { recursive: true });
  }
}

export function saveTokens(tokens: TokenData): void {
  ensureConfigDir();
  writeFileSync(TOKEN_FILE, JSON.stringify(tokens, null, 2));
  chmodSync(TOKEN_FILE, 0o600); // Owner-only read/write
}

export function loadTokens(): TokenData | null {
  if (!existsSync(TOKEN_FILE)) return null;
  const data = readFileSync(TOKEN_FILE, 'utf-8');
  return JSON.parse(data);
}

export function isTokenExpired(tokens: TokenData): boolean {
  // Expire 5 minutes early to avoid mid-request failures
  return Date.now() > tokens.expiresAt - 5 * 60 * 1000;
}

export function isRefreshTokenExpired(tokens: TokenData): boolean {
  return Date.now() > tokens.refreshTokenExpiresAt;
}
