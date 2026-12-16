import type { CarePlanDto } from "@/api/careplan.service";
import { resolveTargetReviewDateIso } from "@/utils/practitioner-session";

type Task = { title: string; frequency: string };

// Anchor relative durations once, when the practitioner saves the editor.
export function saveDeadline(input: string, previous: string, now = Date.now()) {
  const value = input.trim();
  if (value === displayDeadline(previous) && fixedDeadline(previous, now)) return previous;
  return resolveTargetReviewDateIso(value, now);
}

export function displayDeadline(value: string) {
  if (!/^\d{4}-\d\d-\d\dT/.test(value)) return value;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  if (date.toISOString().endsWith("T00:00:00.000Z")) return date.toISOString().slice(0, 10);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(n => String(n).padStart(2, "0")).join("-");
}

export function fixedDeadline(value: string, now = Date.now()) {
  if (/^\d{4}-\d\d-\d\d$/.test(value)) return resolveTargetReviewDateIso(value, now);
  if (!/^\d{4}-\d\d-\d\dT/.test(value)) return undefined;
  const timestamp = Date.parse(value);
  return timestamp > now ? new Date(timestamp).toISOString() : undefined;
}

export function matchesCarePlan(
  plan: CarePlanDto | undefined,
  consultationId: string,
  tasks: Task[],
  deadline: string | undefined,
) {
  return Boolean(plan?.id && plan.consultationId === consultationId &&
    deadline && plan.targetReviewDate && Date.parse(deadline) === Date.parse(plan.targetReviewDate) &&
    tasks.length && plan.interventions.length === tasks.length && plan.goals.length === tasks.length &&
    tasks.every(({ title, frequency }, index) => {
      const item = plan.interventions[index];
      return plan.goals[index] === title.trim() && item.title === title.trim() &&
        (item.frequency || item.description) === frequency.trim();
    }));
}
