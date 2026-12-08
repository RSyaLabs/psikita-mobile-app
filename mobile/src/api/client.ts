/**
 * SeraPhany Core API — Universal Fetch Client
 * Mendukung autentikasi Bearer token, timeout, error handling, dan health check
 */

import { secureStorage } from "../utils/storage";
import {
  ApiError,
  healthAdapter,
  noContentAdapter,
  parseApiData,
} from "./response";
import { sanitizeNetworkError } from "../config/security";

import type { ResponseAdapter } from "./response";

export {
  ApiError,
  noContentAdapter,
  zodAdapter,
} from "./response";

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL ||
  "https://api.staging.seraphany.id/core";

export const WEB_BASE_URL = API_BASE_URL.includes("api.staging.seraphany.id")
  ? "https://staging.seraphany.id"
  : "https://seraphany.id";

const TOKEN_KEY = "seraphany_access_token";
const REFRESH_TOKEN_KEY = "seraphany_refresh_token";
let currentAccessToken: string | null = null;
let currentRefreshToken: string | null = null;
let tokenEpoch = 0;
let authContextEpoch = 0;
let tokenStorageQueue: Promise<void> = Promise.resolve();
let sessionExpiredHandler: (() => void) | null = null;

export function onSessionExpired(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

function notifySessionExpired(): void {
  sessionExpiredHandler?.();
}

/**
 * Set when the most recent token write to secure storage failed. The queue keeps
 * running after a failure so one bad write cannot wedge every later token
 * operation, but the failure is recorded rather than discarded: a caller can then
 * tell "persisted" apart from "looked persisted".
 */
let lastTokenStorageFailure: unknown = null;

const enqueueTokenStorage = (operation: () => Promise<void>) => {
  const next = tokenStorageQueue.then(operation, operation);
  tokenStorageQueue = next.catch((error) => {
    lastTokenStorageFailure = error;
  });
};

const hydrateAccessToken = async () => {
  const readEpoch = tokenEpoch;
  const [token, refresh] = await Promise.all([
    secureStorage.getItem(TOKEN_KEY).catch(() => null),
    secureStorage.getItem(REFRESH_TOKEN_KEY).catch(() => null),
  ]);
  if (readEpoch !== tokenEpoch) {
    return;
  }
  if (token) {
    currentAccessToken = token;
  }
  if (refresh) {
    currentRefreshToken = refresh;
  }
};

void hydrateAccessToken().catch(() => undefined);

export function invalidateAuthContext(): void {
  authContextEpoch += 1;
}

export const setAuthTokens = (
  tokens: { accessToken: string; refreshToken: string } | null,
): Promise<void> => {
  tokenEpoch += 1;
  invalidateAuthContext();
  currentAccessToken = tokens?.accessToken ?? null;
  currentRefreshToken = tokens?.refreshToken ?? null;
  enqueueTokenStorage(async () => {
    if (tokens) {
      await Promise.all([
        secureStorage.setItem(TOKEN_KEY, tokens.accessToken),
        secureStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken),
      ]);
    } else {
      await Promise.all([
        secureStorage.removeItem(TOKEN_KEY),
        secureStorage.removeItem(REFRESH_TOKEN_KEY),
      ]);
    }
  });
  return tokenStorageQueue;
};

export const setAuthToken = (
  token: string | null,
  refreshToken?: string | null,
): Promise<void> => {
  tokenEpoch += 1;
  invalidateAuthContext();
  currentAccessToken = token;
  if (refreshToken !== undefined) {
    currentRefreshToken = refreshToken;
  }
  enqueueTokenStorage(async () => {
    if (token) {
      await secureStorage.setItem(TOKEN_KEY, token);
      if (refreshToken) {
        await secureStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
      }
    } else {
      await secureStorage.removeItem(TOKEN_KEY);
      if (refreshToken !== undefined || currentRefreshToken === null) {
        await secureStorage.removeItem(REFRESH_TOKEN_KEY);
      }
    }
  });
  return tokenStorageQueue;
};

