import { permittedClinicalDocument, usableDocument } from "@/features/session-results/documentPolicy";

const clinician = { id: "profile", userId: "owner", verificationStatus: "VERIFIED", type: "PSYCHIATRIST" } as const;
it("limits each document to the verified treating professional", () => {
  expect(permittedClinicalDocument(clinician, "owner", "profile")).toBe("prescription");
  expect(permittedClinicalDocument({ ...clinician, type: "PSYCHOLOGIST" }, "owner", "owner")).toBe("referral");
  expect(permittedClinicalDocument(clinician, "other", "profile")).toBeUndefined();
  expect(permittedClinicalDocument(clinician, "owner", "other")).toBeUndefined();
  expect(permittedClinicalDocument({ ...clinician, verificationStatus: "PENDING" }, "owner", "profile")).toBeUndefined();
  expect(permittedClinicalDocument(undefined, "owner", "profile")).toBeUndefined();
});
it.each(["DRAFT", "UNKNOWN", "REJECTED", "EXPIRED", "REVOKED"])("blocks %s documents", status => {
  expect(usableDocument("prescription", { status })).toBe(false);
  expect(usableDocument("referral", { status })).toBe(false);
});
it("checks expiration again at publication time", () => {
  const rx = { status: "ACTIVE", expiresAt: "2026-12-15T00:00:00Z" };
  const expiry = Date.parse(rx.expiresAt);
  expect(usableDocument("prescription", rx, expiry - 1)).toBe(true);
  expect(usableDocument("prescription", rx, expiry)).toBe(false);
  expect(usableDocument("prescription", { ...rx, expiresAt: "bad" })).toBe(false);
  expect(usableDocument("referral", rx)).toBe(false);
});
it.each(["SENT", "PENDING_PSYCHIATRIST_VALIDATION", "VALIDATED", "ACCEPTED", "PENDING_INSTITUTION_APPROVAL", "COMPLETED"])(
  "distinguishes referral status %s from a prescription", status => {
    expect(usableDocument("referral", { status })).toBe(true);
    expect(usableDocument("prescription", { status })).toBe(false);
  },
);
