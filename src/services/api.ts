import type { Session, MeResponse, RevenueSummary, EmailReceipt } from '../types';
import { logger, generateTraceId } from '../utils/logger';
import { isTokenExpired, parseJwt, buildUserFromClaims, buildUserFromMe } from '../utils/jwt';
import {
  isOidcCallbackUrl,
  completeOidcCallback,
  refreshOidcToken,
  clearOidcState
} from './oidc';

export const SESSION_STORAGE_KEY = 'ayurami_session';
export const SESSION_EXPIRED_EVENT = 'ayurami:session-expired';
export const SESSION_UPDATED_EVENT = 'ayurami:session-updated';

const getBaseUrl = (): string => {
  const configured = process.env.VUE_APP_API_URL;
  if (configured) {
    return configured.endsWith('/') ? configured.slice(0, -1) : configured;
  }

  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return '';
    }
    return 'https://api.ayurami.com';
  }

  return '';
};

const BASE_URL = getBaseUrl();

// In-memory cache kept strictly in sync with localStorage to prevent read-before-write races
let memorySession: Session | null = null;
let refreshInFlight: Promise<Session | null> | null = null;

export function loadStoredSession(): Session | null {
  if (memorySession) {
    return memorySession;
  }
  if (typeof localStorage === 'undefined') {
    return null;
  }
  const saved = localStorage.getItem(SESSION_STORAGE_KEY);
  if (!saved) {
    return null;
  }
  try {
    const parsed = JSON.parse(saved) as Session;
    if (parsed && parsed.token && parsed.user) {
      memorySession = parsed;
      return parsed;
    }
  } catch {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  }
  return null;
}

export function saveStoredSession(session: Session): void {
  memorySession = session;
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  }
}

export function clearStoredSession(): void {
  memorySession = null;
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  }
}

function notifySessionUpdated(session: Session): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<Session>(SESSION_UPDATED_EVENT, { detail: session }));
  }
}

function notifySessionExpired(): void {
  clearStoredSession();
  void clearOidcState();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
  }
}

/**
 * Fetches the authenticated caller's resolved local profile from GET /api/v1/me.
 */
export async function fetchCurrentUser(): Promise<MeResponse> {
  return executeRequest<MeResponse>('GET', '/api/v1/me', undefined, false);
}

/**
 * Rotates an expired access token using either Authentik OIDC (when authProvider === 'oidc')
 * or the legacy /refresh endpoint during dual-auth transition.
 * Uses a single-flight lock so concurrent requests share a single refresh call.
 */
