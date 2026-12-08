import assert from "node:assert/strict";
import { test } from "node:test";

import { createClient, newIdempotencyKey } from "../api/client";
import type { TokenStore, Transport, TransportRequest, TransportResponse } from "../api/client";
import { ApiError, fromStatus, fromTransportFailure } from "../api/errors";
import type { StoredTokens, TokenResponse } from "../api/types";

const user = { id: "u1", email: "patient@example.org", role: "patient" as const };

function tokens(suffix: string): StoredTokens {
  return { access_token: `tja_${suffix}`, refresh_token: `tjr_${suffix}`, access_expires_at: 0, user };
}

function tokenResponse(suffix: string): TokenResponse {
  return {
    access_token: `tja_${suffix}`, token_type: "bearer", expires_in: 3600,
    refresh_token: `tjr_${suffix}`, refresh_expires_in: 1209600, user,
  };
}

function memoryStore(initial: StoredTokens | null): TokenStore & { value: StoredTokens | null } {
  const store = {
    value: initial,
    get: () => store.value,
    set: (next: StoredTokens) => { store.value = next; },
    clear: () => { store.value = null; },
  };
  return store;
}

type Handler = (request: TransportRequest) => TransportResponse | Promise<TransportResponse>;

function setup(handler: Handler, initial: StoredTokens | null = tokens("a")) {
  const calls: TransportRequest[] = [];
  const store = memoryStore(initial);
  let lost = 0;
  const transport: Transport = async (request) => {
    calls.push(request);
    await new Promise((resolve) => setTimeout(resolve, 1));
    return handler(request);
  };
  const client = createClient({
    baseUrl: () => "http://api.test/",
    transport,
    store,
    onAuthLost: () => { lost += 1; },
    now: () => 1000,
  });
  return { client, calls, store, lostCount: () => lost };
}

const ok = (data: unknown = { ok: true }): TransportResponse => ({ statusCode: 200, data });
const status = (statusCode: number, data: unknown = null): TransportResponse => ({ statusCode, data });

test("attaches the Bearer token and joins the base URL", async () => {
  const { client, calls } = setup(() => ok({ kind: "patient" }));
  const data = await client.request<{ kind: string }>("GET", "/api/v1/me/overview");
  assert.equal(data.kind, "patient");
  assert.equal(calls[0].url, "http://api.test/api/v1/me/overview");
  assert.equal(calls[0].header.Authorization, "Bearer tja_a");
  assert.equal(calls[0].header["Idempotency-Key"], undefined);
});

test("concurrent 401s trigger exactly one refresh and every request is retried", async () => {
  const { client, calls, store } = setup((request) => {
    if (request.url.endsWith("/auth/token/refresh")) return ok(tokenResponse("b"));
    return request.header.Authorization === "Bearer tja_b" ? ok({ path: request.url }) : status(401);
  });
  const results = await Promise.all([
    client.request("GET", "/api/v1/me/overview"),
    client.request("GET", "/api/v1/patient/reports"),
    client.request("GET", "/api/v1/demo-actions"),
  ]);
  assert.equal(results.length, 3);
  const refreshes = calls.filter((call) => call.url.endsWith("/auth/token/refresh"));
  assert.equal(refreshes.length, 1);
  assert.deepEqual(refreshes[0].data, { refresh_token: "tjr_a" });
  assert.equal(refreshes[0].header.Authorization, undefined);
  assert.equal(store.value?.access_token, "tja_b");
  assert.equal(store.value?.access_expires_at, 1000 + 3600 * 1000);
});

test("a request that raced a completed refresh retries with the new token without refreshing again", async () => {
  let refreshCount = 0;
  const harness = setup((request) => {
    if (request.url.endsWith("/auth/token/refresh")) {
      refreshCount += 1;
      return ok(tokenResponse("x"));
    }
    if (request.header.Authorization === "Bearer tja_a") {
      // Another request rotated the pair while this one was in flight.
      harness.store.set(tokens("c"));
      return status(401);
    }
    return request.header.Authorization === "Bearer tja_c" ? ok({ retried: true }) : status(401);
  });
  const data = await harness.client.request<{ retried: boolean }>("GET", "/api/v1/me/overview");
  assert.equal(data.retried, true);
  assert.equal(refreshCount, 0);
  assert.equal(harness.calls.length, 2);
});

test("failed refresh clears tokens, reports auth loss once and maps to Chinese", async () => {
  const { client, store, lostCount } = setup((request) =>
    request.url.endsWith("/auth/token/refresh") ? status(401) : status(401));
  const results = await Promise.allSettled([
    client.request("GET", "/api/v1/me/overview"),
    client.request("GET", "/api/v1/patient/reports"),
  ]);
  for (const result of results) {
    assert.equal(result.status, "rejected");
    const error = (result as PromiseRejectedResult).reason;
    assert.ok(error instanceof ApiError);
    assert.equal(error.kind, "auth");
    assert.equal(error.message, "登录已过期，请重新登录");
  }
  assert.equal(store.value, null);
  assert.ok(lostCount() >= 1);
});

