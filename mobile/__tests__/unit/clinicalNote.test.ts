import { ApiError } from "@/api/client";
import { reconcileClinicalNote } from "@/features/session-results/clinicalNote";
import type { NoteResponseDto } from "@/types/api";

const soap = { subjective: "S", objective: "O", assessment: "A", plan: "P" };
const draft: NoteResponseDto = {
  id: "n", consultationId: "c", createdAt: "2026-12-14T12:00:00Z",
  version: 1, status: "DRAFT", contentType: "soap", soap,
};
const completed = { ...draft, version: 2, status: "COMPLETED" } as const;
function actions() {
  return {
    create: jest.fn().mockResolvedValue(draft),
    update: jest.fn(),
    finalize: jest.fn().mockResolvedValue(completed),
    remember: jest.fn(),
  };
}

it("uses the saved draft's new version after editing a failed submission", async () => {
  const ops = actions();
  const revision = { ...soap, plan: "Revisi" };
  ops.update.mockResolvedValue({ ...draft, version: 2, soap: revision });
  ops.finalize.mockResolvedValue({ ...completed, version: 3, soap: revision });
  await reconcileClinicalNote("c", revision, [draft], draft, ops);
  expect(ops.create).not.toHaveBeenCalled();
  expect(ops.update).toHaveBeenCalledWith("n", 1);
  expect(ops.finalize).toHaveBeenCalledWith("n", 2);
  expect(ops.remember).toHaveBeenLastCalledWith(expect.objectContaining({ version: 3 }));
});

it("recovers a lost create response from the consultation list", async () => {
  const ops = actions();
  await reconcileClinicalNote("c", soap, [draft], undefined, ops);
  expect(ops.create).not.toHaveBeenCalled();
  expect(ops.finalize).toHaveBeenCalledWith("n", 1);
});

it("does not finalize again if the first response was lost", async () => {
  const ops = actions();
  await reconcileClinicalNote("c", soap, [completed], draft, ops);
  expect(ops.finalize).not.toHaveBeenCalled();
  expect(ops.remember).toHaveBeenCalledWith(completed);
});

it.each([
  { ...draft, version: 2 },
  { ...draft, consultationId: "other" },
  { ...draft, id: "other" },
  { ...draft, version: undefined },
  { ...draft, soap: { ...soap, assessment: "Other" } },
  completed,
])("blocks writing when previous content, identity or version changed %#", async current => {
  const ops = actions();
  await expect(reconcileClinicalNote("c", { ...soap, plan: "Revisi" }, [current], draft, ops)).rejects.toThrow();
  expect(ops.update).not.toHaveBeenCalled();
  expect(ops.create).not.toHaveBeenCalled();
  expect(ops.finalize).not.toHaveBeenCalled();
});

it.each([{ ...completed, id: "other" }, { ...completed, consultationId: "other" }, draft, undefined])(
  "rejects unconfirmed finalization %#", async result => {
    const ops = actions();
    ops.finalize.mockResolvedValue(result);
    await expect(reconcileClinicalNote("c", soap, [], undefined, ops)).rejects.toThrow();
    expect(ops.remember).toHaveBeenCalledTimes(1);
  },
);

it("reloads latest notes before retrying finalize on 500 DeadlockException and short-circuits if already finalized", async () => {
  const opsAlreadyDone = {
    ...actions(),
    finalize: jest.fn().mockRejectedValue(new ApiError("Deadlock", 500)),
    reload: jest.fn().mockResolvedValue([completed]),
  };
  await reconcileClinicalNote("c", soap, [draft], draft, opsAlreadyDone);
  expect(opsAlreadyDone.reload).toHaveBeenCalledTimes(1);
  expect(opsAlreadyDone.finalize).toHaveBeenCalledTimes(1);
  expect(opsAlreadyDone.remember).toHaveBeenLastCalledWith(completed);

  const opsRetryDraft = {
    ...actions(),
    finalize: jest
      .fn()
      .mockRejectedValueOnce(new ApiError("Deadlock", 500))
      .mockResolvedValueOnce({ ...completed, version: 3 }),
    reload: jest.fn().mockResolvedValue([{ ...draft, version: 2 }]),
  };
  await reconcileClinicalNote("c", soap, [draft], draft, opsRetryDraft);
  expect(opsRetryDraft.reload).toHaveBeenCalledTimes(1);
  expect(opsRetryDraft.finalize).toHaveBeenNthCalledWith(1, "n", 1);
  expect(opsRetryDraft.finalize).toHaveBeenNthCalledWith(2, "n", 2);
  expect(opsRetryDraft.remember).toHaveBeenLastCalledWith(expect.objectContaining({ version: 3 }));
});

it.each([
  [draft],
  [{ ...draft, version: 2 }, { ...completed, version: 3 }],
])("does not retry against stale or ambiguous note versions %#", async (...rows) => {
  const current = { ...draft, version: 2 };
  const ops = {
    ...actions(),
    finalize: jest.fn().mockRejectedValue(new ApiError("Deadlock", 500)),
    reload: jest.fn().mockResolvedValue(rows),
  };
  await expect(reconcileClinicalNote("c", soap, [current], current, ops)).rejects.toThrow();
  expect(ops.finalize).toHaveBeenCalledTimes(1);
});
