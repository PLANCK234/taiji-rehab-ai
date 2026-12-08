/**
 * Platform-neutral API client: Bearer interceptor, single-flight refresh on 401,
 * idempotency keys on writes and Chinese error mapping. `wx` is injected through
 * `Transport`/`TokenStore` so the logic is unit-testable under Node (see tests/).
 */

import { ApiError, fromStatus, fromTransportFailure } from "./errors";
import type { ErrorContext } from "./errors";
import type { StoredTokens, TokenResponse } from "./types";

export type Method = "GET" | "POST" | "PUT" | "DELETE";

export interface TransportRequest {
  url: string;
  method: Method;
  header: Record<string, string>;
  data?: unknown;
  timeout: number;
}

export interface TransportResponse {
  statusCode: number;
  data: unknown;
}

/** Resolves for every HTTP status; rejects only for transport failure (`{ errMsg }`). */
export type Transport = (request: TransportRequest) => Promise<TransportResponse>;

export interface TokenStore {
  get(): StoredTokens | null;
  set(tokens: StoredTokens): void;
  clear(): void;
}

export interface ClientOptions {
  baseUrl: () => string;
  transport: Transport;
  store: TokenStore;
  timeoutMs?: number;
  /** Called once whenever stored credentials become unusable (expired refresh, revoked). */
  onAuthLost?: () => void;
  now?: () => number;
}

export interface RequestOptions {
  body?: unknown;
  /** Required by the backend for create-type writes; reuse the same key when retrying. */
  idempotencyKey?: string;
  auth?: boolean;
  context?: ErrorContext;
}

const IDEMPOTENCY_PATTERN = /^[A-Za-z0-9._-]{16,128}$/;

/** Unique per user action; matches the backend `Idempotency-Key` pattern (16–128 chars). */
export function newIdempotencyKey(random: () => number = Math.random, now: () => number = Date.now): string {
  let suffix = "";
  for (let index = 0; index < 20; index += 1) {
    suffix += Math.floor(random() * 36).toString(36);
  }
  return `mp-${now().toString(36)}-${suffix}`;
}

export function toStoredTokens(response: TokenResponse, now: number): StoredTokens {
  return {
    access_token: response.access_token,
    refresh_token: response.refresh_token,
    access_expires_at: now + response.expires_in * 1000,
    user: response.user,
  };
}

export function createClient(options: ClientOptions) {
  const timeout = options.timeoutMs ?? 15000;
  const now = options.now ?? Date.now;
  let refreshing: Promise<boolean> | null = null;

  function authLost(): void {
    options.store.clear();
    options.onAuthLost?.();
  }

  async function send(
    method: Method,
    path: string,
    body: unknown,
    accessToken: string | null,
    idempotencyKey: string | undefined,
  ): Promise<TransportResponse> {
    const header: Record<string, string> = { "Content-Type": "application/json" };
    if (accessToken) header.Authorization = `Bearer ${accessToken}`;
    if (idempotencyKey) header["Idempotency-Key"] = idempotencyKey;
    try {
      return await options.transport({
        url: options.baseUrl().replace(/\/$/, "") + path,
        method,
        header,
        data: body,
        timeout,
      });
    } catch (failure) {
      throw fromTransportFailure((failure as { errMsg?: string } | null)?.errMsg);
    }
  }

  async function doRefresh(): Promise<boolean> {
    const tokens = options.store.get();
    if (!tokens) return false;
    // Network errors propagate without clearing tokens: the refresh token may still be valid.
    const response = await send(
      "POST", "/api/v1/auth/token/refresh", { refresh_token: tokens.refresh_token }, null, undefined,
    );
    if (response.statusCode === 200) {
      options.store.set(toStoredTokens(response.data as TokenResponse, now()));
      return true;
    }
    if (response.statusCode === 401) return false;
    throw fromStatus(response.statusCode, response.data);
  }

  /** Concurrent 401s share one refresh call: a rotated refresh token must never be replayed. */
  function refresh(): Promise<boolean> {
    if (!refreshing) {
      refreshing = doRefresh().finally(() => {
        refreshing = null;
      });
    }
    return refreshing;
  }

  async function request<T>(method: Method, path: string, request: RequestOptions = {}): Promise<T> {
    const auth = request.auth ?? true;
    if (request.idempotencyKey !== undefined && !IDEMPOTENCY_PATTERN.test(request.idempotencyKey)) {
      throw new ApiError("invalid", "请求标识无效，请重新提交", null, null);
    }
    const used = auth ? options.store.get() : null;
    if (auth && !used) {
      authLost();
      throw fromStatus(401, null);
    }
    let response = await send(method, path, request.body, used?.access_token ?? null, request.idempotencyKey);
    if (response.statusCode === 401 && auth && used) {
      const current = options.store.get();
      // Another request may already have rotated the pair while this one was in flight.
      const renewed = current !== null && current.access_token !== used.access_token
        ? true
        : await refresh();
      const latest = options.store.get();
      if (!renewed || !latest) {
        authLost();
        throw fromStatus(401, response.data);
      }
      response = await send(method, path, request.body, latest.access_token, request.idempotencyKey);
      if (response.statusCode === 401) {
        authLost();
        throw fromStatus(401, response.data);
      }
    }
    if (response.statusCode >= 200 && response.statusCode < 300) {
      return (response.statusCode === 204 ? undefined : response.data) as T;
    }
    throw fromStatus(response.statusCode, response.data, request.context);
  }

  async function login(email: string, password: string): Promise<StoredTokens> {
    const response = await send("POST", "/api/v1/auth/token", { email, password }, null, undefined);
    if (response.statusCode !== 200) throw fromStatus(response.statusCode, response.data, "login");
    const tokens = toStoredTokens(response.data as TokenResponse, now());
    options.store.set(tokens);
    return tokens;
  }

  /** Server revocation is best effort; local credentials are always cleared. */
  async function logout(): Promise<void> {
    const tokens = options.store.get();
    try {
      if (tokens) {
        await send("POST", "/api/v1/auth/token/revoke", { refresh_token: tokens.refresh_token }, null, undefined);
      }
    } catch {
      // Offline logout still signs the device out; the refresh token expires server-side.
    } finally {
      options.store.clear();
    }
  }

  return {
    request,
    login,
    logout,
    refresh,
    currentUser: () => options.store.get()?.user ?? null,
  };
}

export type ApiClient = ReturnType<typeof createClient>;