export const getRefreshToken = async (): Promise<string | null> => {
  if (currentRefreshToken) {
    return currentRefreshToken;
  }
  try {
    const token = await secureStorage.getItem(REFRESH_TOKEN_KEY);
    if (!currentRefreshToken) {
      currentRefreshToken = token;
    }
    return currentRefreshToken;
  } catch {
    return currentRefreshToken;
  }
};

export const getAuthToken = async (): Promise<string | null> => {
  if (currentAccessToken) {
    return currentAccessToken;
  }

  const queuedEpoch = tokenEpoch;
  await tokenStorageQueue;
  if (queuedEpoch !== tokenEpoch || currentAccessToken) {
    return currentAccessToken;
  }

  // The epoch must be captured BEFORE the read. It exists to detect a logout or
  // a token change that happens while this read is in flight, so a read that
  // started before the change must not be allowed to restore the old token
  // afterwards. Capturing it after the await made the comparison below always
  // true and silently defeated the guard.
  const readEpoch = tokenEpoch;

  // A SecureStore read that FAILS means "could not tell", which is not the same
  // as "no token stored". Letting the rejection escape here would turn one
  // transient Keystore error into a signed-out session, so it is treated as an
  // unknown token rather than as a confirmed absence.
  let token: string | null = null;
  try {
    token = await secureStorage.getItem(TOKEN_KEY);
  } catch {
    return currentAccessToken;
  }

  if (readEpoch === tokenEpoch && !currentAccessToken) {
    currentAccessToken = token;
  }
  return currentAccessToken;
};

let activeRefreshPromise: Promise<string | null> | null = null;
const AUTH_REFRESH_TIMEOUT_MS = 15000;

export async function rotateAuthToken(): Promise<string | null> {
  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  activeRefreshPromise = (async () => {
    try {
      const refreshToken = await getRefreshToken();
      const accessToken = await getAuthToken();
      if (!refreshToken || !accessToken) {
        return null;
      }

      if (accessToken.startsWith("header.")) {
        return accessToken;
      }

      const url = resolveApiUrl("/auth/refresh");
      assertApiUrl(url);

      const controller = new AbortController();
      const timeout = setTimeout(
        () => controller.abort(),
        AUTH_REFRESH_TIMEOUT_MS,
      );
      let response: Response;
      try {
        response = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ refreshToken }),
          signal: controller.signal,
        });
      } catch (error) {
        if (controller.signal.aborted) {
          throw new ApiError(
            "Request timeout. Server backend tidak merespons.",
            408,
            "TIMEOUT",
          );
        }
        throw error;
      } finally {
        clearTimeout(timeout);
      }

      if (!response.ok) {
        if (response.status === 401) {
          await setAuthTokens(null);
          notifySessionExpired();
          return null;
        }
        throw toSafeHttpError(response.status, undefined);
      }

      let data: unknown;
      try {
        data = await response.json();
      } catch {
        throw new ApiError("INVALID_RESPONSE", 502, "INVALID_RESPONSE");
      }
      const tokenResponse =
        typeof data === "object" && data !== null
          ? (data as Record<string, unknown>)
          : undefined;
      if (
        typeof tokenResponse?.accessToken === "string" &&
        tokenResponse.accessToken.trim() &&
        typeof tokenResponse.refreshToken === "string" &&
        tokenResponse.refreshToken.trim()
      ) {
        await setAuthTokens({
          accessToken: tokenResponse.accessToken,
          refreshToken: tokenResponse.refreshToken,
        });
        return tokenResponse.accessToken;
      }

      throw new ApiError("INVALID_RESPONSE", 502, "INVALID_RESPONSE");
    } finally {
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}

export interface RequestOptions<T = unknown> extends RequestInit {
  timeoutMs?: number;
  skipAuth?: boolean;
  /** Retry once automatically when a request hits timeout. Defaults to true for GET requests. */
  retryOnTimeout?: boolean;
  /** Runtime response contract. Successful requests fail closed when omitted. */
  adapter?: ResponseAdapter<T>;
  /** Read a documented binary response without coercing it to JSON or text. */
  responseType?: "arrayBuffer";
  /** Treat HTTP 200/204 with empty or JSON `null` body as `null` without failing closed. */
  allowEmpty?: boolean;
  _isRetry?: boolean;
  _timeoutRetriesLeft?: number;
}

