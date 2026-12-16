import { ApiError, type ResponseAdapter } from "../response";

function getContentType(response: Response): string {
  const contentType = response.headers?.get?.("content-type");
  return typeof contentType === "string" ? contentType.toLowerCase() : "";
}

export function isJsonResponse(response: Response): boolean {
  const contentType = getContentType(response);
  return (
    contentType.includes("application/json") || contentType.includes("+json")
  );
}

export function isEmptyResponse(response: Response): boolean {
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

export function toSafeHttpError(statusCode: number, data: unknown, endpoint?: string): ApiError {
  let message = `HTTP ${statusCode}`;
  let errorName: string | undefined;
  let fields: string[] | undefined;

  if (typeof data === "object" && data !== null && !Array.isArray(data)) {
    const record = data as Record<string, unknown>;
    // Core puts the item index in the dictionary key, not in the message.
    if (statusCode === 422 && endpoint === "/prescriptions" &&
        record.messages && typeof record.messages === "object" && !Array.isArray(record.messages)) {
      fields = Object.keys(record.messages).filter(key =>
        /^(?:consultationId|items\.\d+\.(?:medicationId|frequency|dosage|duration|refill|instructions|indication))$/.test(key),
      );
    }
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
    if (typeof record.code === "string" && /^[A-Z][A-Z0-9_]{1,99}$/.test(record.code)) {
      errorName = record.code;
    }
  }

  return new ApiError(message, statusCode, errorName, fields);
}

export function requireResponseAdapter<T>(
  adapter: ResponseAdapter<T> | undefined,
): ResponseAdapter<T> {
  if (typeof adapter !== "function") {
    throw new ApiError("INVALID_RESPONSE", 502, "MISSING_RESPONSE_ADAPTER");
  }
  return adapter;
}

export function invalidResponseError(): ApiError {
  return new ApiError("INVALID_RESPONSE", 502, "INVALID_RESPONSE");
}
