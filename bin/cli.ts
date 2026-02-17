import { runAuthFlow, type OAuthConfig } from '../src/auth/oauth.js';
import { loadTokens } from '../src/auth/token-store.js';

const command = process.argv[2];

if (command === 'auth') {
  const config: OAuthConfig = {
    clientId: process.env.QB_CLIENT_ID || '',
    clientSecret: process.env.QB_CLIENT_SECRET || '',
    redirectUri: process.env.QB_REDIRECT_URI || 'http://localhost:3847/callback',
  };

  if (!config.clientId || !config.clientSecret) {
    console.error('Error: Set QB_CLIENT_ID and QB_CLIENT_SECRET environment variables');
    console.error('Get these from https://developer.intuit.com → Your App → Keys & credentials');
    process.exit(1);
  }

  try {
    const tokens = await runAuthFlow(config);
    console.error(`\nAuthenticated! Realm ID: ${tokens.realmId}`);
    console.error('Tokens saved to ~/.ledgerlink/tokens.json');
  } catch (err) {
    console.error('Auth failed:', err);
    process.exit(1);
  }
} else if (command === 'status') {
  const tokens = loadTokens();
  if (!tokens) {
    console.error('Not authenticated. Run: ledgerlink-mcp auth');
  } else {
    const now = Date.now();
    const tokenOk = now < tokens.expiresAt;
    const refreshOk = now < tokens.refreshTokenExpiresAt;
    console.error(`Realm ID:       ${tokens.realmId}`);
    console.error(`Access token:   ${tokenOk ? 'valid' : 'expired'} (expires ${new Date(tokens.expiresAt).toISOString()})`);
    console.error(`Refresh token:  ${refreshOk ? 'valid' : 'EXPIRED'} (expires ${new Date(tokens.refreshTokenExpiresAt).toISOString()})`);
    if (!refreshOk) {
      console.error('\nRefresh token expired — re-authenticate: ledgerlink-mcp auth');
    }
  }
} else {
  console.error('LedgerLink MCP — QuickBooks Online for AI assistants\n');
  console.error('Usage:');
  console.error('  ledgerlink-mcp auth     Authenticate with QuickBooks');
  console.error('  ledgerlink-mcp status   Check authentication status');
}