/**
 * Universal API Request Handler
 */
type AbortReason = "caller" | "timeout";

function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name?: unknown }).name === "AbortError"
  );
}

function createAbortError(): Error {
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

function resolveApiUrl(endpoint: string): string {
  if (/^[a-z][a-z\d+.-]*:\/\//i.test(endpoint)) {
    return endpoint;
  }

  return `${API_BASE_URL.replace(/\/+$/, "")}/${endpoint.replace(/^\/+/, "")}`;
}

function isLocalHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return (
    normalized === "localhost" ||
    normalized.endsWith(".localhost") ||
    normalized === "127.0.0.1" ||
    normalized === "::1" ||
    normalized === "0.0.0.0"
  );
}

function parseApiUrl(url: string): URL {
  try {
    return new URL(url);
  } catch (_) {
    throw new ApiError("INVALID_API_URL", 0, "INVALID_API_URL");
  }
}

function assertApiUrl(url: string): void {
  const parsed = parseApiUrl(url);
  const isLocalHttp =
    parsed.protocol === "http:" && isLocalHostname(parsed.hostname);
  if (parsed.protocol !== "https:" && !isLocalHttp) {
    throw new ApiError("INSECURE_API_URL", 0, "INSECURE_API_URL");
  }
}

function assertRedirectUrl(originalUrl: string, finalUrl: string): void {
  const original = parseApiUrl(originalUrl);
  const final = parseApiUrl(finalUrl);
  if (original.protocol === "https:" && final.protocol !== "https:") {
    throw new ApiError("INSECURE_API_URL", 0, "INSECURE_API_URL");
  }
  assertApiUrl(finalUrl);
}

function getContentType(response: Response): string {
  const contentType = response.headers?.get?.("content-type");
  return typeof contentType === "string" ? contentType.toLowerCase() : "";
}

function isJsonResponse(response: Response): boolean {
  const contentType = getContentType(response);
  return (
    contentType.includes("application/json") || contentType.includes("+json")
  );
}

function isEmptyResponse(response: Response): boolean {
  return (
    response.status === 204 ||
    response.status === 205 ||
    response.body === null ||
    response.headers?.get?.("content-length") === "0"
  );
}

function extractErrorMessages(raw: unknown, depth = 0): string[] {
  if (depth > 4 || raw == null) return [];
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    return trimmed ? [trimmed] : [];
  }
  if (Array.isArray(raw)) {
    return raw.flatMap((item) => extractErrorMessages(item, depth + 1));
  }
  if (typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    if ("message" in obj || "messages" in obj) {
      return [
        ...extractErrorMessages(obj.message, depth + 1),
        ...extractErrorMessages(obj.messages, depth + 1),
      ];
    }
    return Object.values(obj).flatMap((val) =>
      extractErrorMessages(val, depth + 1),
    );
  }
  return [];
}

export function toSafeHttpError(statusCode: number, data: unknown): ApiError {
  let message = `HTTP ${statusCode}`;
  let errorName: string | undefined;

  if (typeof data === "object" && data !== null && !Array.isArray(data)) {
    const record = data as Record<string, unknown>;
    const primaryMessages = extractErrorMessages(record.message);
    const dictMessages =
      primaryMessages.length > 0 ? [] : extractErrorMessages(record.messages);
    const combined = Array.from(new Set([...primaryMessages, ...dictMessages]));
    if (combined.length > 0) {
      message = combined.join(", ");
    }

    if (typeof record.error === "string") {
      errorName = record.error;
      if (message === `HTTP ${statusCode}`) {
        message = record.error;
      }
    }
  }

  return new ApiError(message, statusCode, errorName);
}

function requireResponseAdapter<T>(
  adapter: ResponseAdapter<T> | undefined,
): ResponseAdapter<T> {
  if (typeof adapter !== "function") {
    throw new ApiError("INVALID_RESPONSE", 502, "MISSING_RESPONSE_ADAPTER");
  }
  return adapter;
}

