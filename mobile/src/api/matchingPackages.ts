import { z } from "zod";
import { apiRequest } from "./client";
import { matchingResponseAdapter } from "./adapters/matching";
import type { MatchingResponseDto } from "@/types/api";
import { ticketStatus } from "@/utils/matching-allocation";

const text = z.string().trim().min(1);
const product = z.object({
  id: text, kind: z.literal("PACKAGE"), status: z.literal("PUBLISHED"),
  name: text, description: z.string(), version: z.number().int().positive(),
});
const quote = z.object({
  quoteId: text, matchingRequestId: text, patientId: text, product,
  practitionerType: z.enum(["PSYCHOLOGIST", "PSYCHIATRIST"]),
  amount: z.number().finite().nonnegative(), currency: z.literal("IDR"), expiresAt: text,
});
export type PackageQuote = z.infer<typeof quote>;
type PackageOption = z.infer<typeof product>;

export function packageOptions(id: string, signal: AbortSignal) {
  return apiRequest<PackageOption[]>(`/matching-requests/${encodeURIComponent(id)}/package-options`, {
    signal, adapter: value => product.array().parse(value),
  });
}

function assertQuote(ticket: MatchingResponseDto, option: PackageOption, price: PackageQuote) {
  if (ticketStatus(ticket.status) !== "AWAITING_PACKAGE_SELECTION" || ticket.packageSelection ||
      price.matchingRequestId !== ticket.id || price.patientId !== ticket.patientId ||
      price.practitionerType !== ticket.clinicalRequirements?.practitionerType ||
      price.product.id !== option.id || price.product.version !== option.version ||
      !(Date.parse(price.expiresAt) > Date.now())) {
    throw new Error("Periksa kembali harga paket.");
  }
}

export function requestQuote(ticket: MatchingResponseDto, option: PackageOption) {
  return apiRequest<PackageQuote>(`/matching-requests/${encodeURIComponent(ticket.id)}/package-quotes`, {
    method: "POST", body: JSON.stringify({ packageId: option.id }),
    adapter: value => {
      const price = quote.parse(value);
      assertQuote(ticket, option, price);
      return price;
    },
  });
}

export function selectPackage(ticket: MatchingResponseDto, price: PackageQuote) {
  assertQuote(ticket, price.product, price);
  return apiRequest<MatchingResponseDto>(`/matching-requests/${encodeURIComponent(ticket.id)}/package-selection`, {
    method: "POST", body: JSON.stringify({ quoteId: price.quoteId }),
    adapter: value => {
      const updated = matchingResponseAdapter(ticket.id)(value);
      const chosen = updated.packageSelection;
      if (updated.patientId !== ticket.patientId || updated.triageId !== ticket.triageId ||
          chosen?.quoteId !== price.quoteId || chosen.productId !== price.product.id ||
          chosen.amount !== price.amount || chosen.currency !== price.currency ||
          chosen.version !== price.product.version || chosen.practitionerType !== price.practitionerType) {
        throw new Error("Pilihan paket belum terkonfirmasi.");
      }
      return updated;
    },
  });
}
