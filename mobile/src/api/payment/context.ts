import { z } from "zod";
import { ApiError } from "../client";
import { isRecord } from "../response";
import { type ServerPaymentContext } from "@/types/api";

const serverPaymentContextSchema = z
  .object({
    consultationId: z.string().trim().min(1),
    billingOrderId: z.string().trim().min(1),
  })
  .strict();

const validatedServerPaymentContexts = new WeakSet<object>();

/**
 * API-adapter-only minter for a server-issued payment context.
 * Screens and route parameters must never call this directly.
 */
export function mintServerPaymentContext(value: unknown): ServerPaymentContext {
  const context = serverPaymentContextSchema.parse(value);
  const brandedContext = Object.freeze({ ...context });
  validatedServerPaymentContexts.add(brandedContext);
  return brandedContext;
}

export function isServerPaymentContext(
  value: unknown,
): value is ServerPaymentContext {
  return (
    typeof value === "object" &&
    value !== null &&
    validatedServerPaymentContexts.has(value) &&
    serverPaymentContextSchema.safeParse(value).success
  );
}

/** Accepts only a context already branded by an API adapter. */
export function serverPaymentContextFromApiResponse(
  value: unknown,
): ServerPaymentContext | undefined {
  if (isServerPaymentContext(value)) {
    return value;
  }

  const holder = isRecord(value) ? value : undefined;
  if (holder) {
    const candidate = holder.serverPaymentContext;
    return isServerPaymentContext(candidate) ? candidate : undefined;
  }

  return undefined;
}

export function requireContextValue(value: string | undefined, field: string): string {
  const normalized = value?.trim();
  if (!normalized) {
    throw new ApiError(
      `${field} is required`,
      400,
      "PAYMENT_CONTEXT_UNAVAILABLE",
    );
  }
  return normalized;
}

export function requireServerPaymentContext(value: unknown): ServerPaymentContext {
  if (!isServerPaymentContext(value)) {
    throw new ApiError(
      "A validated server payment context is required",
      400,
      "PAYMENT_CONTEXT_UNAVAILABLE",
    );
  }
  return value;
}