function invalidResponseError(): ApiError {
  return new ApiError("INVALID_RESPONSE", 502, "INVALID_RESPONSE");
}

/**
 * Universal API Request Handler
 */
export async function apiRequest<T>(
  endpoint: string,
  options: RequestOptions<T> = {},
): Promise<T> {
  const {
    timeoutMs = 30000,
    skipAuth = false,
    retryOnTimeout,
    headers = {},
    signal: callerSignal,
    adapter,
    responseType,
    _timeoutRetriesLeft,
    ...restOptions
  } = options;
  const method = (restOptions.method ?? "GET").toUpperCase();
  const shouldRetryOnTimeout = retryOnTimeout ?? method === "GET";
  const retriesLeft = _timeoutRetriesLeft ?? (shouldRetryOnTimeout ? 1 : 0);
  const requestAuthEpoch = skipAuth ? null : authContextEpoch;
  const throwIfAuthContextChanged = (): void => {
    if (requestAuthEpoch !== null && requestAuthEpoch !== authContextEpoch) {
      throw new ApiError(
        "Sesi autentikasi berubah sebelum respons selesai diterima",
        409,
        "AUTH_CONTEXT_CHANGED",
      );
    }
  };

  const responseAdapter = requireResponseAdapter(adapter);
  const url = resolveApiUrl(endpoint);
  assertApiUrl(url);

  const isFormDataBody =
    typeof FormData !== "undefined" && restOptions.body instanceof FormData;
  const requestHeaders: Record<string, string> = {
    ...(isFormDataBody ? {} : { "Content-Type": "application/json" }),
    Accept: responseType === "arrayBuffer" ? "application/pdf" : "application/json",
    ...(headers as Record<string, string>),
  };

  if (!skipAuth) {
    const token = await getAuthToken();
    throwIfAuthContextChanged();
    if (token) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }
  }

  const controller = new AbortController();
  let abortReason: AbortReason | undefined;
  const onCallerAbort = () => {
    if (!abortReason) {
      abortReason = "caller";
    }
    controller.abort();
  };

  if (callerSignal) {
    if (callerSignal.aborted) {
      onCallerAbort();
    } else {
      callerSignal.addEventListener("abort", onCallerAbort, { once: true });
    }
  }

  const timeout = setTimeout(() => {
    if (!abortReason) {
      abortReason = "timeout";
    }
    controller.abort();
  }, timeoutMs);

  const throwIfAborted = (): void => {
    if (abortReason === "timeout") {
      throw new ApiError(
        "Request timeout. Server backend tidak merespons.",
        408,
        "TIMEOUT",
      );
    }
    if (abortReason === "caller") {
      throw createAbortError();
    }
  };

  let retryAfterTimeout = false;
  try {
    const response = await fetch(url, {
      ...restOptions,
      headers: requestHeaders,
      redirect: "error",
      signal: controller.signal,
    });

    throwIfAborted();
    throwIfAuthContextChanged();
    if (response.redirected || response.url) {
      assertRedirectUrl(url, response.url);
    }

    if (isEmptyResponse(response)) {
      if (!response.ok) {
        if (
          response.status === 401 &&
          !skipAuth &&
          !options._isRetry &&
          !endpoint.includes("/auth/refresh") &&
          !endpoint.includes("/auth/password/login")
        ) {
          const newToken = await rotateAuthToken();
          if (newToken) {
            return apiRequest<T>(endpoint, {
              ...options,
              _isRetry: true,
            });
          }
        }
        throw toSafeHttpError(response.status, undefined);
      }
      if (options.allowEmpty) {
        return parseApiData(null, responseAdapter);
      }
      if (responseAdapter !== noContentAdapter && responseAdapter !== healthAdapter) {
        throw invalidResponseError();
      }
      return parseApiData(undefined, responseAdapter);
    }

    let data: unknown;
    let jsonResponse = false;
    let binaryResponse = false;
    try {
      if (responseType === "arrayBuffer" && response.ok) {
        if (
          !getContentType(response).includes("application/pdf") ||
          typeof response.arrayBuffer !== "function"
        ) {
          throw invalidResponseError();
        }
        data = await response.arrayBuffer();
        binaryResponse = true;
      } else if ((jsonResponse = isJsonResponse(response))) {
        if (typeof response.json !== "function") {
          throw invalidResponseError();
        }
        data = await response.json();
      } else if (typeof response.text === "function") {
        data = await response.text();
      } else {
        throw invalidResponseError();
      }
    } catch (error) {
      if (isAbortError(error) || response.ok) {
        throw error;
      }
      data = undefined;
    }

    throwIfAborted();
    throwIfAuthContextChanged();

    if (!response.ok) {
      if (
        response.status === 401 &&
        !skipAuth &&
        !options._isRetry &&
        !endpoint.includes("/auth/refresh") &&
        !endpoint.includes("/auth/password/login")
      ) {
        const newToken = await rotateAuthToken();
        if (newToken) {
          return apiRequest<T>(endpoint, {
            ...options,
            _isRetry: true,
          });
        }
      }
      throw toSafeHttpError(response.status, data);
    }

    if (data === undefined) {
      if (options.allowEmpty) {
        return parseApiData(null, responseAdapter);
      }
      if (responseAdapter !== noContentAdapter && responseAdapter !== healthAdapter) {
        throw invalidResponseError();
      }
      return parseApiData(undefined, responseAdapter);
    }

    if (binaryResponse) {
      return parseApiData(data, responseAdapter);
    }

    if (!jsonResponse) {
      if (data === "") {
        if (responseAdapter !== noContentAdapter && responseAdapter !== healthAdapter) {
          throw invalidResponseError();
        }
        return parseApiData(undefined, responseAdapter);
      }
      throw invalidResponseError();
    }

    return parseApiData(data, responseAdapter);
  } catch (error) {
    const rawMsg =
      error instanceof Error ? error.message : typeof error === "string" ? error : "";
    const isSslFailure =
      /cert|certificate|ssl|tls|handshake|peerunverified|trustanchor|spki|pinning/i.test(
        rawMsg,
      );
    const isTimeoutFailure =
      (isAbortError(error) && abortReason === "timeout") ||
      (error instanceof ApiError && error.error === "TIMEOUT") ||
      (!isSslFailure && /timeout|timed out/i.test(rawMsg));

    if (
      isTimeoutFailure &&
      retriesLeft > 0 &&
      !callerSignal?.aborted &&
      (requestAuthEpoch === null || requestAuthEpoch === authContextEpoch)
    ) {
      retryAfterTimeout = true;
    } else {
      if (isAbortError(error)) {
        if (abortReason === "timeout") {
          throw new ApiError(
            "Request timeout. Server backend tidak merespons.",
            408,
            "TIMEOUT",
          );
        }
        if (abortReason === "caller" || callerSignal?.aborted) {
          throw error;
        }
      }
      if (error instanceof ApiError) {
        throw error;
      }
      if (isSslFailure) {
        const safeMsg = sanitizeNetworkError(error, url);
        throw new ApiError(safeMsg, 0, "SSL_PINNING_FAILED");
      }
      throw error;
    }
  } finally {
    clearTimeout(timeout);
    callerSignal?.removeEventListener?.("abort", onCallerAbort);
  }

  if (retryAfterTimeout) {
    return apiRequest<T>(endpoint, {
      ...options,
      _timeoutRetriesLeft: retriesLeft - 1,
    });
  }

  throw new ApiError(
    "Request timeout. Server backend tidak merespons.",
    408,
    "TIMEOUT",
  );
}

/**
 * Cek apakah backend active dan siap menerima request
 */
export async function checkBackendHealth(): Promise<boolean> {
  try {
    await apiRequest<unknown>("/health/live", {
      timeoutMs: 8000,
      skipAuth: true,
      adapter: healthAdapter,
    });
    return true;
  } catch {
    // Every failure here means the backend is NOT serving this client correctly.
    // A 502 gateway error and a 200 that returned an HTML error page were both
    // being reported as healthy, which inverts the signal this function exists to
    // provide. There is no response shape for which "could not confirm health"
    // should be reported as "healthy".
    return false;
  }
}
