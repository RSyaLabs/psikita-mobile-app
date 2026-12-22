import { displayDeadline, fixedDeadline, matchesCarePlan, saveDeadline } from "@/features/session-results/carePlan";

const now = Date.parse("2026-12-15T13:44:23Z");
const nextDay = now + 86400000;
const due = "2026-12-22T13:44:23.000Z";
const tasks = [{ title: "Jurnal", frequency: "Setiap malam" }];
const plan = {
  id: "plan", consultationId: "session", goals: ["Jurnal"], targetReviewDate: due,
  interventions: [{ title: "Jurnal", description: "Setiap malam" }],
};

it("retains the exact deadline after reopening and retrying on a later day", () => {
  expect(saveDeadline("7 hari ke depan", "", now)).toBe(due);
  expect(saveDeadline(displayDeadline(due), due, nextDay)).toBe(due);
  expect(fixedDeadline(due, nextDay)).toBe(due);
  expect(matchesCarePlan(plan, "session", tasks, fixedDeadline(due, nextDay))).toBe(true);
});

it("does not silently recalculate a legacy duration or submit an expired date", () => {
  expect(fixedDeadline("7 hari", now)).toBeUndefined();
  expect(fixedDeadline(due, Date.parse(due))).toBeUndefined();
  expect(saveDeadline("2026-12-14", "", now)).toBeUndefined();
  expect(saveDeadline("2026-12-25", due, now)).toBe("2026-12-25T00:00:00.000Z");
});

it.each([
  { consultationId: "other" }, { goals: ["Berbeda"] }, { targetReviewDate: undefined },
  { targetReviewDate: "2026-12-23T13:44:23Z" }, { interventions: [] },
  { interventions: [{ title: "Jurnal", description: "Setiap pagi" }] },
])("stops on mismatched stored data %j", change => {
  expect(matchesCarePlan({ ...plan, ...change }, "session", tasks, due)).toBe(false);
});

it("allows matching an existing expired plan without accepting it for creation", () => {
  const past = "2020-01-01T00:00:00Z";
  expect(fixedDeadline(past, now)).toBeUndefined();
  expect(matchesCarePlan({ ...plan, targetReviewDate: past }, "session", tasks, past)).toBe(true);
});
