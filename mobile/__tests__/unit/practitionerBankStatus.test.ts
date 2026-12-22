import { bankStatus } from "@/features/practitioner/bankStatus";

it.each([
  ["BLOCKED", "Diblokir"], ["REVOKED", "Dicabut"], ["REJECTED", "Ditolak"],
  ["NOT_CONFIGURED", "Belum diatur"], [undefined, "Status belum tersedia"],
])("distinguishes bank status %s", (status, label) => {
  expect(bankStatus(status)).toBe(label);
});
