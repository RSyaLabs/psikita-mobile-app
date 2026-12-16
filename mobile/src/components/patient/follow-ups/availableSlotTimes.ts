import type { FollowUpSlotDto } from "@/api/followup.service";

export function availableSlotTimes(slots: FollowUpSlotDto[]) {
  return slots.filter(slot => slot.isAvailable).map(slot => ({
    label: new Date(slot.startTime).toLocaleTimeString("id-ID", {
      timeZone: slot.timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).replace(":", "."),
    rawStartTime: slot.startTime,
  }));
}

export function timezoneLabel(zone?: string) {
  if (zone === "Asia/Jakarta" || zone === "Asia/Pontianak") return "WIB";
  if (zone === "Asia/Makassar") return "WITA";
  if (zone === "Asia/Jayapura") return "WIT";
  return zone;
}
