import { referralAdapter } from "@/api/adapters/prescription";
import { apiRequest } from "@/api/client";
import { issueDocument, searchCatalog } from "@/features/session-results/documents";

jest.mock("@/api/client", () => ({ apiRequest: jest.fn() }));

const scope = {
  kind: "prescription",
  patientId: "patient",
  practitionerId: "practitioner",
  consultationId: "01ARZ3NDEKTSV4RRFFQ69G5FAV",
} as const;

const item = {
  medicationId: "6a59bd6a-fcaf-4f9f-8b26-0932c51f12bf",
  dosage: "QA", frequency: "QA", duration: "QA", refill: 0,
};

beforeEach(() => jest.clearAllMocks());

it("keeps the actual consultation ULID and sends the medication UUID separately", async () => {
  await issueDocument(scope, { kind: "prescription", items: [item] });
  expect(apiRequest).toHaveBeenCalledWith("/prescriptions", expect.objectContaining({
    method: "POST",
    body: JSON.stringify({ consultationId: scope.consultationId, items: [item] }),
  }));
});

it("rejects a non-UUID medication before sending the prescription", async () => {
  await expect(issueDocument(scope, {
    kind: "prescription", items: [{ ...item, medicationId: "invalid" }],
  })).rejects.toThrow();
  expect(apiRequest).not.toHaveBeenCalled();
});

it("requests supported reasons from the facility catalog within patient scope", async () => {
  const signal = new AbortController().signal;
  await searchCatalog({ ...scope, kind: "referral" }, "Jakarta", signal);
  expect(apiRequest).toHaveBeenCalledWith(
    "/referral/nearest-facilities?patientId=patient&city=Jakarta&limit=20&includeReasons=true",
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
