# Matriks kontrak yang ditinjau

| Fitur | Operasi | Aturan |
|---|---|---|
| Rujukan | GET /referral/nearest-facilities | Core lokal menambah includeReasons=true dan referralReasons per fasilitas. Ekstensi ini belum tercantum pada [kontrak staging 4.2.1](https://api.staging.seraphany.id/core/api-docs/json). |
| Riwayat | GET /follow-ups/me | Bedakan originConsultationId dan consultationId. BOOKED belum terkonfirmasi. |
| Pilih waktu | GET /follow-ups/{id}/slots?date= | Gunakan zona waktu dari respons dan slot tersedia. |
| Pindah jadwal | GET /practitioner/{id}/schedules?date= | Periksa ulang tanggal dan status sesi anak. |
| Booking | POST /follow-ups/{id}/book | Kirim slotStart dengan Idempotency-Key. Wajib ada consultationId, billingOrderId, holdExpiresAt. |
| Lepas slot | POST /follow-ups/{id}/release | Kunci per sesi lanjutan. Baca ulang BOOKED sebelum melepas dan ISSUED sesudahnya. Tes lokal memakai layanan tiruan. |
| Diagnosis | GET, POST, PUT /consultations/{id}/diagnosis | Baca sebelum menyimpan. Jangan otomatis menimpa data setelah konflik. |

## Audit operasi 15 Desember 2026

Skrip mobile/scripts/api-operation-audit.ts membaca sintaks TypeScript dalam app dan src secara rekursif. Audit menemukan 155 pemanggilan apiRequest dan 153 kombinasi metode serta path unik dalam staging-openapi.json. Angka 400 adalah jumlah path di dokumen acuan. Pemeriksaan mencakup metode, path, keberadaan body wajib, sebagian parameter query statis dan keberadaan respons sukses di spesifikasi. Bentuk lengkap DTO, otorisasi dan perilaku sistem berjalan perlu tes tersendiri. Panggilan fetch di transport tidak masuk hitungan.

| Alur | Kontrak yang diperiksa | Hasil |
|---|---|---|
| Penugasan | GET /consultations/{consultationId}/assessments/instruments | Ambil katalog khusus konsultasi aktif dengan kode dan versi |
| Pengisian | GET /psychometrics/types/{code}/form?version= | Gunakan versi penugasan. Tolak versi berbeda |
| Penolakan | POST /consultations/{consultationId}/assessments/{assessmentId}/decline | Wajib ada reason 5–500 karakter. Konfirmasi DECLINED dengan kedua ID |
| Jawaban | POST /consultations/{consultationId}/assessments/{assessmentId}/answers | Konfirmasi COMPLETED dengan kedua ID |
| Resep | GET /patient/me/results lalu GET /patient/me/results/{consultationId} | Daftar harus memuat sesi terbit dan resep aktif. Detail dapat menerbitkan kode yang belum ada pada daftar. Abaikan kode dari sesi lain, kedaluwarsa atau tidak aktif |

Kontrak pembanding openapi.json tidak mendokumentasikan empat operasi notifikasi yang ada pada staging-openapi.json. GET /notifications, PATCH /notifications/{id}/read, GET /notification-preferences dan PATCH /notification-preferences/{category} perlu dipastikan pada versi produksi.

## Kebutuhan per layar

Metode yang tersedia di staging-openapi.json untuk operasi utama. Daftar ini memetakan kebutuhan produk. Implementasi dan selisih lokal dirinci di laporan AUDIT per modul. Ketersediaan metode belum membuktikan izin pengguna atau hasil uji staging.

| Layar | Operasi tersedia | Syarat |
|---|---|---|
| app/index.tsx | DELETE /user/me | Pulihkan peran sebelum memilih beranda |
| app/(auth)/login.tsx | POST /auth/password/login<br>POST /auth/refresh | Jangan gunakan sesi pengguna lama |
| app/(auth)/register.tsx | POST /auth/password/register<br>POST /auth/otp/verify | Verifikasi akun sesuai respons |
| app/(auth)/forgot-password.tsx | POST /auth/password/forgot | Tangani batas percobaan |
| app/(auth)/reset-password.tsx | POST /auth/password/reset | Konfirmasi keberhasilan sebelum masuk |
| app/(patient)/patient/assessment-result.tsx | GET /patient/me/assessments/{id} | Hasil asesmen milik pengguna |
| app/(patient)/patient/chat-room.tsx | POST /consultations/{consultationId}/join<br>GET /rooms/{roomId}/messages | Kirim hanya ketika sesi aktif |
| app/(patient)/patient/checkout.tsx | POST /consultations/{consultationId}/billing-orders/preview | Nominal dari server |
| app/(patient)/patient/community-detail.tsx | GET PATCH DELETE /posts/{id}<br>GET /posts/{id}/replies | Balasan sesuai posting |
| app/(patient)/patient/community.tsx | POST GET /posts | Pertahankan paginasi |
| app/(patient)/patient/dashboard.tsx | GET /patient/me/consultations<br>GET /matching-requests/waiting-room/me | Pisahkan sesi berjalan dan antrean |
| app/(patient)/patient/edit-profile.tsx | PATCH /user/profile<br>POST PUT GET DELETE /avatar/me | Segarkan profil setelah perubahan |
| app/(patient)/patient/follow-ups.tsx | GET /follow-ups/me<br>POST /follow-ups/{id}/book | Slot ditahan belum terkonfirmasi |
| app/(patient)/patient/help.tsx | Lokal | Bantuan lokal, periksa tautan |
| app/(patient)/patient/history.tsx | GET /patient/me/results<br>GET /patient/me/consultations | Pisahkan selesai dan terbit |
| app/(patient)/patient/matching.tsx | GET /matching-requests/{matchingRequestId} | Cocokkan tiket dan triase |
| app/(patient)/patient/notifications.tsx | GET /notifications<br>PATCH /notifications/{id}/read | Perbarui indikator setelah dibaca |
| app/(patient)/patient/onboarding.tsx | POST /identity/verification/didit/session<br>GET /identity/verification/me | Gunakan status terbaru |
| app/(patient)/patient/overtime-modal.tsx | POST /consultations/{consultationId}/billing-orders | Periksa jenis perpanjangan |
| app/(patient)/patient/payment-bpjs.tsx | POST /billing-orders/{orderId}/bpjs/eligibility<br>POST /billing-orders/{orderId}/bpjs/submit | Kelayakan belum membuktikan pembayaran |
| app/(patient)/patient/payment-regular.tsx | POST GET /payments<br>POST /payments/{paymentId}/sync<br>GET /payments/{paymentId}/invoice | Validasi identitas transaksi |
| app/(patient)/patient/prescription.tsx | PATCH GET DELETE /prescriptions/{prescriptionId} | Hanya resep yang sudah diterbitkan |
| app/(patient)/patient/profile.tsx | GET /patient/me<br>GET PATCH /me/communication-preferences | Isolasi cache akun |
| app/(patient)/patient/rating.tsx | POST /consultations/{consultationId}/feedback | Gunakan ID sesi selesai |
| app/(patient)/patient/referral.tsx | POST GET /consultation/referral/{referralId}/letter | Tampilkan surat ketika tersedia |
| app/(patient)/patient/refunds.tsx | POST GET /refunds<br>GET /refunds/{id} | Pertahankan relasi transaksi |
| app/(patient)/patient/security.tsx | PUT /user/password<br>POST /auth/logout | Bersihkan sesi lokal |
| app/(patient)/patient/self-screening.tsx | POST GET /patient/me/assessments<br>POST /patient/me/assessments/{id}/answers | Tanpa antrean War Room |
| app/(patient)/patient/session-summary.tsx | GET /patient/me/results/{consultationId} | Tanpa catatan privat |
| app/(patient)/patient/triage.tsx | POST /triage | Kirim sekali atas persetujuan |
| app/(patient)/patient/video-call.tsx | Lokal | Sembunyikan sampai media tersedia |
| app/(practitioner)/practitioner/chat.tsx | POST /consultations/{consultationId}/heartbeat<br>POST /consultations/{consultationId}/leave<br>POST /consultations/{consultationId}/finish | Bedakan keluar dan selesai |
| app/(practitioner)/practitioner/dashboard.tsx | GET /practitioner/me<br>GET POST /consultations | Tampilkan hasil tertunda |
| app/(practitioner)/practitioner/diagnosis.tsx | POST PUT GET /consultations/{consultationId}/diagnosis<br>POST /consultations/{consultationId}/result/submit<br>GET POST /prescriptions<br>POST GET /consultation/{consultationId}/referral | Periksa peran dan status sebelum publikasi |
| app/(practitioner)/practitioner/history.tsx | GET /payout/earnings/me<br>PUT GET /payout/bank-account/me | Pisahkan pendapatan dan pencairan |
| app/(practitioner)/practitioner/profile.tsx | GET /practitioner/me<br>PUT GET /practitioner/me/schedules | Pertahankan jadwal resmi |
| app/(practitioner)/practitioner/register.tsx | GET POST /practitioner<br>POST /practitioner/{practitionerId}/documents | Periksa dokumen dan status |
| app/(practitioner)/practitioner/war-room.tsx | GET /matching-requests/offers/me<br>POST /matching-requests/{matchingRequestId}/claim | Pastikan sesi sama dengan pasien |

## Peringatan klinis pada formulir hasil

- GET /cdss/patients/{patientId}/alerts memuat peringatan pasien. Mobile memfilter consultationId dan memblokir publikasi jika peringatan CRITICAL masih OPEN pada sesi tersebut.
- POST /cdss/alerts/{alertId}/acknowledge membawa resolutionNote dari praktisi. Periksa ACKNOWLEDGED, identitas sesi, pasien, peringatan dan acknowledgementReason lalu muat ulang.
- Core mengevaluasi ulang saat mengirim hasil. Respons 409 dapat menunjukkan peringatan baru dan 422 dapat meminta alasan tanpa tindak lanjut. Draf tetap tersedia.
- Jumlah operasi turun tiga setelah penghapusan fungsi daftar umum, evaluasi lokal melalui endpoint dan resolusi yang tidak digunakan aplikasi. Evaluasi resmi tetap dilakukan oleh Core.
