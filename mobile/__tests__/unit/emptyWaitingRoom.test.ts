import { matchingService } from "@/api/matching.service";
import { apiRequest } from "@/api/client";
import { toSafeHttpError } from "@/api/http/response";

jest.mock("@/api/client", () => ({ apiRequest: jest.fn() }));

it("treats a first patient's missing ticket as a successful empty snapshot", async () => {
  jest.mocked(apiRequest).mockRejectedValueOnce(
    toSafeHttpError(404, { code: "MATCHING_REQUEST_NOT_FOUND" }),
  );
  await expect(matchingService.getMyWaitingRoomStatus()).resolves.toBeNull();
});

it.each([404, 403, 408, 500])("keeps unrelated HTTP %i failures blocking", async status => {
  const error = toSafeHttpError(status, { code: status === 404 ? "ROUTE_NOT_FOUND" : "MATCHING_REQUEST_NOT_FOUND" });
  jest.mocked(apiRequest).mockRejectedValueOnce(error);
  await expect(matchingService.getMyWaitingRoomStatus()).rejects.toBe(error);
});
