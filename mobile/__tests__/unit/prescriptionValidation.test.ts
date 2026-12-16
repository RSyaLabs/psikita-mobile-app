import { toSafeHttpError } from "@/api/http/response";
import { prescriptionValidationHint } from "@/features/session-results/documentDraft";

function rejected(fields: string[]) {
  const messages = Object.fromEntries(fields.map(key => [key, { message: "invalid value" }]));
  return toSafeHttpError(422, { error: "Validation Failed", messages }, "/prescriptions");
}

it("preserves both Core prescription ID paths without copying validation values", () => {
  const failure = rejected(["consultationId", "items.0.medicationId", "other"]);
  expect(failure.details).toEqual(["consultationId", "items.0.medicationId"]);
  const hint = prescriptionValidationHint(failure.message, 1, failure.details);
  expect(hint).toMatch(/Sesi belum dapat dikaitkan/);
  expect(hint).toMatch(/obat ke-1/);
  expect(hint).not.toMatch(/invalid value|Id|UUID|items/);
});

it("identifies the right prescription row even when Core omits the index from its message", () => {
  const failure = rejected(["items.1.frequency", "items.9.dosage"]);
  expect(prescriptionValidationHint(failure.message, 2, failure.details)).toBe("Periksa frekuensi pada obat ke-2.");
});
