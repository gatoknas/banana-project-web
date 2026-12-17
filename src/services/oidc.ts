import { UserManager, WebStorageStateStore, type User as OidcUser } from 'oidc-client-ts';
import { logger } from '../utils/logger';

export interface OidcTokenResult {
  accessToken: string;
  refreshToken?: string;
}

const DEFAULT_CLIENT_ID = 'ayurami-web';
const DEFAULT_SCOPE = 'openid profile email offline_access';
const DEFAULT_AUTHENTIK_ADMIN_URL = 'https://auth.ayurami.com/if/admin/';
const DEFAULT_AUTHENTIK_USER_SETTINGS_URL = 'https://auth.ayurami.com/if/user/#/settings';

let cachedManager: UserManager | null = null;

function getOrigin(): string {
  if (typeof window !== 'undefined' && window.location && window.location.origin) {
    return window.location.origin;
  }
  return 'http://localhost:8081';
}

export function getOidcAuthority(): string {
  return (process.env.VUE_APP_OIDC_AUTHORITY || '').trim();
}

export function isOidcConfigured(): boolean {
  return getOidcAuthority().length > 0;
}

export function isLegacyLoginAllowed(): boolean {
  if (!isOidcConfigured()) {
    return true;
  }
  const flag = (process.env.VUE_APP_ALLOW_LEGACY_LOGIN || 'true').trim().toLowerCase();
  return flag !== 'false' && flag !== '0';
}

export function getAuthentikAdminUrl(): string {
  return (process.env.VUE_APP_AUTHENTIK_ADMIN_URL || DEFAULT_AUTHENTIK_ADMIN_URL).trim();
}

export function getAuthentikUserSettingsUrl(): string {
  return (process.env.VUE_APP_AUTHENTIK_USER_SETTINGS_URL || DEFAULT_AUTHENTIK_USER_SETTINGS_URL).trim();
}

export function isOidcCallbackUrl(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  if (window.location.pathname !== '/auth/callback') {
    return false;
  }
  const params = new URLSearchParams(window.location.search);
  return params.has('code') || params.has('error');
}

function getUserManager(): UserManager {
  if (cachedManager) {
    return cachedManager;
  }
  const authority = getOidcAuthority();
  if (!authority) {
    throw new Error('La autenticación OIDC (VUE_APP_OIDC_AUTHORITY) no está configurada.');
  }

  const origin = getOrigin();
  const redirectUri = (process.env.VUE_APP_OIDC_REDIRECT_URI || '').trim() || `${origin}/auth/callback`;
  const postLogoutRedirectUri = (process.env.VUE_APP_OIDC_POST_LOGOUT_REDIRECT_URI || '').trim() || `${origin}/`;

  cachedManager = new UserManager({
    authority,
    client_id: (process.env.VUE_APP_OIDC_CLIENT_ID || DEFAULT_CLIENT_ID).trim(),
    redirect_uri: redirectUri,
    post_logout_redirect_uri: postLogoutRedirectUri,
    response_type: 'code',
    scope: (process.env.VUE_APP_OIDC_SCOPE || DEFAULT_SCOPE).trim(),
    automaticSilentRenew: false,
    userStore: typeof window !== 'undefined'
      ? new WebStorageStateStore({ store: window.localStorage })
      : undefined,
    stateStore: typeof window !== 'undefined'
      ? new WebStorageStateStore({ store: window.sessionStorage })
      : undefined
  });

  return cachedManager;
}

function extractTokens(user: OidcUser | null): OidcTokenResult | null {
  if (!user || !user.access_token) {
    return null;
  }
  return {
    accessToken: user.access_token,
    refreshToken: user.refresh_token
  };
}

export async function startOidcLogin(): Promise<void> {
  const manager = getUserManager();
  await manager.signinRedirect();
}

export async function completeOidcCallback(): Promise<OidcTokenResult> {
  const manager = getUserManager();
  try {
    const user = await manager.signinRedirectCallback();
    const tokens = extractTokens(user);
    if (!tokens) {
      throw new Error('Authentik no devolvió un token de acceso válido.');
    }
    return tokens;
  } finally {
    if (typeof window !== 'undefined' && window.history && window.history.replaceState) {
      window.history.replaceState({}, document.title, '/');
    }
  }
}

export async function refreshOidcToken(): Promise<OidcTokenResult | null> {
  if (!isOidcConfigured()) {
    return null;
  }
  try {
    const manager = getUserManager();
    const user = await manager.signinSilent();
    return extractTokens(user);
  } catch (err) {
    logger.warn('oidc_silent_refresh_failed', 'Authentik OIDC token refresh failed', {
      reason: err instanceof Error ? err.message : String(err)
    });
    return null;
  }
}

export async function clearOidcState(): Promise<void> {
  if (!isOidcConfigured()) {
    return;
  }
  try {
    const manager = getUserManager();
    await manager.removeUser();
  } catch {
    // Best-effort local OIDC cache cleanup
  }
}

export async function logoutOidc(): Promise<void> {
  if (!isOidcConfigured()) {
    return;
  }
  try {
    const manager = getUserManager();
    const user = await manager.getUser();
    if (user) {
      await manager.signoutRedirect();
      return;
    }
    await manager.removeUser();
  } catch (err) {
    logger.warn('oidc_logout_redirect_failed', 'Falling back to local OIDC logout cleanup', {
      reason: err instanceof Error ? err.message : String(err)
    });
    await clearOidcState();
  }
}
