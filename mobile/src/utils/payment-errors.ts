export function isBillingOrderExpiredError(error: unknown): boolean {
  const message =
    typeof error === "string"
      ? error
      : error instanceof Error
        ? error.message
        : "";

  return /(?:billing\s+order.{0,50}\bexpired\b|\bexpired\b.{0,50}billing\s+order)/i.test(
    message,
  );
}