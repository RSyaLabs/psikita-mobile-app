type QueryState = { isFetching: boolean; isPaused: boolean; isError: boolean };

export function queueDetailMessage(detail: QueryState, ticketMatches: boolean) {
  if (ticketMatches && !detail.isError && !detail.isPaused) return;
  if (detail.isPaused) return "Periksa koneksi internet Anda, lalu coba lagi.";
  if (detail.isFetching) return "Memeriksa antrean…";
  if (detail.isError) return "Detail antrean belum bisa dimuat. Coba lagi tanpa mengisi ulang jawaban.";
  return "Antrean untuk konsultasi ini belum ditemukan.";
}
