import { diagnosis } from "@/api/consultation/diagnosis";
import { carePlanService } from "@/api/careplan.service";
import { diagnosisCodesService } from "@/api/diagnosis-codes.service";
import { ApiError } from "@/api/response";
import { saveDiagnosis } from "@/features/session-results/diagnosis";

const mockHttp = jest.fn();
jest.mock("@/api/client", () => ({
  ApiError: jest.requireActual("@/api/response").ApiError,
  apiRequest: (path: string, config: { adapter: (raw: unknown) => unknown }) =>
    mockHttp(path, config).then(config.adapter),
}));
const input = {
  system: "MANUAL", label: "Evaluasi QA", isManual: true,
  needsPrescription: false, needsReferral: false,
} as const;
const record = { id: "dx", consultationId: "s", ...input };
const missing = new ApiError("Diagnosis not found for consultation s", 404);
beforeEach(() => { mockHttp.mockReset(); });

it.each([null, {}, { ...record, consultationId: "other" }, { ...record, isManual: "false" },
  { ...record, id: undefined }, { ...record, system: "ICD10" }])(
  "does not interpret malformed or unrelated diagnosis data as an absent diagnosis %j", async data => {
    mockHttp.mockResolvedValueOnce(data);
    await expect(saveDiagnosis(diagnosis, "s", input)).rejects.toThrow();
    expect(mockHttp).toHaveBeenCalledTimes(1);
  });
it.each([new ApiError("Consultation with ID s not found", 404), new ApiError("Failure", 500)])(
  "does not attempt a write on lookup failure", async error => {
    mockHttp.mockRejectedValueOnce(error);
    await expect(saveDiagnosis(diagnosis, "s", input)).rejects.toThrow();
    expect(mockHttp).toHaveBeenCalledTimes(1);
  });
it("recovers after a 500 with one POST when the original write reached Core", async () => {
  mockHttp.mockRejectedValueOnce(missing).mockRejectedValueOnce(new ApiError("Failure", 500))
    .mockResolvedValueOnce(record);
  await expect(saveDiagnosis(diagnosis, "s", input)).resolves.toMatchObject(record);
  expect(mockHttp.mock.calls.map(([, options]) => options.method ?? "GET")).toEqual(["GET", "POST", "GET"]);
});
it.each([{}, { ...record, label: "Other" }, { ...record, needsPrescription: true }])(
  "does not accept a different diagnosis after creation %j", async raw => {
    mockHttp.mockRejectedValueOnce(missing).mockResolvedValueOnce(raw);
    await expect(saveDiagnosis(diagnosis, "s", input)).rejects.toThrow();
  });
it("clears an earlier code on manual revision without writing private clinical notes", async () => {
  mockHttp.mockResolvedValueOnce({ ...record, code: "A00", system: "ICD10", isManual: false, clinicalNotes: "private" })
    .mockResolvedValueOnce({ ...record, code: null, clinicalNotes: "private" });
  await saveDiagnosis(diagnosis, "s", input);
  expect(JSON.parse(mockHttp.mock.calls[1][1].body)).toEqual({ ...input, code: null });
});
it("validates diagnosis catalog entries against the requested classification", async () => {
  const item = { id: "a", label: "QA", code: "QA", category: "QA", system: "ICD10" };
  mockHttp.mockResolvedValue({ data: [item] });
  await expect(diagnosisCodesService.getDiagnosisCodes({ system: "ICD10" })).resolves.toEqual([item]);
  await expect(diagnosisCodesService.getDiagnosisCodes({ system: "DSM5" })).rejects.toThrow();
});
it.each([{}, { consultationId: "other", id: "p", goals: [], exercises: [], homework: [] },
  { consultationId: "s", id: "p", goals: [], exercises: [{}], homework: [] }])(
  "blocks incomplete or unrelated plans %j", async data => {
    mockHttp.mockResolvedValueOnce(data);
    await expect(carePlanService.getCarePlanByConsultation("s")).rejects.toThrow();
  });
it("only treats the Core missing-plan response as permission to create", async () => {
  mockHttp.mockRejectedValueOnce(new ApiError("Route unavailable", 404))
    .mockRejectedValueOnce(new ApiError("Care plan not found", 404));
  await expect(carePlanService.getCarePlanByConsultation("s")).rejects.toThrow();
  await expect(carePlanService.getCarePlanByConsultation("s")).resolves.toBeNull();
});

it.each([null, { ...record, consultationId: "other" }, { ...record, label: "Old" }])(
  "never continues publication after a timeout without an exact diagnosis match %j", async saved => {
    mockHttp.mockRejectedValueOnce(missing).mockRejectedValueOnce(new ApiError("Timeout", 408));
    if (saved) mockHttp.mockResolvedValueOnce(saved);
    else mockHttp.mockRejectedValueOnce(missing);
    await expect(saveDiagnosis(diagnosis, "s", input)).rejects.toThrow();
    expect(mockHttp.mock.calls.map(([, options]) => options.method ?? "GET")).toEqual(["GET", "POST", "GET"]);
  },
);
