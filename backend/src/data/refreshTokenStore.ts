import { sessionStorageContext } from './storage';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const GLOBAL_SESSION_KEY = '__global__';

interface SessionTokenState {
  consumed: Map<string, { consumedAt: number; expiresAt: number }>;
  revokedFamilies: Map<string, number>;
}

/**
 * Denylist behind refresh-token rotation. A consumed token's `jti` is remembered
 * until it would have expired anyway, and a family is revoked when a stolen or
 * replayed token is detected, or on logout.
 *
 * Scoped by `sessionStorageContext` so parallel test sessions (`x-test-session-id`)
 * do not wipe each other's refresh-token state on reset.
 *
 * Held in memory on purpose: a restart forgets it, so consumed tokens become
 * usable again until they expire. Persist it before relying on it in production.
 */
class RefreshTokenStore {
  private sessions = new Map<string, SessionTokenState>();

  private getSessionKey(explicitSessionId?: string): string {
    return explicitSessionId ?? sessionStorageContext.getStore()?.sessionId ?? GLOBAL_SESSION_KEY;
  }

  private getState(explicitSessionId?: string): SessionTokenState {
    const key = this.getSessionKey(explicitSessionId);
    let state = this.sessions.get(key);
    if (!state) {
      state = {
        consumed: new Map(),
        revokedFamilies: new Map(),
      };
      this.sessions.set(key, state);
    }
    return state;
  }

  public getConsumedAt(jti: string): number | undefined {
    return this.getState().consumed.get(jti)?.consumedAt;
  }

  public consume(jti: string, expiresAt: number): void {
    const state = this.getState();
    this.pruneState(state);
    state.consumed.set(jti, { consumedAt: Date.now(), expiresAt });
  }

  public isFamilyRevoked(family: string): boolean {
    return this.getState().revokedFamilies.has(family);
  }

  /** Every token issued in the family before now expires within the refresh lifetime. */
  public revokeFamily(family: string): void {
    const state = this.getState();
    this.pruneState(state);
    state.revokedFamilies.set(family, Date.now() + THIRTY_DAYS_MS);
  }

  public reset(explicitSessionId?: string): void {
    const key = this.getSessionKey(explicitSessionId);
    const state = this.sessions.get(key);
    if (state) {
      state.consumed.clear();
      state.revokedFamilies.clear();
    }
  }

  public deleteSession(sessionId: string): void {
    this.sessions.delete(sessionId);
  }

  private pruneState(state: SessionTokenState): void {
    const now = Date.now();
    for (const [jti, entry] of state.consumed) {
      if (entry.expiresAt <= now) state.consumed.delete(jti);
    }
    for (const [family, expiresAt] of state.revokedFamilies) {
      if (expiresAt <= now) state.revokedFamilies.delete(family);
    }
  }
}

export const refreshTokenStore = new RefreshTokenStore();