export async function refreshAccessToken(): Promise<Session | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async (): Promise<Session | null> => {
    const current = loadStoredSession();
    if (!current) {
      notifySessionExpired();
      return null;
    }

    if (current.authProvider === 'oidc') {
      try {
        const refreshed = await refreshOidcToken();
        if (!refreshed || !refreshed.accessToken) {
          notifySessionExpired();
          return null;
        }
        const updatedSession: Session = {
          token: refreshed.accessToken,
          refreshToken: refreshed.refreshToken || current.refreshToken,
          authProvider: 'oidc',
          user: current.user
        };
        saveStoredSession(updatedSession);
        notifySessionUpdated(updatedSession);
        logger.info('oidc_token_refreshed', 'Authentik OIDC access token refreshed automatically');
        return updatedSession;
      } catch (err) {
        logger.warn('oidc_token_refresh_failed', 'Automatic Authentik OIDC refresh failed', {
          reason: err instanceof Error ? err.message : String(err)
        });
        notifySessionExpired();
        return null;
      } finally {
        refreshInFlight = null;
      }
    }

    if (!current.refreshToken || isTokenExpired(current.refreshToken, 10)) {
      notifySessionExpired();
      return null;
    }

    const traceId = generateTraceId();
    try {
      const response = await fetch(`${BASE_URL}/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'X-Trace-ID': traceId
        },
        body: JSON.stringify({ refreshToken: current.refreshToken })
      });

      if (!response.ok) {
        notifySessionExpired();
        return null;
      }

      const data = (await response.json()) as { token?: string; refreshToken?: string };
      if (!data.token) {
        notifySessionExpired();
        return null;
      }

      const claims = parseJwt(data.token);
      const updatedSession: Session = {
        token: data.token,
        refreshToken: data.refreshToken || current.refreshToken,
        authProvider: 'legacy',
        user: claims ? buildUserFromClaims(claims) : current.user
      };

      saveStoredSession(updatedSession);
      notifySessionUpdated(updatedSession);
      logger.info('auth_token_refreshed', 'JWT access token refreshed automatically');
      return updatedSession;
    } catch (err) {
      logger.warn('auth_token_refresh_failed', 'Automatic JWT refresh failed', {
        reason: err instanceof Error ? err.message : String(err)
      });
      notifySessionExpired();
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

/**
 * Completes the Authentik OIDC PKCE callback, stores the bearer token, and hydrates
 * the local Ayurami user profile and role from GET /api/v1/me.
 */
export async function completeOidcSession(): Promise<Session> {
  const tokens = await completeOidcCallback();
  const provisionalSession: Session = {
    token: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    authProvider: 'oidc',
    user: {
      id: '0',
      name: 'Usuario',
      email: '',
      role: 'Cliente',
      status: 'Activo'
    }
  };
  saveStoredSession(provisionalSession);

  try {
    const me = await fetchCurrentUser();
    const hydratedSession: Session = {
      token: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      authProvider: 'oidc',
      user: buildUserFromMe(me)
    };
    saveStoredSession(hydratedSession);
    notifySessionUpdated(hydratedSession);
    return hydratedSession;
  } catch (err) {
    clearStoredSession();
    await clearOidcState();
    throw err;
  }
}

/**
 * Validates any persisted session (or completes an OIDC callback) at app startup,
 * rotating expired access tokens and hydrating /api/v1/me before dashboard views mount.
 */
export async function ensureValidSession(): Promise<Session | null> {
  if (isOidcCallbackUrl()) {
    return completeOidcSession();
  }

  let current = loadStoredSession();
  if (!current) {
    return null;
  }
  if (isTokenExpired(current.token, 30)) {
    current = await refreshAccessToken();
    if (!current) {
      return null;
    }
  }

  try {
    const me = await fetchCurrentUser();
    const hydrated: Session = {
      ...current,
      authProvider: me.authProvider === 'oidc' ? 'oidc' : (current.authProvider || 'legacy'),
      user: buildUserFromMe(me)
    };
    saveStoredSession(hydrated);
    return hydrated;
  } catch {
    return current;
  }
}

function getAuthHeader(): Record<string, string> {
  const current = loadStoredSession();
  if (current && current.token) {
    return { Authorization: `Bearer ${current.token}` };
  }
  return {};
}

async function parseErrorResponse(response: Response): Promise<string> {
  const text = await response.text();
  let errorMessage = `HTTP Error ${response.status}`;
  try {
    const parsed = JSON.parse(text) as { message?: string };
    if (parsed && parsed.message) {
      errorMessage = parsed.message;
    }
  } catch {
    if (text) {
      errorMessage = text.trim();
    }
  }
  return errorMessage;
}

async function parseSuccessResponse<T>(response: Response): Promise<T> {
  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    return (await response.json()) as T;
  }
  return {} as T;
}

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

async function executeRequest<T>(
  method: HttpMethod,
  path: string,
  body?: unknown,
  allowAuthRetry = true
): Promise<T> {
  const isAuthEndpoint = path === '/login' || path === '/refresh';

  if (!isAuthEndpoint && allowAuthRetry) {
    const current = loadStoredSession();
    if (current && isTokenExpired(current.token, 15)) {
      await refreshAccessToken();
    }
  }

  const traceId = generateTraceId();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Trace-ID': traceId,
    ...(!isAuthEndpoint ? getAuthHeader() : {})
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  try {
    const response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });

    if (response.status === 401 && !isAuthEndpoint) {
      if (allowAuthRetry) {
        const refreshed = await refreshAccessToken();
        if (refreshed) {
          return executeRequest<T>(method, path, body, false);
        }
      } else {
        notifySessionExpired();
      }
      throw new Error('Tu sesión expiró. Por favor inicia sesión nuevamente.');
    }

    if (!response.ok) {
      const errorMessage = await parseErrorResponse(response);
      throw new Error(errorMessage);
    }

    return await parseSuccessResponse<T>(response);
  } catch (err) {
    logger.error('api_request_failed', `${method} ${path} failed`, err, { path, method }, traceId);
    throw err;
  }
}

export const api = {
  get<T>(path: string): Promise<T> {
    return executeRequest<T>('GET', path);
  },

  post<T>(path: string, body: unknown): Promise<T> {
    return executeRequest<T>('POST', path, body);
  },

  put<T>(path: string, body: unknown): Promise<T> {
    return executeRequest<T>('PUT', path, body);
  },

  delete<T>(path: string): Promise<T> {
    return executeRequest<T>('DELETE', path);
  }
};

export interface SyncEmailReceiptsResponse {
  status: string;
  message: string;
  result: {
    fetched: number;
    imported: number;
    skipped: number;
    errors: number;
  };
}

export const emailReceiptsApi = {
  getRevenueSummary(from?: string, to?: string, interval?: string, autoSync = false): Promise<RevenueSummary> {
    const params = new URLSearchParams();
    if (from) params.append('from', from);
    if (to) params.append('to', to);
    if (interval) params.append('interval', interval);
    if (autoSync) params.append('auto_sync', 'true');
    const query = params.toString() ? `?${params.toString()}` : '';
    return api.get<RevenueSummary>(`/api/v1/email-receipts/summary${query}`);
  },

  getEmailReceipts(from?: string, to?: string): Promise<EmailReceipt[]> {
    const params = new URLSearchParams();
    if (from) params.append('from', from);
    if (to) params.append('to', to);
    const query = params.toString() ? `?${params.toString()}` : '';
    return api.get<EmailReceipt[]>(`/api/v1/email-receipts${query}`);
  },

  syncEmailReceipts(from?: string, to?: string): Promise<SyncEmailReceiptsResponse> {
    const payload: Record<string, string> = {};
    if (from) payload.from = from;
    if (to) payload.to = to;
    return api.post<SyncEmailReceiptsResponse>('/api/v1/email-receipts/sync', payload);
  }
};
