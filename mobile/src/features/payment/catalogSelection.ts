import type { PaymentMethodsDto } from "@/types/api";

export function catalogSelection(
  catalog: PaymentMethodsDto | undefined,
  amount: number | undefined,
  selectedKey: string,
  lockedChannel?: string,
) {
  const groups = catalog && catalog.baseAmount.amount === amount &&
    catalog.baseAmount.currency === "IDR" && catalog.currency === "IDR"
    ? catalog.groups : undefined;
  const methods = groups?.flatMap(group => group.methods) ?? [];
  const method = lockedChannel
    ? methods.find(item => item.key === lockedChannel ||
        item.channelCode.toUpperCase() === lockedChannel.toUpperCase())
    : methods.find(item => item.available && item.key === selectedKey);
  return { groups, method };
}
