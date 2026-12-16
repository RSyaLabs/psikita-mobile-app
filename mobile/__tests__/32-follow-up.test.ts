import { bookingSchema, canSchedule, followUpSchema, parseSlots } from "@/features/follow-up/contracts";

const issued = followUpSchema.parse({
  id: "fu", patientId: "patient", practitionerId: "clinician", originConsultationId: "original",
  status: "ISSUED", durationMinutes: 30, requiresAdminReview: false,
  validFrom: "2026-12-14T00:00:00Z", validUntil: "2026-12-16T00:00:00Z",
});
const now = Date.parse(issued.validFrom);

it.each(["BOOKED", "CONFIRMED", "NO_SHOW", "COMPLETED", "EXPIRED", "REVOKED"])(
  "retains %s without authorizing another booking", status => {
    const item = followUpSchema.parse({ ...issued, consultationId: "child", status });
    expect(item).toMatchObject({ status, consultationId: "child", originConsultationId: "original" });
    expect(canSchedule(item, now)).toBe(false);
  },
);

it("respects review and the validity window", () => {
  expect(canSchedule(issued, now)).toBe(true);
  expect(canSchedule(issued, now - 1)).toBe(false);
  expect(canSchedule(issued, Date.parse(issued.validUntil))).toBe(false);
  expect(canSchedule({ ...issued, requiresAdminReview: true }, now)).toBe(false);
});

it.each([{success: true}, {consultationId: "child"}, {consultationId: "child", billingOrderId: "order", holdExpiresAt: "invalid"}])(
  "rejects incomplete reservations", value => expect(bookingSchema.safeParse(value).success).toBe(false),
);

it("uses the server timezone across midnight and excludes unavailable slots", () => {
  const day = { date: "2026-12-15", timezone: "Asia/Makassar", slots: [
    { startTime: "07:30", endTime: "08:00", isAvailable: true },
    { startTime: "08:00", endTime: "08:30", isAvailable: false },
  ] };
  const slots = parseSlots(day, day.date);
  expect(slots).toHaveLength(1);
  expect(slots[0].startTime).toBe("2026-12-14T23:30:00.000Z");
  expect(() => parseSlots(day, "2026-12-16")).toThrow();
});
