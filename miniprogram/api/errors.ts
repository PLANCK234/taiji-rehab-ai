/** Human-readable Chinese error mapping for every failure the client can surface. */

export type ErrorKind =
  | "network"
  | "timeout"
  | "auth"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "invalid"
  | "rate_limited"
  | "unavailable"
  | "server"
  | "unknown";

export type ErrorContext = "login" | "default";

export class ApiError extends Error {
  readonly kind: ErrorKind;
  readonly status: number | null;
  readonly code: string | null;
  /** True when repeating the same request (with the same idempotency key) is safe and useful. */
  readonly retryable: boolean;

  constructor(kind: ErrorKind, message: string, status: number | null, code: string | null) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
    this.code = code;
    this.retryable = kind === "network" || kind === "timeout" || kind === "unavailable"
      || kind === "server" || kind === "rate_limited";
  }
}

function serverCode(body: unknown): string | null {
  if (body && typeof body === "object" && "error" in body) {
    const error = (body as { error?: { code?: unknown } }).error;
    if (error && typeof error.code === "string") return error.code;
  }
  return null;
}

export function fromStatus(status: number, body: unknown, context: ErrorContext = "default"): ApiError {
  const code = serverCode(body);
  if (status === 401) {
    return context === "login"
      ? new ApiError("auth", "账号或密码错误，请核对后重试", status, code)
      : new ApiError("auth", "登录已过期，请重新登录", status, code);
  }
  if (status === 403) return new ApiError("forbidden", "当前账号没有权限进行此操作，或研究同意尚未生效", status, code);
  if (status === 404) return new ApiError("not_found", "内容不存在或已被撤回", status, code);
  if (status === 409) return new ApiError("conflict", "记录已被更新，请刷新后再试", status, code);
  if (status === 400 || status === 422) return new ApiError("invalid", "填写内容有误，请检查后再提交", status, code);
  if (status === 429) return new ApiError("rate_limited", "尝试次数过多，请 15 分钟后再试", status, code);
  if (status === 503) return new ApiError("unavailable", "服务暂不可用，请稍后重试", status, code);
  if (status >= 500) return new ApiError("server", "服务器开小差了，请稍后重试", status, code);
  return new ApiError("unknown", `请求未完成（${status}），请稍后重试`, status, code);
}

export function fromTransportFailure(errMsg: string | undefined): ApiError {
  const text = (errMsg ?? "").toLowerCase();
  if (text.includes("timeout") || text.includes("超时")) {
    return new ApiError("timeout", "网络超时，请检查网络后重试", null, null);
  }
  return new ApiError("network", "网络连接失败，请检查网络后重试", null, null);
}

export function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return "操作未完成，请稍后重试";
}
