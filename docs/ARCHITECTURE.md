# Peta kode mobile

Rute berada di mobile/app. Folder mobile/src/features menampung modul yang sudah dipisah dari layar.

- follow-up/contracts.ts memvalidasi rekomendasi, pemesanan, waktu server dan tanggal. HoldCountdown menampilkan sisa waktu pada checkout.
- session-results/diagnosis.ts memilih operasi berdasarkan diagnosis tersimpan. publication.ts memverifikasi hasil untuk sesi yang sama.
- consultation/JoiningRoom.tsx mengatur tampilan saat menunggu akses sesi.
- payment/hooks/usePaymentPolling.ts mengatur pemeriksaan status pembayaran.

Hook TanStack Query lama masih berada di src/hooks/queries dan transport di src/api. Migrasi modul lain serta pemisahan layar besar masih berjalan.

## Menelusuri layar yang sudah dipisah

Buka file rute di app dan ikuti ekspor default ke src/features. Komponen Screen menyusun tampilan. Hook di direktori yang sama mengatur interaksi. Untuk menelusuri alur konsultasi, mulai dari modul berikut.

- triage/useTriageForm dan useTriageQuestions menangani jawaban dan pertanyaan dari server.
- matching/MatchingScreen dan matching/war-room/WarRoomScreen memisahkan tampilan pasien dan praktisi.
- payment/CheckoutScreen dan PaymentScreen menggunakan hook pembuatan transaksi, instruksi, dan status. paymentParams.ts menyatukan tipe parameter pembayaran.
- consultation/patient/ChatRoomScreen dan consultation/practitioner/PractitionerChatScreen menjadi titik masuk percakapan.
- session-results/DiagnosisScreen memakai useResultSubmission, useResultDraft dan useClinicalSession. Tipe parameter bersama ada di diagnosisTypes.ts.
- src/components/practitioner/diagnosis memisahkan ringkasan ClinicalChecklist dan tindakan ResultActions dari CompleteSessionResultView.

Knip mencatat storage.native.ts sebagai titik masuk karena Metro memilih implementasi khusus platform saat membundel Android. Tes lama yang membaca sumber mengikuti ekspor rute melalui test-utils/readScreenSource.ts. Tes ini belum membuktikan interaksi pengguna.
