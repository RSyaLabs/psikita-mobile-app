import { queueDetailMessage } from "@/features/matching/queueStatus";

const ready = { isFetching: false, isPaused: false, isError: false };

it("keeps a confirmed ticket visible during background refresh", () => {
  expect(queueDetailMessage({ ...ready, isFetching: true }, true)).toBeUndefined();
});

it.each([true, false])("offers recovery for unavailable details even with cached ticket (%s)", matches => {
  expect(queueDetailMessage({ ...ready, isPaused: true }, matches)).toMatch(/koneksi/);
  expect(queueDetailMessage({ ...ready, isError: true }, matches)).toMatch(/Coba lagi/);
});

it("distinguishes loading from a different consultation", () => {
  expect(queueDetailMessage({ ...ready, isFetching: true }, false)).toMatch(/Memeriksa/);
  expect(queueDetailMessage(ready, false)).toMatch(/belum ditemukan/);
});
