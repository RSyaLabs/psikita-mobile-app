import { secureStorage } from "@/utils/storage";
import {
  clearDiagnosisDraft, clearLoadedDrafts, diagnosisDraftStore, EMPTY_DIAGNOSIS_DRAFT,
  loadPersistedDiagnosisDraft, persistDiagnosisDraft,
} from "@/utils/diagnosis-draft";

const key = "owner.session";
const original = { ...EMPTY_DIAGNOSIS_DRAFT, advice: "Isian lama" };
function deferRead() {
  let resolve!: (value: string) => void;
  const response = new Promise<string>(done => { resolve = done; });
  jest.spyOn(secureStorage, "getItem").mockReturnValueOnce(response);
  return () => resolve(JSON.stringify(original));
}

afterEach(async () => {
  jest.restoreAllMocks();
  await clearLoadedDrafts();
});

it("keeps edits made while an old draft is loading", async () => {
  const finish = deferRead();
  const reading = loadPersistedDiagnosisDraft(key);
  await persistDiagnosisDraft(key, { ...original, advice: "Isian baru" });
  finish();
  expect((await reading)?.advice).toBe("Isian baru");
  expect(diagnosisDraftStore.get(key)?.advice).toBe("Isian baru");
});

it.each(["logout", "published"])("cannot restore stale clinical data after %s", async reason => {
  const finish = deferRead();
  const reading = loadPersistedDiagnosisDraft(key);
  if (reason === "logout") await clearLoadedDrafts();
  else await clearDiagnosisDraft(key);
  finish();
  expect(await reading).toBeNull();
  expect(diagnosisDraftStore.has(key)).toBe(false);
});

it("does not read a draft being deleted", async () => {
  let finish!: () => void;
  jest.spyOn(secureStorage, "removeItem").mockReturnValueOnce(new Promise<void>(done => { finish = done; }));
  const get = jest.spyOn(secureStorage, "getItem").mockResolvedValueOnce(JSON.stringify(original));
  const deleting = clearDiagnosisDraft(key);
  const reading = loadPersistedDiagnosisDraft(key);
  finish();
  await deleting;
  expect(await reading).toBeNull();
  expect(get).not.toHaveBeenCalled();
});

it.each(["{", "null", "{}", "[]"])("treats invalid saved data as a read failure (%s)", async raw => {
  jest.spyOn(secureStorage, "getItem").mockResolvedValueOnce(raw);
  await expect(loadPersistedDiagnosisDraft(key)).rejects.toThrow();
  expect(diagnosisDraftStore.has(key)).toBe(false);
});
