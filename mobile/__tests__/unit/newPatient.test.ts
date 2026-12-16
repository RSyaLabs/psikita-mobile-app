import { apiRequest } from "@/api/client";
import { ApiError } from "@/api/response";
import { patientService } from "@/api/patient.service";

jest.mock("@/api/client", () => ({ apiRequest: jest.fn() }));

it("allows onboarding when a new account has no patient profile", async () => {
  jest.mocked(apiRequest).mockRejectedValueOnce(new ApiError("Missing", 404, "PATIENT_NOT_FOUND"));
  await expect(patientService.getMyProfile()).resolves.toBeNull();
});

it.each([404, 403, 503])("keeps unrelated error %i visible", async status => {
  const failure = new ApiError("Unavailable", status, "OTHER");
  jest.mocked(apiRequest).mockRejectedValueOnce(failure);
  await expect(patientService.getMyProfile()).rejects.toBe(failure);
});