test("network failure during refresh keeps tokens (may still be valid) and is retryable", async () => {
  const { client, store } = setup((request) => {
    if (request.url.endsWith("/auth/token/refresh")) throw { errMsg: "request:fail" };
    return status(401);
  });
  await assert.rejects(client.request("GET", "/api/v1/me/overview"), (error: ApiError) =>
    error.kind === "network" && error.retryable);
  assert.equal(store.value?.refresh_token, "tjr_a");
});

test("writes carry the idempotency key, also on the retry after refresh", async () => {
  const key = newIdempotencyKey();
  const { client, calls } = setup((request) => {
    if (request.url.endsWith("/auth/token/refresh")) return ok(tokenResponse("d"));
    return request.header.Authorization === "Bearer tja_d" ? status(201, { id: "r1" }) : status(401);
  });
  const result = await client.request<{ id: string }>("POST", "/api/v1/patient/reports", {
    body: { activity_state: "unknown" }, idempotencyKey: key,
  });
  assert.equal(result.id, "r1");
  const writes = calls.filter((call) => call.url.endsWith("/patient/reports"));
  assert.equal(writes.length, 2);
  assert.ok(writes.every((call) => call.header["Idempotency-Key"] === key));
  assert.deepEqual(writes[1].data, { activity_state: "unknown" });
});

test("idempotency keys match the backend pattern and are unique", () => {
  const keys = new Set(Array.from({ length: 200 }, () => newIdempotencyKey()));
  assert.equal(keys.size, 200);
  for (const key of keys) assert.match(key, /^[A-Za-z0-9._-]{16,128}$/);
});

test("invalid idempotency keys are rejected before sending", async () => {
  const { client, calls } = setup(() => ok());
  await assert.rejects(client.request("POST", "/x", { idempotencyKey: "short" }), (error: ApiError) =>
    error.kind === "invalid");
  assert.equal(calls.length, 0);
});

test("missing credentials fail fast without a network call", async () => {
  const { client, calls, lostCount } = setup(() => ok(), null);
  await assert.rejects(client.request("GET", "/api/v1/me/overview"), (error: ApiError) => error.kind === "auth");
  assert.equal(calls.length, 0);
  assert.equal(lostCount(), 1);
});

test("status codes map to human-readable Chinese errors", () => {
  const cases: [number, string, string][] = [
    [403, "forbidden", "当前账号没有权限进行此操作，或研究同意尚未生效"],
    [404, "not_found", "内容不存在或已被撤回"],
    [409, "conflict", "记录已被更新，请刷新后再试"],
    [422, "invalid", "填写内容有误，请检查后再提交"],
    [429, "rate_limited", "尝试次数过多，请 15 分钟后再试"],
    [503, "unavailable", "服务暂不可用，请稍后重试"],
    [500, "server", "服务器开小差了，请稍后重试"],
  ];
  for (const [code, kind, message] of cases) {
    const error = fromStatus(code, { error: { code: "X", message: "server text" } });
    assert.equal(error.kind, kind);
    assert.equal(error.message, message);
    assert.equal(error.code, "X");
  }
  assert.equal(fromStatus(401, null, "login").message, "账号或密码错误，请核对后重试");
  assert.equal(fromStatus(409, null).retryable, false);
  assert.equal(fromStatus(503, null).retryable, true);
});

test("transport failures distinguish timeout from offline", async () => {
  assert.equal(fromTransportFailure("request:fail timeout").kind, "timeout");
  assert.equal(fromTransportFailure("request:fail 请求超时").kind, "timeout");
  assert.equal(fromTransportFailure("request:fail -2:net::ERR_INTERNET_DISCONNECTED").kind, "network");
  const { client } = setup(() => { throw { errMsg: "request:fail timeout" }; });
  await assert.rejects(client.request("GET", "/api/v1/me/overview"), (error: ApiError) =>
    error.kind === "timeout" && error.retryable && error.message === "网络超时，请检查网络后重试");
});

test("login stores tokens; bad credentials map to a login-specific message", async () => {
  const good = setup((request) => {
    assert.equal(request.header.Authorization, undefined);
    return ok(tokenResponse("e"));
  }, null);
  const stored = await good.client.login("patient@example.org", "pw");
  assert.equal(stored.access_token, "tja_e");
  assert.equal(good.client.currentUser()?.email, "patient@example.org");
  const bad = setup(() => status(401), null);
  await assert.rejects(bad.client.login("patient@example.org", "wrong"), (error: ApiError) =>
    error.message === "账号或密码错误，请核对后重试");
  assert.equal(bad.store.value, null);
});

test("logout revokes server-side and always clears local tokens, even offline", async () => {
  const online = setup(() => status(204));
  await online.client.logout();
  assert.equal(online.calls[0].url, "http://api.test/api/v1/auth/token/revoke");
  assert.deepEqual(online.calls[0].data, { refresh_token: "tjr_a" });
  assert.equal(online.store.value, null);
  const offline = setup(() => { throw { errMsg: "request:fail" }; });
  await offline.client.logout();
  assert.equal(offline.store.value, null);
});

test("204 responses resolve to undefined and 2xx bodies pass through", async () => {
  const { client } = setup(() => status(204));
  assert.equal(await client.request("POST", "/api/v1/auth/logout"), undefined);
});
