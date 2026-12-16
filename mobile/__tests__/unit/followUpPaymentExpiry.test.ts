import { earliestPaymentExpiry, followUpDeadline } from "@/features/payment/paymentParams";

it("uses the first deadline across the slot, order and gateway even across time zones", () => {
  const hold = "2026-12-16T16:15:00+07:00";
  const order = "2026-12-16T09:20:00Z";
  const gateway = "2026-12-16T09:30:00Z";
  expect(earliestPaymentExpiry(hold, order, gateway)).toBe("2026-12-16T09:15:00.000Z");
  expect(earliestPaymentExpiry(hold, order, "2026-12-16T09:05:00Z")).toBe("2026-12-16T09:05:00.000Z");
  expect(earliestPaymentExpiry(null, "invalid", undefined)).toBeUndefined();
});

it("requires a valid slot hold even if billing is still open", () => {
  const expiry = "2026-12-17T10:00:00Z";
  expect(followUpDeadline(undefined, expiry)).toBeNaN();
  expect(followUpDeadline("invalid", expiry)).toBeNaN();
  expect(followUpDeadline(expiry, "invalid")).toBeNaN();
  expect(followUpDeadline(expiry, "2026-12-17T09:30:00Z")).toBe(Date.parse("2026-12-17T09:30:00Z"));
});
