import { matchingResponseAdapter, matchingOffersAdapter, waitingRoomAdapter } from "@/api/adapters/matching";
import { competencySummary } from "@/features/matching/war-room/caseBrief";

const ticket = {
  id: "request", patientId: "patient", triageId: "triage", routingPolicyVersion: "v2",
  candidatePractitionerIds: [], assignedPractitionerId: null, deadlineAt: null,
  createdAt: "2026-12-01T09:00:00Z", updatedAt: "2026-12-01T09:10:00Z",
};
const requirements = {
  practitionerType: "PSYCHOLOGIST", practitionerDomains: ["CLINICAL"],
  conditionsTreated: ["ANXIETY"], approaches: ["CBT"], requiresCrisisCapability: true,
};
const offer = {
  matchingRequestId: ticket.id, clinicalRouting: "PRIORITY_CONSULTATION",
  clinicalRequirements: requirements, routingPolicyVersion: "v2",
};

it.each([
  ["AWAITING_PACKAGE_SELECTION", "STANDARD_CONSULTATION"],
  ["REVIEW_PENDING", "MANUAL_CLINICAL_REVIEW"],
  ["ESCALATED", "EMERGENCY_ESCALATION"],
])("retains %s and its independent clinical routing without a practitioner level", (status, clinicalRouting) => {
  expect(waitingRoomAdapter({ matchingRequestId: ticket.id, status, queuePosition: 0, estimatedWaitMinutes: 0 }).status).toBe(status);
  expect(matchingResponseAdapter(ticket.id)({ ...ticket, status, clinicalRouting }))
    .toMatchObject({ status, clinicalRouting, routingPolicyVersion: "v2" });
});

it("keeps the selected quote attached only to the requested ticket", () => {
  const packageSelection = {
    quoteId: "quote", productId: "product", code: "chat", version: 1, name: "Chat",
    description: "", pricingPhaseId: "phase", pricingPhaseVersion: 2,
    practitionerType: "PSYCHOLOGIST", amount: 50000, currency: "IDR", selectedAt: ticket.updatedAt,
    entitlements: [{ mediaType: "CHAT", included: true, quantity: 30, unit: "MINUTE" }],
  };
  const payload = { ...ticket, ...offer, status: "AWAITING_MATCH", packageSelection };
  expect(matchingResponseAdapter(ticket.id)(payload).packageSelection).toEqual(packageSelection);
  expect(() => matchingResponseAdapter("other")(payload)).toThrow();
});

it("shows the scope selected by Core for ordinary offers", () => {
  const [parsed] = matchingOffersAdapter([offer]);
  expect(competencySummary(parsed.clinicalRequirements))
    .toBe("Psikolog · Klinis · Kecemasan · CBT · Penanganan krisis");
});

it.each([{ clinicalRouting: "EMERGENCY_ESCALATION" }, { clinicalRouting: "MANUAL_CLINICAL_REVIEW" },
  { clinicalRequirements: undefined }])("rejects non-claimable offers %j", override => {
  expect(() => matchingOffersAdapter([{ ...offer, ...override }])).toThrow();
});
