import type { ConsultationResponseDto } from "@/types/api";
import { ApiError } from "@/api/response";

export class PublicationRejected extends Error {
  constructor(message: string, readonly needsReason = false) {
    super(message);
  }
}

function rejection(error: unknown) {
  if (!(error instanceof ApiError)) return;
  const message = error.message.toLowerCase();
  if (error.statusCode === 409 && (message.includes("critical") ||
    error.error === "CRITICAL_ALERT_UNACKNOWLEDGED")) {
    return new PublicationRejected("Tinjau peringatan kritis dan isi alasan konfirmasi.");
  }
  if (error.statusCode !== 422) return;
  if (message.includes("reason") && message.includes("follow-up")) {
    return new PublicationRejected("Tuliskan alasan tanpa tindak lanjut dalam minimal 10 karakter.", true);
  }
  if (message.includes("prescription is required")) return new PublicationRejected("Lengkapi resep untuk sesi ini.");
  if (message.includes("referral is required")) return new PublicationRejected("Lengkapi rujukan untuk sesi ini.");
  if (message.includes("diagnosis is required")) return new PublicationRejected("Lengkapi diagnosis terlebih dahulu.");
  if (message.includes("finalized consultation note")) return new PublicationRejected("Selesaikan catatan klinis terlebih dahulu.");
}

export function publicationConfirmed(
  result: Pick<ConsultationResponseDto, "id" | "status" | "resultStatus"> | undefined,
  consultationId: string,
) {
  return result?.id === consultationId && result.status === "FINISHED" &&
    result.resultStatus === "RESULT_SUBMITTED";
}

export function validAdvice(value: string) {
  const length = value.trim().length;
  return length >= 5 && length <= 4000;
}

type Publication = Pick<ConsultationResponseDto, "id" | "status" | "resultStatus">;

export async function submitAndVerify(
  consultationId: string,
  submit: () => Promise<Publication | undefined>,
  reload: () => Promise<{ data?: Publication; isError: boolean }>,
) {
  let failure: PublicationRejected | undefined;
  try {
    if (publicationConfirmed(await submit(), consultationId)) return;
  } catch (error) {
    failure = rejection(error);
  }
  const refreshed = await reload().catch(() => undefined);
  if (!refreshed || refreshed.isError || !publicationConfirmed(refreshed.data, consultationId)) {
    if (failure) throw failure;
    throw new Error("Publikasi belum terkonfirmasi.");
  }
}
