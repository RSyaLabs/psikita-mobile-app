import { parseBpjsEligibility } from "@/api/payment/bpjs";

const context = { billingOrderId: "order", consultationId: "session" };
const order = { id: "order", consultationId: "session", payerType: "BPJS", claimStatus: "ELIGIBLE" };

it("requires a confirmed BPJS claim for the current order and session", () => {
  expect(parseBpjsEligibility(order, context).eligibility).toBe("ELIGIBLE");
  expect(parseBpjsEligibility({ ...order, claimStatus: "ELIGIBILITY_PENDING" }, context).eligibility).toBe("UNKNOWN");
  expect(parseBpjsEligibility(null, context).eligibility).toBe("UNKNOWN");
  expect(() => parseBpjsEligibility({ ...order, id: "old" }, context)).toThrow();
  expect(() => parseBpjsEligibility({ ...order, consultationId: "other" }, context)).toThrow();
  expect(() => parseBpjsEligibility({ ...order, payerType: "SELF_PAY" }, context)).toThrow();
});
