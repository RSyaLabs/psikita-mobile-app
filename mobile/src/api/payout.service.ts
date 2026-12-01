import { z } from "zod";
import { apiRequest } from "./client";
import { zodAdapter, noContentAdapter } from "./response";
import {
  PayoutBankAccountStatusDto,
  SavePayoutBankAccountDto,
} from "@/types/api";

export const payoutBankAccountStatusSchema = z.object({
  status: z.enum([
    "NOT_CONFIGURED",
    "PENDING",
    "VERIFIED",
    "BLOCKED",
    "REJECTED",
    "REVOKED",
  ]),
  bankCode: z.string().optional(),
  accountNumber: z.string().optional(),
  accountName: z.string().optional(),
  updatedAt: z.string().optional(),
});

export const savePayoutBankAccountSchema = z.object({
  bankCode: z.string().trim().min(1, "Bank wajib dipilih"),
  accountNumber: z
    .string()
    .trim()
    .min(5, "Nomor rekening minimal 5 digit")
    .regex(/^\d+$/, "Nomor rekening hanya boleh berisi angka"),
  accountName: z.string().trim().min(2, "Nama pemilik rekening wajib diisi"),
});

export const practitionerEarningsSchema = z.object({
  currency: z.string().default("IDR"),
  summary: z.object({
    pending: z.number(),
    available: z.number(),
    locked: z.number(),
    paidOut: z.number(),
    withheldTotal: z.number(),
    totalGross: z.number(),
  }),
  entries: z.array(
    z.object({
      id: z.string(),
      kind: z.string(),
      amount: z.number(),
      currency: z.string(),
      status: z.string(),
      releaseAt: z.string(),
      createdAt: z.string(),
    }),
  ),
  payoutHistory: z.array(
    z.object({
      itemId: z.string(),
      runId: z.string(),
      period: z.string(),
      status: z.string(),
      gross: z.number(),
      pph21: z.number(),
      bpjs: z.number(),
      payoutFee: z.number(),
      takeHome: z.number(),
      currency: z.string(),
      createdAt: z.string(),
    }),
  ),
});

export type PractitionerEarningsDto = z.infer<typeof practitionerEarningsSchema>;

export const practitionerTaxProfileSchema = z.object({
  practitionerId: z.string(),
  npwpVerified: z.boolean(),
});

export type PractitionerTaxProfileDto = z.infer<
  typeof practitionerTaxProfileSchema
>;

export const practitionerStatementItemSchema = z.object({
  id: z.string(),
  practitionerId: z.string().optional(),
  period: z.string(),
  documentType: z.string().optional(),
  policyVersion: z.string().optional(),
  status: z.string(),
  checksum: z.string().optional(),
  createdAt: z.string(),
  templateVersion: z.string(),
});

export type PractitionerStatementItemDto = z.infer<
  typeof practitionerStatementItemSchema
>;

export function maskAccountNumber(accountNumber?: string): string {
  if (!accountNumber) return "";
  const cleaned = accountNumber.trim();
  if (cleaned.length <= 4) return cleaned;
  const lastFour = cleaned.substring(cleaned.length - 4);
  return `••••••${lastFour}`;
}

export const payoutService = {
  /**
   * Mengambil status verifikasi rekening bank milik praktisi yang sedang login.
   * Tidak memerlukan otoritas admin.
   */
  async getMyBankAccountStatus(): Promise<PayoutBankAccountStatusDto> {
    return apiRequest<PayoutBankAccountStatusDto>("/payout/bank-account/me", {
      method: "GET",
      adapter: zodAdapter(payoutBankAccountStatusSchema),
    });
  },

  /**
   * Mendaftarkan atau memperbarui rekening bank milik praktisi untuk pencairan insentif.
   * Rekening yang dikirim akan berstatus PENDING hingga diverifikasi secara server-side.
   */
  async saveMyBankAccount(
    dto: SavePayoutBankAccountDto,
  ): Promise<PayoutBankAccountStatusDto> {
    const validatedDto = savePayoutBankAccountSchema.parse(dto);

    return apiRequest<PayoutBankAccountStatusDto>("/payout/bank-account/me", {
      method: "PUT",
      body: JSON.stringify(validatedDto),
      adapter: zodAdapter(payoutBankAccountStatusSchema),
    });
  },

  /**
   * Kirim data NPWP profil pajak praktisi (PUT /payout/tax-profile/me).
   */
  async submitTaxProfile(dto: { npwp: string }): Promise<void> {
    const cleanedNpwp = dto.npwp.replace(/[^\d]/g, "");
    if (cleanedNpwp.length !== 15 && cleanedNpwp.length !== 16) {
      throw new Error("Nomor NPWP harus terdiri dari 15 atau 16 digit.");
    }
    const normalizedNpwp =
      cleanedNpwp.length === 15 ? `0${cleanedNpwp}` : cleanedNpwp;
    await apiRequest<void>("/payout/tax-profile/me", {
      method: "PUT",
      body: JSON.stringify({ npwp: normalizedNpwp }),
      adapter: noContentAdapter,
    });
  },

  /**
   * Setujui perjanjian pencairan insentif praktisi (POST /payout/agreements/accept).
   */
  async acceptPayoutAgreement(): Promise<void> {
    await apiRequest<void>("/payout/agreements/accept", {
      method: "POST",
      adapter: noContentAdapter,
    });
  },

  /**
   * Ringkasan pendapatan dan riwayat pencairan praktisi yang sedang login.
   */
  async getMyEarnings(signal?: AbortSignal): Promise<PractitionerEarningsDto> {
    return apiRequest<PractitionerEarningsDto>("/payout/earnings/me", {
      method: "GET",
      signal,
      adapter: zodAdapter(practitionerEarningsSchema),
    });
  },

  /**
   * Status verifikasi profil pajak praktisi yang sedang login.
   */
  async getMyTaxProfile(
    signal?: AbortSignal,
  ): Promise<PractitionerTaxProfileDto> {
    return apiRequest<PractitionerTaxProfileDto>("/payout/tax-profile/me", {
      method: "GET",
      signal,
      adapter: zodAdapter(practitionerTaxProfileSchema),
    });
  },

  /**
   * Daftar laporan pendapatan (statement) praktisi yang sedang login.
   */
  async getMyStatements(
    signal?: AbortSignal,
  ): Promise<PractitionerStatementItemDto[]> {
    return apiRequest<PractitionerStatementItemDto[]>("/statements/me", {
      method: "GET",
      signal,
      adapter: zodAdapter(z.array(practitionerStatementItemSchema)),
    });
  },

  /**
   * Unduh dokumen/metadata statement pencairan milik praktisi yang sedang login.
   */
  async downloadMyStatement(
    statementId: string,
    signal?: AbortSignal,
  ): Promise<unknown> {
    const normalizedId = statementId.trim();
    if (!normalizedId) {
      throw new Error("Statement ID wajib diisi.");
    }
    return apiRequest<unknown>(
      `/statements/me/${encodeURIComponent(normalizedId)}/download`,
      {
        method: "GET",
        signal,
        adapter: (v) => v,
      },
    );
  },
};
