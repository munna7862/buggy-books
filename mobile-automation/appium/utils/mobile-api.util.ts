import { API_ROUTES, type ApiRoute, buildPath } from '@buggybooks/contracts';
import type { ChaosConfig } from '@buggybooks/types';

const DEFAULT_BACKEND_URL = 'http://127.0.0.1:4000';

/**
 * HTTP helper for Appium E2E test setup and chaos configuration.
 * All endpoints come from `@buggybooks/contracts` — never string literals.
 */
export class MobileApiUtil {
  private readonly baseUrl: string;

  constructor(baseUrl: string = process.env.BACKEND_URL ?? DEFAULT_BACKEND_URL) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  private async request<T>(route: ApiRoute, body?: unknown, params?: Record<string, string>): Promise<T> {
    const url = `${this.baseUrl}${buildPath(route.path, params)}`;
    const response = await fetch(url, {
      method: route.method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        'x-bypass-rate-limit': 'true',
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new Error(`MobileApiUtil ${route.method} ${route.path} failed (${response.status}): ${errorText}`);
    }

    const text = await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  /** Resets seeded backend state (users, books, cart, orders, chaos config). */
  public async resetBackend(): Promise<void> {
    await this.request<unknown>(API_ROUTES.testReset, {});
  }

  /** Updates runtime chaos flags via `API_ROUTES.updateTestConfig`. */
  public async setChaosConfig(config: Partial<ChaosConfig>): Promise<ChaosConfig> {
    const result = await this.request<{ config?: ChaosConfig } & ChaosConfig>(API_ROUTES.updateTestConfig, config);
    return result.config ?? result;
  }

  /** Reads the current backend chaos configuration. */
  public async getChaosConfig(): Promise<ChaosConfig> {
    return this.request<ChaosConfig>(API_ROUTES.testConfig);
  }
}
