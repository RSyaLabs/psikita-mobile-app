import { isConsultationPaidByOrder } from "../../src/features/payment/consultationPayment";
import { parseInvoice } from "../../src/api/payment/invoice";
import { isPaymentSettled, parsePaymentResponse } from "../../src/api/payment/response";
import { normalizeInstrument, parseQuestions } from "../../src/api/adapters/psychometrics";
import { practitionerListAdapter } from "../../src/api/adapters/practitioner";
import { computePractitionerSessionTiming, resolveTargetReviewDateIso } from "../../src/utils/practitioner-session";

it("does not use the order as a payment or claim a price from instructions alone", () => {
  const result = parsePaymentResponse({ methodType: "QRIS", qrString: "payload" }, "order");
  expect(result.id).toBeUndefined();
  expect(result.grossAmount).toBeUndefined();
  expect(result.status).toBeUndefined();
  expect(isPaymentSettled(result, "order")).toBe(false);
  expect(() => parsePaymentResponse({ methodType: "QRIS", contextId: "old" }, "order")).toThrow();
});

it("requires the invoice of the requested transaction and preserves real zero amounts", () => {
  const invoice = {
    paymentId: "payment", invoiceNumber: "INV", status: "SUCCESS", issuedAt: "2026-12-15T00:00:00Z",
    paymentMethod: { methodType: "QRIS" },
    breakdown: { subtotal: 200, serviceFee: 10, discountAmount: 0, bpjsCoveredAmount: 0,
      otherFee: 0, totalAmount: 210, currency: "IDR" },
  };
  expect(parseInvoice(invoice, "payment").breakdown).toEqual(invoice.breakdown);
  expect(() => parseInvoice(invoice, "previous")).toThrow();
  expect(() => parseInvoice({ ...invoice, breakdown: {} }, "payment")).toThrow();
});

it("keeps missing verification and rating unknown", () => {
  const page = practitionerListAdapter({
    data: [{ id: "p", type: "PSYCHOLOGIST", availabilityStatus: "AVAILABLE" }],
    meta: { itemCount: 1, totalItems: 1, itemsPerPage: 1, totalPages: 1, currentPage: 1 },
  });
  expect(page.data[0].verificationStatus).toBeUndefined();
  expect(page.data[0].rating).toBeUndefined();
});

it("never invents assessment metadata, question codes or option scores", () => {
  const instrument = normalizeInstrument({ code: "PHQ9" });
  expect(instrument.totalQuestions).toBeUndefined();
  expect(instrument.estimatedMinutes).toBeUndefined();
  expect(instrument.version).toBeUndefined();
  const question = { text: "Question", code: "q1", order: 1 };
  const responseOptions = [{ label: "None", value: 0 }];
  expect(parseQuestions({ questions: [question], responseOptions })[0].options).toEqual(responseOptions);
  const override = [{ label: "Other", value: 2 }];
  expect(parseQuestions({ questions: [{ ...question, optionsOverride: override }], responseOptions })[0].options).toEqual(override);
  expect(() => parseQuestions({ questions: [question], responseOptions: [{ label: "None" }] })).toThrow();
  expect(() => parseQuestions({ questions: [question, question], responseOptions })).toThrow();
  expect(() => parseQuestions({ questions: [{ text: "Question" }], responseOptions })).toThrow();
});

it("does not start a one-hour countdown without a duration", () => {
  const timing = computePractitionerSessionTiming({ status: "ACTIVE", startedAt: "2026-01-01" }, Date.now());
  expect(timing.remaining).toBe("-");
});

it.each(["", "0 hari", "tidak valid", "2027-02-30", "2020-01-01"])(
  "does not substitute a clinical deadline for %s", input => {
    expect(resolveTargetReviewDateIso(input, Date.UTC(2026, 0, 1))).toBeUndefined();
  },
);

it("requires a paid order for the same session and excludes overtime", () => {
  const order = { consultationId: "current", orderType: "INITIAL", paymentStatus: "PAID" };
  expect(isConsultationPaidByOrder("current", order)).toBe(true);
  expect(isConsultationPaidByOrder("current", { ...order, orderType: "FOLLOW_UP" })).toBe(true);
  expect(isConsultationPaidByOrder("other", order)).toBe(false);
  expect(isConsultationPaidByOrder("current", { ...order, paymentStatus: "PENDING" })).toBe(false);
  expect(isConsultationPaidByOrder("current", { ...order, orderType: "EXTENSION" })).toBe(false);
  expect(isConsultationPaidByOrder("current", null)).toBe(false);
});
