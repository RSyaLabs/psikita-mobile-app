import { apiRequest, setAuthTokens, getAuthToken } from "@/api/client";
import { secureStorage } from "@/utils/storage";

const originalFetch = global.fetch;
const adapter = (value: unknown) => value;
const response = (status: number, value: unknown) => ({
  ok: status === 200, status, json: async () => value,
  headers: { get: (key: string) => key === "content-type" ? "application/json" : null },
});
beforeEach(async () => {
  jest.spyOn(secureStorage, "setItem").mockResolvedValue(undefined);
  jest.spyOn(secureStorage, "removeItem").mockResolvedValue(undefined);
  await setAuthTokens({ accessToken: "old", refreshToken: "previous" });
});
afterEach(async () => {
  global.fetch = originalFetch;
  await setAuthTokens(null);
  jest.restoreAllMocks();
});

it("reuses a completed refresh when a concurrent request returns a late 401", async () => {
  let release!: (value: unknown) => void;
  const late = new Promise(resolve => { release = resolve; });
  const fetch = jest.fn().mockReturnValueOnce(late)
    .mockResolvedValueOnce(response(401, {}))
    .mockResolvedValueOnce(response(200, { accessToken: "new", refreshToken: "next" }))
    .mockResolvedValue(response(200, { ok: true }));
  global.fetch = fetch;
  const first = apiRequest("/consultations", { adapter });
  await apiRequest("/patients/me", { adapter });
  release(response(401, {}));
  await expect(first).resolves.toEqual({ ok: true });
  expect(fetch.mock.calls.filter(([url]) => url.endsWith("/auth/refresh"))).toHaveLength(1);
  expect(await getAuthToken()).toBe("new");
});

it("does not replay a late request for a different account", async () => {
  const fetch = jest.fn().mockImplementationOnce(async () => {
    await setAuthTokens({ accessToken: "other", refreshToken: "other-refresh" });
    return response(401, {});
  });
  global.fetch = fetch;
  await expect(apiRequest("/consultations", { adapter })).rejects.toMatchObject({ error: "AUTH_CONTEXT_CHANGED" });
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("disables HTTP caching on GET requests to avoid stale 304 responses", async () => {
  const fetch = jest.fn().mockResolvedValue(response(200, []));
  global.fetch = fetch;
  await apiRequest("/follow-ups/me", { adapter });
  expect(fetch).toHaveBeenCalledWith(
    expect.stringContaining("/follow-ups/me"),
    expect.objectContaining({
      cache: "no-store",
      headers: expect.objectContaining({
        "Cache-Control": "no-store",
        Pragma: "no-cache",
      }),
    }),
  );
});
