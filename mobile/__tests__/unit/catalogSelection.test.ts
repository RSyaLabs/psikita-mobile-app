import { catalogSelection } from "@/features/payment/catalogSelection";
import type { PaymentMethodsDto } from "@/types/api";

const method = {
  name: "BRI Virtual Account", key: "VA_BRI", channelCode: "BRI", methodType: "VIRTUAL_ACCOUNT",
  available: true, providerVerified: false, feeBearer: "MERCHANT" as const,
  fee: { amount: 1732, currency: "IDR" }, totalPayable: { amount: 79000, currency: "IDR" },
};
function catalog(item = method): PaymentMethodsDto {
  return {
    schemaVersion: 1, currency: "IDR", generatedAt: "2026-12-15T10:00:00Z", estimate: true,
    baseAmount: { amount: 79000, currency: "IDR" },
    groups: [{ groupName: "VA", methodType: item.methodType, methods: [item] }],
  };
}
it("preserves the exact server fee, payer, verification and total", () => {
  expect(catalogSelection(catalog(), 79000, "VA_BRI").method).toEqual(method);
});
it("does not substitute the first channel or another bank", () => {
  expect(catalogSelection(catalog(), 79000, "").method).toBeUndefined();
  expect(catalogSelection(catalog(), 79000, "VA_BCA").method).toBeUndefined();
  expect(catalogSelection(catalog(), 79000, "VA_BRI", "VA_BCA").method).toBeUndefined();
});
it("ignores unavailable or stale choices", () => {
  expect(catalogSelection(catalog({ ...method, available: false }), 79000, method.key).method).toBeUndefined();
  expect(catalogSelection(catalog(), 80000, method.key).groups).toBeUndefined();
  expect(catalogSelection(undefined, 79000, method.key).groups).toBeUndefined();
  expect(catalogSelection({ ...catalog(), groups: [] }, 79000, method.key).method).toBeUndefined();
});
