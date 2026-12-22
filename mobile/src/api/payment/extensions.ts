import { z } from "zod";
import { apiRequest } from "../client";
import { matchingService } from "../matching.service";
import { withQueryParams } from "../response";

const extensionCatalog = z.array(z.object({
  id: z.string().min(1),
  kind: z.literal("EXTENSION"),
  status: z.literal("PUBLISHED"),
  additionalDurationMinutes: z.number().int().positive(),
  applicablePackageIds: z.array(z.string()),
  rates: z.array(z.object({ practitionerType: z.string(), currency: z.string() })),
}));

export async function resolveExtensionProduct(
  requestId: string, consultationId: string, minutes: number, signal: AbortSignal,
) {
  const request = await matchingService.getMatchingRequest(requestId, signal);
  if (request.consultationId && request.consultationId !== consultationId) {
    throw new Error("Paket tidak sesuai dengan sesi ini.");
  }
  const selection = request.packageSelection;
  if (!selection) return null;
  const { productId: packageId, practitionerType } = selection;
  const products = await apiRequest(withQueryParams("/services/extensions", { packageId, practitionerType }), {
    signal,
    adapter: value => extensionCatalog.parse(value),
  });
  const matches = products.filter(product => product.additionalDurationMinutes === minutes &&
    product.applicablePackageIds.includes(packageId) &&
    product.rates.some(rate => rate.practitionerType === practitionerType && rate.currency === "IDR"));
  if (matches.length !== 1) throw new Error("Pilihan perpanjangan belum dapat dipastikan.");
  return matches[0].id;
}
