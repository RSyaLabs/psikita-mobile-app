import { z } from "zod";
import { apiRequest } from "./client";
import { zodAdapter } from "./response";
import {
  AcceptPayoutAgreementResponseDto,
  PayoutBankAccountStatusDto,
  SavePayoutBankAccountDto,
  SavePayoutBankAccountResponseDto,
  SubmitPayoutTaxProfileResponseDto,
} from "@/types/api";

export const payoutBankAccountStatusSchema = z.union([
  z.object({ status: z.literal("NOT_CONFIGURED") }).passthrough(),
  z
    .object({
      id: z.string(),
      status: z.enum(["PENDING", "VERIFIED", "REJECTED", "REVOKED"]),
      verifiedAt: z.string().datetime().nullable(),
    })
    .passthrough(),
]);

export const savePayoutBankAccountResponseSchema = z
  .object({ id: z.string(), status: z.string() })
  .passthrough();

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
  practitionerId: z.string(),
  currency: z.string(),
  summary: z
    .object({
      pending: z.number().int(),
      available: z.number().int(),
      locked: z.number().int(),
      paidOut: z.number().int(),
    })
    .strict(),
  items: z.array(
    z
      .object({
        id: z.string(),
        kind: z.enum([
          "SESSION",
          "OVERTIME",
          "REFUND_CLAWBACK",
          "ADJUSTMENT",
        ]),
        status: z.enum(["PENDING", "AVAILABLE", "LOCKED", "PAID_OUT", "VOID"]),
        amount: z.number().int(),
        currency: z.string(),
        releaseAt: z.string().datetime(),
        createdAt: z.string().datetime(),
      })
      .strict(),
  ),
  nextCursor: z.string().optional(),
}).strict();

export type PractitionerEarningsDto = z.infer<typeof practitionerEarningsSchema>;

export const practitionerTaxProfileSchema = z.object({
  practitionerId: z.string(),
  configured: z.boolean(),
  npwpVerified: z.boolean(),
}).passthrough();

export const submitPayoutTaxProfileResponseSchema = z
  .object({
    practitionerId: z.string(),
    npwp: z.string(),
    npwpVerified: z.boolean(),
  })
  .passthrough();

export const acceptPayoutAgreementResponseSchema = z
  .object({
    practitionerId: z.string(),
    agreementVersion: z.string(),
    status: z.string(),
  })
  .passthrough();

export type PractitionerTaxProfileDto = z.infer<
  typeof practitionerTaxProfileSchema
>;

export const practitionerStatementItemSchema = z.object({
  id: z.string(),
  documentType: z.string(),
  templateVersion: z.string(),
  practitionerId: z.string(),
  period: z.string(),
  status: z.enum(["DRAFT", "FINAL"]),
  policyVersion: z.string(),
  policyApprovalStatus: z.string(),
  checksum: z.string(),
  supersedesId: z.string().nullable(),
  createdAt: z.string().datetime(),
}).passthrough();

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
  async getMyBankAccountStatus(
    signal?: AbortSignal,
  ): Promise<PayoutBankAccountStatusDto> {
    return apiRequest<PayoutBankAccountStatusDto>("/payout/bank-account/me", {
      method: "GET",
      signal,
      adapter: zodAdapter(payoutBankAccountStatusSchema),
    });
  },

  /**
   * Mendaftarkan atau memperbarui rekening bank milik praktisi untuk pencairan insentif.
   * Rekening yang dikirim akan berstatus PENDING hingga diverifikasi secara server-side.
   */
  async saveMyBankAccount(
    dto: SavePayoutBankAccountDto,
  ): Promise<SavePayoutBankAccountResponseDto> {
    const validatedDto = savePayoutBankAccountSchema.parse(dto);

    return apiRequest<SavePayoutBankAccountResponseDto>(
      "/payout/bank-account/me",
      {
        method: "PUT",
        body: JSON.stringify(validatedDto),
        adapter: zodAdapter(savePayoutBankAccountResponseSchema),
      },
    );
  },

  /**
   * Kirim data NPWP profil pajak praktisi (PUT /payout/tax-profile/me).
   */
  async submitTaxProfile(
    dto: { npwp: string },
  ): Promise<SubmitPayoutTaxProfileResponseDto> {
    const cleanedNpwp = dto.npwp.replace(/[^\d]/g, "");
    if (cleanedNpwp.length !== 15 && cleanedNpwp.length !== 16) {
      throw new Error("Nomor NPWP harus terdiri dari 15 atau 16 digit.");
    }
    const normalizedNpwp =
      cleanedNpwp.length === 15 ? `0${cleanedNpwp}` : cleanedNpwp;
    return apiRequest<SubmitPayoutTaxProfileResponseDto>(
      "/payout/tax-profile/me",
      {
        method: "PUT",
        body: JSON.stringify({ npwp: normalizedNpwp }),
        adapter: zodAdapter(submitPayoutTaxProfileResponseSchema),
      },
    );
  },

  /**
   * Setujui perjanjian pencairan insentif praktisi (POST /payout/agreements/accept).
   */
  async acceptPayoutAgreement(): Promise<AcceptPayoutAgreementResponseDto> {
    return apiRequest<AcceptPayoutAgreementResponseDto>(
      "/payout/agreements/accept",
      {
        method: "POST",
        adapter: zodAdapter(acceptPayoutAgreementResponseSchema),
      },
    );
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
  ): Promise<ArrayBuffer> {
    const normalizedId = statementId.trim();
    if (!normalizedId) {
      throw new Error("Statement ID wajib diisi.");
    }
    return apiRequest<ArrayBuffer>(
      `/statements/me/${encodeURIComponent(normalizedId)}/download`,
      {
        method: "GET",
        signal,
        responseType: "arrayBuffer",
        adapter: (value) => {
          if (!(value instanceof ArrayBuffer)) {
            throw new Error("INVALID_RESPONSE");
          }
          return value;
        },
      },
    );
  },
};
