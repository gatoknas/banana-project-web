import type { JwtClaims, MeResponse, User } from '../types';

/**
 * Decodes a JWT payload segment without external runtime dependencies.
 */
export function parseJwt(token: string): JwtClaims | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) {
      return null;
    }
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const jsonPayload = decodeURIComponent(
      atob(padded)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload) as JwtClaims;
  } catch {
    return null;
  }
}

/**
 * Checks whether a JWT is missing, malformed, or expired (within an optional clock-skew buffer).
 */
export function isTokenExpired(token?: string | null, skewSeconds = 30): boolean {
  if (!token) {
    return true;
  }
  const claims = parseJwt(token);
  if (!claims) {
    return true;
  }
  if (typeof claims.exp !== 'number') {
    return false;
  }
  const nowMs = Date.now();
  const expMs = claims.exp * 1000;
  return expMs <= nowMs + skewSeconds * 1000;
}

/**
 * Maps backend JWT claims into the frontend User display model.
 */
export function buildUserFromClaims(claims: JwtClaims): User {
  let displayRole = 'Cliente';
  if (claims.role === 'ayurami-admin') {
    displayRole = 'Administrador';
  } else if (claims.role === 'ayurami-salesperson') {
    displayRole = 'Vendedor';
  }

  return {
    id: String(claims.id),
    name: claims.username === 'admin' ? 'Administrador Ayurami' : claims.username,
    email: claims.username.includes('@') ? claims.username : `${claims.username}@ayurami.com`,
    username: claims.username,
    role: displayRole,
    status: 'Activo',
    avatar: `https://api.dicebear.com/7.x/pixel-art/svg?seed=${claims.username}`
  };
}

/**
 * Maps the backend GET /api/v1/me response into the frontend User display model.
 */
export function buildUserFromMe(me: MeResponse): User {
  let displayRole = 'Cliente';
  if (me.role === 'ayurami-admin') {
    displayRole = 'Administrador';
  } else if (me.role === 'ayurami-salesperson') {
    displayRole = 'Vendedor';
  }

  return {
    id: String(me.id),
    name: me.fullName || me.username,
    email: me.email || (me.username.includes('@') ? me.username : `${me.username}@ayurami.com`),
    username: me.username,
    externalSub: me.externalSub || undefined,
    role: displayRole,
    status: me.isActive ? 'Activo' : 'Inactivo',
    avatar: `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(me.username)}`
  };
}
