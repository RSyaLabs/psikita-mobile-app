import type { ResponseAdapter } from "../response";

export interface RequestOptions<T = unknown> extends RequestInit {
  timeoutMs?: number;
  skipAuth?: boolean;
  /** Retry once automatically when a request hits timeout. Defaults to true for GET requests. */
  retryOnTimeout?: boolean;
  /** Runtime response contract. Successful requests fail closed when omitted. */
  adapter?: ResponseAdapter<T>;
  /** Treat HTTP 200/204 with empty or JSON `null` body as `null` without failing closed. */
  allowEmpty?: boolean;
  _isRetry?: boolean;
  _timeoutRetriesLeft?: number;
}

export type AbortReason = "caller" | "timeout";

export function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name?: unknown }).name === "AbortError"
  );
}

export function createAbortError(): Error {
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}
