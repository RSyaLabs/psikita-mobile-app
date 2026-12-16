import { ApiError } from "../response";

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL ||
  (__DEV__ ? "https://api.staging.seraphany.id/core" : "https://api.seraphany.id/core");

export const WEB_BASE_URL = API_BASE_URL.includes("api.staging.seraphany.id")
  ? "https://staging.seraphany.id"
  : "https://seraphany.id";

export function resolveApiUrl(endpoint: string): string {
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

export function assertApiUrl(url: string): void {
  const parsed = parseApiUrl(url);
  const isLocalHttp =
    parsed.protocol === "http:" && isLocalHostname(parsed.hostname);
  if (parsed.protocol !== "https:" && !isLocalHttp) {
    throw new ApiError("INSECURE_API_URL", 0, "INSECURE_API_URL");
  }
}

export function assertRedirectUrl(originalUrl: string, finalUrl: string): void {
  const original = parseApiUrl(originalUrl);
  const final = parseApiUrl(finalUrl);
  if (original.protocol === "https:" && final.protocol !== "https:") {
    throw new ApiError("INSECURE_API_URL", 0, "INSECURE_API_URL");
  }
  assertApiUrl(finalUrl);
}
