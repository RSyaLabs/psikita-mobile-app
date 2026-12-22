import { apiRequest } from "@/api/client";
import { packageOptions, requestQuote, selectPackage } from "@/api/matchingPackages";
import { credentialAdapter, competencyAdapter } from "@/api/adapters/credentials";
import { practitionerAdapter } from "@/api/adapters/practitioner";
import { isClosedTicket } from "@/utils/matching-allocation";

jest.mock("@/api/client", () => ({ apiRequest: jest.fn() }));

const ticket = {
  id: "request", patientId: "patient", triageId: "triage", routingPolicyVersion: "v2",
  candidatePractitionerIds: [], assignedPractitionerId: null, deadlineAt: null,
  createdAt: "2026-12-01T09:00:00Z", updatedAt: "2026-12-01T09:10:00Z",
  status: "AWAITING_PACKAGE_SELECTION", clinicalRouting: "STANDARD_CONSULTATION" as const,
  clinicalRequirements: { practitionerType: "PSYCHOLOGIST" as const },
};
const product = {
  id: "product", name: "Chat", description: "", version: 1,
  kind: "PACKAGE" as const, status: "PUBLISHED" as const,
};
const quote = {
  product, patientId: "patient", matchingRequestId: "request", quoteId: "quote",
  practitionerType: "PSYCHOLOGIST" as const, amount: 70000, currency: "IDR" as const,
  expiresAt: "2099-01-01T00:00:00Z",
};
const selection = {
  quoteId: "quote", productId: product.id, code: "chat", version: 1, name: "Chat",
  description: "", pricingPhaseId: "phase", pricingPhaseVersion: 2,
  practitionerType: quote.practitionerType, amount: quote.amount, currency: "IDR",
  entitlements: [], selectedAt: ticket.updatedAt,
};
function reply(value: unknown) {
  (apiRequest as jest.Mock).mockImplementationOnce(async (_, options) => options.adapter(value));
}
beforeEach(() => jest.clearAllMocks());

it("confirms only a patient-bound quote and sends no client price", async () => {
  reply([product]);
  const [item] = await packageOptions(ticket.id, new AbortController().signal);
  reply(quote);
  const price = await requestQuote(ticket, item);
  expect(apiRequest).toHaveBeenLastCalledWith("/matching-requests/request/package-quotes",
    expect.objectContaining({ method: "POST", body: '{"packageId":"product"}' }));
  reply({ ...ticket, status: "AWAITING_MATCH", packageSelection: selection });
  expect((await selectPackage(ticket, price)).status).toBe("AWAITING_MATCH");
  expect(apiRequest).toHaveBeenLastCalledWith("/matching-requests/request/package-selection",
    expect.objectContaining({ method: "POST", body: '{"quoteId":"quote"}' }));
});

it.each([{ patientId: "other" }, { matchingRequestId: "other" }, { expiresAt: "invalid" },
  { practitionerType: "PSYCHIATRIST" }, { product: { ...product, version: 2 } },
  { currency: "USD" }, { amount: -1 }])("rejects mismatched quote %j", async override => {
  reply({ ...quote, ...override });
  await expect(requestQuote(ticket, product)).rejects.toThrow();
});

it("prevents expired or review-only confirmation before any request", () => {
  expect(() => selectPackage(ticket, { ...quote, expiresAt: "2000-01-01" })).toThrow();
  expect(() => selectPackage({ ...ticket, status: "REVIEW_PENDING" }, quote)).toThrow();
  expect(apiRequest).not.toHaveBeenCalled();
  expect(isClosedTicket("CLOSED")).toBe(true);
});

it("refuses to acknowledge a different order amount", async () => {
  reply({ ...ticket, status: "AWAITING_MATCH", packageSelection: { ...selection, amount: 90000 } });
  await expect(selectPackage(ticket, quote)).rejects.toThrow();
});

it("reads a psychologist without legacy level or hours", () => {
  expect(practitionerAdapter({
    id: "doc", userId: "user", type: "PSYCHOLOGIST", fullName: "Nama Uji",
    nik: "1234567890123456", nikVerificationStatus: "VERIFIED", taxIdentificationNumber: "12345",
    availabilityStatus: "AVAILABLE", verificationStatus: "VERIFIED", averageRating: 0,
    educations: [], experiences: [], psychologistProfile: { sippNumber: "SIPP-1" },
  }).sippNumber).toBe("SIPP-1");
});

it("keeps licenses independent and excludes unverified approaches", () => {
  expect(credentialAdapter({ credentials: [{ kind: "STR", status: "VERIFIED" },
    { kind: "SIP", status: "SUSPENDED" }] })).toEqual({
      STR: "Terverifikasi", SIP: "Ditangguhkan", SIPP: "Status belum tersedia",
    });
  const read = competencyAdapter("doc");
  expect(read({ practitionerId: "doc", approaches: ["CBT"], canHandleCrisis: false })).not.toHaveProperty("approaches");
  expect(() => read({ practitionerId: "other", canHandleCrisis: true })).toThrow();
});
