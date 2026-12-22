import { z } from "zod";

const id = z.string().trim().min(1);
const timestamp = z.string().datetime({ offset: true });

export const followUpSchema = z.object({
  id,
  originConsultationId: id,
  consultationId: id.nullish(),
  patientId: id,
  practitionerId: id,
  practitionerName: z.string().optional(),
  durationMinutes: z.union([z.literal(30), z.literal(60)]),
  validFrom: timestamp,
  validUntil: timestamp,
  scheduledAt: timestamp.nullish(),
  timezone: z.string().nullish(),
  holdExpiresAt: timestamp.nullish(),
  requiresAdminReview: z.boolean(),
  status: z.enum(["ISSUED", "BOOKED", "CONFIRMED", "COMPLETED", "NO_SHOW", "EXPIRED", "REVOKED"]),
});

export const bookingSchema = z.object({
  consultationId: id,
  billingOrderId: id.nullable(),
  holdExpiresAt: timestamp,
});

export type FollowUpDto = z.infer<typeof followUpSchema>;

export function canSchedule(item: FollowUpDto, now = Date.now()) {
  return item.status === "ISSUED" && !item.requiresAdminReview &&
    Date.parse(item.validFrom) <= now && now < Date.parse(item.validUntil);
}

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const daySlots = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timezone: z.string().min(1),
  slots: z.array(z.object({
    startTime: clock,
    endTime: clock,
    isAvailable: z.boolean(),
  })),
});

export function parseSlots(input: unknown, requestedDay: string) {
  if (Array.isArray(input) && !input.length) return [];
  const { date, timezone, slots } = daySlots.parse(input);
  if (date !== requestedDay) throw new Error("Tanggal jadwal telah berubah.");
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  function localTime(instant: number) {
    const parts = Object.fromEntries(formatter.formatToParts(instant).map(p => [p.type, p.value]));
    return Date.parse(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:00Z`);
  }
  function toInstant(time: string) {
    const target = Date.parse(`${date}T${time}:00Z`);
    const instant = target + (target - localTime(target));
    if (localTime(instant) !== target) throw new Error("Waktu tidak tersedia.");
    return new Date(instant).toISOString();
  }
  return slots.filter(slot => slot.isAvailable).map(slot => {
    const startTime = toInstant(slot.startTime);
    return { ...slot, date, timezone, id: startTime, startTime, endTime: toInstant(slot.endTime) };
  });
}
