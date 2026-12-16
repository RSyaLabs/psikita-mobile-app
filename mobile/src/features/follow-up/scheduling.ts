import { canSchedule, type FollowUpDto } from "./contracts";
import type { FollowUpSlotDto } from "@/api/followup.service";

export function selectFollowUp(
  items: FollowUpDto[] | undefined, consultationId: string, rescheduling: boolean, now = Date.now(),
) {
  const item = followUpForSession(items, consultationId, rescheduling);
  if (!item) return;
  const eligible = rescheduling
    ? item.status === "CONFIRMED" && !item.requiresAdminReview && Date.parse(item.validUntil) > now
    : canSchedule(item, now);
  return eligible ? item : undefined;
}

export function calendarDays(item: FollowUpDto | undefined, now = Date.now()) {
  if (!item) return [];
  const start = Math.max(now, Date.parse(item.validFrom));
  const end = Date.parse(item.validUntil) - item.durationMinutes * 60_000;
  if (!(end > start)) return [];
  // Cover the full local date range of Indonesian practitioner schedules (WIB through WIT).
  const day = 86_400_000;
  const first = Math.floor((start + 7 * 3600_000) / day);
  const last = Math.floor((end + 9 * 3600_000) / day);
  if (last - first > 61) return []; // Core accepts at most 60 days plus local date boundaries.
  const days: string[] = [];
  for (let index = first; index <= last; index++) {
    days.push(new Date(index * day).toISOString().slice(0, 10));
  }
  return days;
}

export function fitsWindow(slot: FollowUpSlotDto, item: FollowUpDto, date: string, now = Date.now()) {
  const start = Date.parse(slot.startTime);
  const end = start + item.durationMinutes * 60_000;
  return slot.isAvailable && slot.date === date && start > now &&
    start >= Date.parse(item.validFrom) && end <= Date.parse(item.validUntil) &&
    Date.parse(slot.endTime) >= end;
}

export function validHold(
  booking: { consultationId: string; holdExpiresAt: string },
  item: FollowUpDto,
  now = Date.now(),
) {
  return booking.consultationId !== item.originConsultationId && Date.parse(booking.holdExpiresAt) > now;
}

export function sessionRecommendations(
  items: FollowUpDto[] | undefined,
  consultationId: string,
  rescheduling = false,
) {
  if (!consultationId) return [];
  return (items ?? []).filter((item) =>
    rescheduling
      ? item.consultationId === consultationId && item.originConsultationId !== consultationId
      : item.originConsultationId === consultationId,
  );
}

export function followUpForSession(items: FollowUpDto[] | undefined, consultationId: string, rescheduling = false) {
  const candidates = sessionRecommendations(items, consultationId, rescheduling);
  return candidates.length === 1 ? candidates[0] : undefined;
}

export function canPayFollowUp(item: FollowUpDto | undefined, now = Date.now()) {
  return Boolean(item?.status === "BOOKED" && item.consultationId &&
    item.consultationId !== item.originConsultationId && item.holdExpiresAt &&
    Date.parse(item.holdExpiresAt) > now && !item.requiresAdminReview);
}

export function followUpLabel(item?: FollowUpDto, now = Date.now()) {
  if (!item) return "Rekomendasi belum tersedia";
  if (item.requiresAdminReview) return "Menunggu peninjauan";
  switch (item.status) {
    case "BOOKED":
      if (!item.holdExpiresAt || !Number.isFinite(Date.parse(item.holdExpiresAt))) return "Batas pembayaran belum tersedia";
      if (Date.parse(item.holdExpiresAt) <= now) return "Waktu pembayaran habis";
      return canPayFollowUp(item, now) ? "Menunggu pembayaran" : "Sedang memeriksa slot";
    case "CONFIRMED": return "Jadwal terkonfirmasi";
    case "COMPLETED": return "Sesi lanjutan selesai";
    case "NO_SHOW": return "Sesi lanjutan terlewat";
    case "REVOKED": return "Rekomendasi dibatalkan";
    case "EXPIRED": return "Rekomendasi kedaluwarsa";
    case "ISSUED":
      if (Date.parse(item.validUntil) <= now) return "Rekomendasi kedaluwarsa";
      if (Date.parse(item.validFrom) > now) return "Periode penjadwalan belum dimulai";
      return "Jadwal belum tersedia";
  }
}
