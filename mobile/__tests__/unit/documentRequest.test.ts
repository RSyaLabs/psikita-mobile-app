import { referralAdapter } from "@/api/adapters/prescription";
import { apiRequest } from "@/api/client";
import { getReferralReasons, issueDocument, searchCatalog } from "@/features/session-results/documents";

jest.mock("@/api/client", () => ({ apiRequest: jest.fn() }));

const scope = {
  kind: "prescription",
  patientId: "patient",
  practitionerId: "practitioner",
  consultationId: "11ab458b-2f83-4be0-a5cf-61c5fa42810b",
} as const;

const item = {
  medicationId: "6a59bd6a-fcaf-4f9f-8b26-0932c51f12bf",
  dosage: "QA", frequency: "QA", duration: "QA", refill: 0,
};

beforeEach(() => jest.clearAllMocks());

it("keeps the actual consultation UUID and sends the medication UUID separately", async () => {
  await issueDocument(scope, { kind: "prescription", items: [item] });
  expect(apiRequest).toHaveBeenCalledWith("/prescriptions", expect.objectContaining({
    method: "POST",
    body: JSON.stringify({ consultationId: scope.consultationId, items: [item] }),
  }));
});

it("rejects a malformed medication ID before sending the prescription", async () => {
  await expect(issueDocument(scope, {
    kind: "prescription", items: [{ ...item, medicationId: "invalid" }],
  })).rejects.toThrow();
  expect(apiRequest).not.toHaveBeenCalled();
});

it("requests only supported facility parameters within patient scope", async () => {
  const signal = new AbortController().signal;
  await searchCatalog({ ...scope, kind: "referral" }, "Jakarta", signal);
  expect(apiRequest).toHaveBeenCalledWith(
    "/referral/nearest-facilities?patientId=patient&city=Jakarta&limit=20",
    expect.objectContaining({ signal }),
  );
});

it("uses the referral detail URL and respects explicit removal", () => {
  const detail = {
    id: "r", consultationId: scope.consultationId, destinationInstitutionId: "d",
    currentStatus: "SENT", reason: { id: "a", name: "QA" }, histories: [],
    createdAt: "2026-12-16T00:00:00Z", updatedAt: "2026-12-16T00:00:00Z",
    letterUrl: "https://example.test/old",
  };
  const url = "https://example.test/new";
  expect(referralAdapter(detail).letterUrl).toBe(detail.letterUrl);
  expect(referralAdapter({ ...detail, letterDocumentUrl: url }).letterUrl).toBe(url);
  expect(referralAdapter({ ...detail, letterDocumentUrl: null }).letterUrl).toBeUndefined();
});

it("does not search referral facilities outside a valid patient context", () => {
  expect(() => searchCatalog({ ...scope, kind: "referral", patientId: " " }, "Jakarta",
    new AbortController().signal)).toThrow();
  expect(apiRequest).not.toHaveBeenCalled();
});

it("preserves ULIDs for both prescription identifiers", async () => {
  const consultationId = "01ARZ3NDEKTSV4RRFFQ69G5FAV";
  const items = [{ ...item, medicationId: "01arz3ndektsv4rrffq69g5faw" }];
  await issueDocument({ ...scope, consultationId }, { kind: "prescription", items });
  expect(apiRequest).toHaveBeenCalledWith("/prescriptions", expect.objectContaining({
    body: JSON.stringify({ consultationId, items }),
  }));
});

it("loads authoritative reasons without patient information and rejects duplicate IDs", async () => {
  const signal = new AbortController().signal;
  await getReferralReasons(signal);
  expect(apiRequest).toHaveBeenCalledWith("/referral/reasons", expect.objectContaining({ signal }));
  const adapter = jest.mocked(apiRequest).mock.calls[0][1]?.adapter!;
  const row = { id: "reason", name: "Alasan QA", description: null };
  expect(adapter({ data: [row] })).toEqual([row]);
  expect(() => adapter([row, row])).toThrow();
});
