import { publicationConfirmed, validAdvice } from "@/features/session-results/publication";

it("requires publication of the exact finished session", () => {
  const result = { id: "c1", status: "FINISHED", resultStatus: "RESULT_SUBMITTED" } as const;
  expect(publicationConfirmed(result, "c1")).toBe(true);
  expect(publicationConfirmed(result, "c2")).toBe(false);
  expect(publicationConfirmed(undefined, "c1")).toBe(false);
  expect(publicationConfirmed({ ...result, resultStatus: "PENDING_RESULT" }, "c1")).toBe(false);
});
it("validates trimmed patient advice", () => {
  expect(validAdvice(" abc ")).toBe(false);
  expect(validAdvice("12345")).toBe(true);
  expect(validAdvice("x".repeat(4000))).toBe(true);
  expect(validAdvice("x".repeat(4001))).toBe(false);
});

import { submitAndVerify } from "@/features/session-results/publication";
import { saveDiagnosis } from "@/features/session-results/diagnosis";

const submitted = { id: "c1", status: "FINISHED", resultStatus: "RESULT_SUBMITTED" } as const;

it("recovers a lost publication response without posting twice", async () => {
  const submit = jest.fn().mockRejectedValue(new Error("500"));
  await submitAndVerify("c1", submit, async () => ({ data: submitted, isError: false }));
  expect(submit).toHaveBeenCalledTimes(1);
});

it("rejects stale or unrelated data after an empty response", async () => {
  for (const result of [{ data: submitted, isError: true }, { data: { ...submitted, id: "c2" }, isError: false }]) {
    await expect(submitAndVerify("c1", async () => undefined, async () => result)).rejects.toThrow();
  }
});

const dto = { system: "MANUAL", label: "Uji", isManual: true, needsPrescription: false, needsReferral: false } as const;
function diagnosisApi() {
  return { getDiagnosis: jest.fn(), createDiagnosis: jest.fn(), updateDiagnosis: jest.fn() };
}

it("does not overwrite a diagnosis after a create conflict", async () => {
  const api = diagnosisApi();
  api.getDiagnosis.mockResolvedValue(null);
  api.createDiagnosis.mockRejectedValue({ statusCode: 409 });
  await expect(saveDiagnosis(api, "c1", dto)).rejects.toMatchObject({ statusCode: 409 });
  expect(api.updateDiagnosis).not.toHaveBeenCalled();
});

it("reuses the same diagnosis and updates only changed content for this session", async () => {
  const api = diagnosisApi();
  api.getDiagnosis.mockResolvedValue({ ...dto, consultationId: "c1", id: "dx", clinicalNotes: "Privat" });
  api.updateDiagnosis.mockResolvedValue({ ...dto, consultationId: "c1", id: "dx", label: "Revisi" });
  await saveDiagnosis(api, "c1", dto);
  expect(api.updateDiagnosis).not.toHaveBeenCalled();
  await expect(saveDiagnosis(api, "c2", dto)).rejects.toThrow();
  await saveDiagnosis(api, "c1", { ...dto, label: "Revisi" });
  expect(api.updateDiagnosis).toHaveBeenCalledTimes(1);
  expect(api.createDiagnosis).not.toHaveBeenCalled();
});

import { toSafeHttpError } from "@/api/http/response";

it.each([
  [409, { code: "CRITICAL_ALERT_UNACKNOWLEDGED", error: "Conflict" }, "Tinjau peringatan kritis dan isi alasan konfirmasi.", false],
  [409, { message: "A CRITICAL alert for this consultation must be acknowledged with a reason before result submission." }, "Tinjau peringatan kritis dan isi alasan konfirmasi.", false],
  [422, { message: "A reason of at least 10 characters is required to decline follow-up for a high-risk consultation" }, "Tuliskan alasan tanpa tindak lanjut dalam minimal 10 karakter.", true],
] as const)("preserves actionable publication feedback for %s even if refresh fails", async (status, body, message, needsReason) => {
  const submit = jest.fn().mockRejectedValue(toSafeHttpError(status, body));
  const refresh = jest.fn().mockRejectedValue(new Error("offline"));
  await expect(submitAndVerify("c1", submit, refresh)).rejects.toMatchObject({ message, needsReason });
  expect(submit).toHaveBeenCalledTimes(1);
  expect(refresh).toHaveBeenCalledTimes(1);
});
