import { refundStatusLabel } from "../../src/features/refund/status";

it("membedakan persetujuan, transfer gagal, dan penyelesaian", () => {
  expect(refundStatusLabel("APPROVED")).toBe("Disetujui");
  expect(refundStatusLabel("TRANSFER_FAILED")).toBe("Transfer gagal");
  expect(refundStatusLabel("COMPLETED")).toBe("Pengembalian dana selesai");
});

it("tidak mengarang status jika server mengirim nilai baru", () => {
  expect(refundStatusLabel("UNKNOWN")).toBe("Status belum tersedia");
});
