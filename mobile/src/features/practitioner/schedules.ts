import type { practitionerService } from "@/api/practitioner.service";

type Week = Awaited<ReturnType<typeof practitionerService.getMySchedules>>["schedules"];
type Payload = Parameters<typeof practitionerService.replaceMyWeeklySchedules>[0];
const days = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

export function displayWeek(rows: Week) {
  return days.map((day, i) => {
    const slots = rows.filter(row => row.type === "WAR_ROOM_DUTY" && row.dayOfWeek === i + 1);
    const active = slots.filter(row => row.isActive);
    return {
      day,
      hours: active.map(s => s.startTime + " - " + s.endTime).join(", "),
      isActive: active.length > 0,
    };
  });
}

export function editWeek(rows: Week, dayName: string, startTime: string, endTime: string,
  isActive: boolean, applyToAll: boolean): Payload {
  const day = days.indexOf(dayName) + 1;
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!day || !time.test(startTime) || !time.test(endTime) || startTime >= endTime) {
    throw new Error("Jam praktik tidak valid.");
  }
  const affected = new Set(applyToAll ? [1, 2, 3, 4, 5, day] : [day]);
  const result: Payload = [];
  for (const row of rows) {
    const { type, dayOfWeek, startTime, endTime, timezone, isActive } = row;
    if (type !== "BOOKABLE_SLOT" && type !== "WAR_ROOM_DUTY") throw new Error("Jenis jadwal belum didukung.");
    if (type === "WAR_ROOM_DUTY" && affected.has(dayOfWeek)) {
      if (rows.filter(s => s.type === type && s.dayOfWeek === dayOfWeek).length > 1) {
        throw new Error("Ada beberapa jam praktik pada hari ini.");
      }
      continue;
    }
    result.push({ type, dayOfWeek, startTime, endTime, timezone, isActive });
  }
  for (const dayOfWeek of affected) {
    const original = rows.find(s => s.type === "WAR_ROOM_DUTY" && s.dayOfWeek === dayOfWeek);
    if (!original && !isActive) continue;
    result.push({ type: "WAR_ROOM_DUTY", dayOfWeek, startTime, endTime,
      timezone: original?.timezone ?? "Asia/Jakarta", isActive });
  }
  return result;
}
