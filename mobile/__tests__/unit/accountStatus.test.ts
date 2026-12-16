import { consultationRestriction } from "@/features/profile/patient/consultationAccess";
import { canManageAvailability } from "@/features/profile/practitioner/availabilityAccess";

it.each(["PENDING_MANUAL_REVIEW", "REJECTED", "SUSPENDED"])("explains a restricted patient profile (%s)", status => {
  expect(consultationRestriction(status)?.message).toBeTruthy();
});
it("does not block an active patient", () => {
  expect(consultationRestriction("ACTIVE")).toBeUndefined();
});
it.each(["REJECTED", "PENDING"] as const)("blocks availability changes for %s", verificationStatus => {
  expect(canManageAvailability({ id: "1", verificationStatus, availabilityStatus: "INACTIVE" })).toBe(false);
});
it.each(["INACTIVE", "AVAILABLE", "ON_LEAVE", "SUSPENDED"] as const)("handles verified availability %s", availabilityStatus => {
  expect(canManageAvailability({ id: "1", verificationStatus: "VERIFIED", availabilityStatus })).toBe(availabilityStatus !== "SUSPENDED");
});
