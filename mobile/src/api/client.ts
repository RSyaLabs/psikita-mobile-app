import { ApiError, healthAdapter, noContentAdapter, parseApiData } from "./response";
import { sanitizeNetworkError } from "../config/security";

import { getAuthToken, rotateAuthToken, getAuthContextEpoch } from "./http/session";
import { resolveApiUrl, assertApiUrl, assertRedirectUrl } from "./http/url";
import { type RequestOptions, type AbortReason, isAbortError, createAbortError } from "./http/request";
import {
  isEmptyResponse, isJsonResponse, invalidResponseError, requireResponseAdapter, toSafeHttpError,
} from "./http/response";

export { API_BASE_URL, WEB_BASE_URL } from "./http/url";
export type { RequestOptions } from "./http/request";
export { toSafeHttpError } from "./http/response";
export {
  setAuthTokens, setAuthToken, invalidateAuthContext, onSessionExpired,
  getAuthToken, getRefreshToken, rotateAuthToken,
} from "./http/session";
export {
  ApiError,
  noContentAdapter,
  zodAdapter,
} from "./response";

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
    _timeoutRetriesLeft,
    ...restOptions
  } = options;
  const method = (restOptions.method ?? "GET").toUpperCase();
  const shouldRetryOnTimeout = retryOnTimeout ?? method === "GET";
  const retriesLeft = _timeoutRetriesLeft ?? (shouldRetryOnTimeout ? 1 : 0);
  const requestAuthEpoch = skipAuth ? null : getAuthContextEpoch();
  const throwIfAuthContextChanged = (): void => {
    if (requestAuthEpoch !== null && requestAuthEpoch !== getAuthContextEpoch()) {
      throw new ApiError(
        "Sesi autentikasi berubah sebelum respons selesai diterima",
        409,
        "AUTH_CONTEXT_CHANGED",
      );
    }
  };

  const canRefresh = !skipAuth && !options._isRetry &&
    !endpoint.includes("/auth/refresh") && !endpoint.includes("/auth/password/login");
  const responseAdapter = requireResponseAdapter(adapter);
  const url = resolveApiUrl(endpoint);
  assertApiUrl(url);

  const isFormDataBody =
    typeof FormData !== "undefined" && restOptions.body instanceof FormData;
  const requestHeaders: Record<string, string> = {
    ...(isFormDataBody ? {} : { "Content-Type": "application/json" }),
    Accept: "application/json",
    ...(method === "GET"
      ? { "Cache-Control": "no-store", Pragma: "no-cache" }
      : {}),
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

  const recoverSession = async () => {
    const current = await getAuthToken();
    throwIfAuthContextChanged();
    // A parallel request may already have refreshed this account.
    const token = current && requestHeaders.Authorization !== `Bearer ${current}`
      ? current
      : await rotateAuthToken();
    if (token) {
      throwIfAuthContextChanged();
      throwIfAborted();
    }
    return token;
  };

  let retryAfterTimeout = false;
  try {
    const response = await fetch(url, {
      ...restOptions,
      ...(method === "GET" && restOptions.cache === undefined ? { cache: "no-store" } : {}),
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
        if (response.status === 401 && canRefresh) {
          const newToken = await recoverSession();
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
    try {
      jsonResponse = isJsonResponse(response);
      if (jsonResponse) {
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
      if (response.status === 401 && canRefresh) {
        const newToken = await recoverSession();
        if (newToken) {
          return apiRequest<T>(endpoint, {
            ...options,
            _isRetry: true,
          });
        }
      }
      throw toSafeHttpError(response.status, data, endpoint);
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
      (requestAuthEpoch === null || requestAuthEpoch === getAuthContextEpoch())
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
    // Contract failures, including HTML responses, indicate an unhealthy endpoint.
    // A 502 gateway error and a 200 that returned an HTML error page were both
    // being reported as healthy, which inverts the signal this function exists to
    // provide. There is no response shape for which "could not confirm health"
    // should be reported as "healthy".
    return false;
  }
}
