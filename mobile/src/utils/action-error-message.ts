import { ApiError } from "@/api/response";

export function actionErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.statusCode === 429) {
      return "Terlalu banyak percobaan. Tunggu sebentar, lalu coba lagi.";
    }
    if (error.statusCode === 408 || error.error === "TIMEOUT" || error.error === "NETWORK_ERROR") {
      return "Periksa koneksi internet Anda, lalu coba lagi.";
    }
  }
  return fallback;
}
