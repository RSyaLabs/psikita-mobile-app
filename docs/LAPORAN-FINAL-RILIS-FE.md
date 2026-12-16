# Laporan Final Penuntasan Frontend & Validasi Kandidat Rilis (`tarisrizki`)

- **Tanggal Verifikasi Akhir:** 16 Desember 2026 (s.d. 18.20 WIB)
- **Workspace / Branch:** `psikita-mobile-app` (branch `tarisrizki` — 0 perubahan pada `serapany-api-release`, `psikita-devops`, `main`, dan `video/`)
- **Target API Teruji:** Staging (`https://api.staging.seraphany.id/core`, kontrak OpenAPI `4.2.1`)
- **Artefak APK Kandidat Rilis Final:** `/home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/android/app/build/outputs/apk/release/app-release.apk` (`73M`, `x86_64`, dibangun 16 Des 17.25 WIB)
- **SHA-256 APK Final:** `2d6422389a75dc1f7ce57fd70c5ecca03dc5a569d607ef9202e097a39ad3791e`
- **Keputusan Launching Publik:** **NO-GO (Hold Launching Publik · Kandidat FE Siap QA Internal / Staging)**

> **Alasan Keputusan:** Seluruh **6 item temuan audit independen FE (Item 1–4 P0 & Item 5–6 P1)** pada `docs/GEMINI-HANDOFF.md` telah dituntaskan dengan tes regresi TDD (`73/73` suite, `724/724` tes lulus), seluruh pemeriksaan statis lulus, dan APK final dengan hash `2d642238...3791e` sudah diuji ulang secara langsung pada dual emulator Android. Namun **launching publik tetap NO-GO** karena (1) penghambat backend staging pada rekomendasi tindak lanjut pascakonsultasi (`17.52 WIB`), pencarian faskes rujukan psikolog (`~17.50 WIB`), penerbitan resep psikiater (`18.13 WIB`), penyimpanan care plan saat finalisasi (`18.14 WIB`), serta Didit KYC (`503/429`), dan (2) **cakupan coverage baris automated test baru mencapai `41.93%`** (di bawah target awal `70%`).

---

## 1. Validasi Kode Terbaru, Coverage & Artefak APK Final

Seluruh pemeriksaan berikut dijalankan **setelah edit kode FE terakhir**:

| Pemeriksaan | Hasil | Detail Terukur |
|---|---|---|
| TypeScript Strict (`npx tsc --noEmit --noUnusedLocals --noUnusedParameters`) | ✅ Lulus | `0` error |
| Unused Code (`npx knip --exclude types`) | ✅ Lulus | `Excellent, Knip found no issues.` |
| Kebersihan Diff (`git diff --check`) | ✅ Lulus | `0` whitespace/conflict issues |
| Audit Kontrak & Rute (`npm run audit`) | ✅ Lulus | `151` panggilan API (`149` operasi unik) vs `400` path `staging-openapi.json`, `38` rute navigasi |
| Automated Test Suite (`jest --runInBand --coverage`) | ✅ Lulus | `73/73` suite lulus, `724/724` tes lulus (`+26` tes regresi baru pasca-handoff) |
| Coverage Keseluruhan vs Target Awal (`70%`) | ⚠️ Di bawah target `70%` | Statements `41.33%` (`4150/10039`), Branches `39.23%` (`3897/9933`), Functions `33.32%` (`928/2785`), Lines `41.93%` (`3883/9259`) |
| Coverage File Kritis Audit (sebelumnya `0%`) | ✅ Naik signifikan | `scheduling.ts` `100%`, `referral.tsx` `76.19%`, `self-screening.tsx` `73.63%`, `useTriageForm.tsx` `67.17%`, `usePatientChat.tsx` `63.72%`, `useCheckout.tsx` `37.5%` |
| Build APK Rilis Final (`./gradlew assembleRelease --no-daemon -PreactNativeArchitectures=x86_64`) | ✅ Lulus (`1m 19s`) | `73M` (`17.25 WIB`), SHA-256 `2d6422389a75dc1f7ce57fd70c5ecca03dc5a569d607ef9202e097a39ad3791e` |

---

## 2. Penyelesaian Seluruh Item Audit FE (`GEMINI-HANDOFF.md`, P0 & P1)

| Item & Prioritas | Akar Masalah & Perubahan FE | Tes Regresi & Hasil | Verifikasi Android APK Final |
|---|---|---|---|
| **Item 1 (P0) · Isolasi Skrining Lintas Akun & Kunci Draf** | Membuat `mobile/src/features/screening/screeningDraft.ts` (`buildScreeningDraftKey` scoped per `userId`, `code` ter-normalisasi, `version` positif; tulis serial terlindung `sessionEpoch`; `loadScreeningDraft` membersihkan kunci legacy `seraphany.screening_draft.<code>`; `clearScreeningDrafts` menaikkan `sessionEpoch` & menghapus semua kunci terdaftar). `self-screening.tsx` memakai penyimpanan terisolasi & `BackHandler` terpadu (`busy.current`). `ScreeningQuestionView.tsx` memperbaiki warning `setState` saat render. `AuthProvider.tsx` memanggil `clearScreeningDrafts()` saat `clearLocalSession` dan `signOut`. | `__tests__/unit/selfScreeningIsolation.test.tsx` (`5` tes lulus, `0` warning) | ✅ Sari PHQ-9 Q1 `"Beberapa hari"` pulih pasca-`force-stop`; Back Q1→Katalog→Beranda normal; logout → login Nadia PHQ-9 bersih (`01`, `02`) |
| **Item 2 (P0) · Identitas Rujukan (`referralId`) & Siklus Muat** | `PatientDocuments.tsx` mengirim `{ consultationId, referralId: id }`. `useQueryKeys.ts`, `engagement.ts`, & `prescription.service.ts` memakai `referral(consultationId, referralId)` dengan pencocokan `referralId` ketat tanpa fallback silang antar dokumen. `app/(patient)/patient/referral.tsx` memakai param `referralId`, `BackHandler`, serta `LoadingState`/`ErrorState` tanpa kilatan `<ReferralBannerAlert />`. | `__tests__/unit/patientPrescription.test.tsx` & `__tests__/unit/patientReferralScreen.test.tsx` (`10` tes lulus) | ✅ Verifikasi UI rujukan via kontrak & navigasi unit teruji; penerbitan rujukan faskes baru di staging terhambat BE `403` |
| **Item 3 (P0) · Pemisahan Info Klinis, Status BPJS/SATUSEHAT & Ekspor Surat** | `ReferralHospitalCard.tsx` memisahkan label **Alasan Rujukan** (`reason`) dan **Diagnosis ICD-10** (`icdCode`/`icdLabel`) agar alasan tidak tampil sebagai diagnosis. `ReferralSatuSehatCard.tsx` mengubah default `bpjsBridgeStatus` menjadi `"Belum terkonfirmasi dari server"`. `adapters/prescription.ts`, `consultations.ts`, & `referral.tsx` mendukung `letterUrl` (`https://`) alih-alih membagikan ringkasan teks palsu `"SURAT RUJUKAN MEDIS SERAPHANY"`. | `__tests__/unit/patientReferralScreen.test.tsx` | ✅ Diverifikasi di suite regresi (`0` klaim koneksi BPJS palsu & surat tanpa URL tervalidasi aman) |
| **Item 4 (P0) · Rekomendasi Tindak Lanjut Berantai (`followUpForSession`)** | `mobile/src/features/follow-up/scheduling.ts` memisahkan `followUpForSession(items, consultationId, rescheduling = false)`: mode normal hanya membaca rekomendasi keluar (`originConsultationId === consultationId`), sedangkan mode reschedule (`rescheduling = true`) membaca `consultationId === consultationId && originConsultationId !== consultationId`. `app/(patient)/patient/follow-ups.tsx` meneruskan `isRescheduleMode`. | `__tests__/unit/followUpChaining.test.tsx` & `__tests__/unit/followUpScreen.test.tsx` (`15` tes lulus) | ✅ Unit & integrasi skenario berantai lulus; di staging, pembuatan follow-up pasca-hasil masih diblokir outbox BE |
| **Item 5 (P1) · Stack Navigasi Pembayaran & Tombol Back Hardware** | `mobile/src/utils/navigation.ts` menambah `useOptionalNavigationRoutes`, `exitToSafePatientRoute`, & `navigateClearingPaymentStack`. `useCheckout.tsx` menerapkan `isOrderPaid` ke seluruh tipe order termasuk `FOLLOW_UP` & membersihkan stack pembayaran. `usePatientChat.tsx` selalu mendaftarkan `BackHandler` meskipun modal tertutup dan keluar ke rute aman pasien (tidak pernah kembali ke Checkout/Payment/Matching/Triage). `session-summary.tsx`, `PaymentScreen.tsx`, `CheckoutScreen.tsx`, & `usePaymentInstructions.tsx` disesuaikan konsisten. | `__tests__/unit/paymentNavigation.test.tsx`, `patientSummary.test.tsx`, `followUpChaining.test.tsx` (`24` tes lulus) | ✅ Pre-payment Back dari VA (`7007014004486069`) kembali ke Checkout; post-payment Back dari ChatRoom langsung ke Beranda Nadia, Back ke-2 tidak pernah kembali ke tagihan lunas (`08b`) |
| **Item 6 (P1) · Pemulihan Transaksi Triase, Deadlock Catatan Klinis, & Draf Editor** | `useTriageForm.tsx` memblokir Back saat `submitting.current`, menyimpan `submitAttempt` (`signature`, `key`, `createdAtMs`) di `secureStorage`, dan pada submit yang dipulihkan pasca-`force-stop` memanggil preflight `triageService.getMyLatest()` sebelum `POST /triage`. `clinicalNote.ts` & `useResultSubmission.tsx` menambah pemulihan `>= 500` deadlock: memuat ulang catatan terbaru (`reload`), short-circuit jika sudah `COMPLETED`, atau retry `finalize` 1x dengan versi terbaru. `diagnosis-draft.ts`, `ClinicalDecisionView.tsx`, `CarePlanEditorView.tsx`, `useClinicalSession.tsx`, `useResultDraft.tsx`, & `DiagnosisScreen.tsx` menyimpan serta memulihkan draf belum disimpan (`pendingClinicalDecision`, `pendingCarePlan`) lintas `force-stop` sebelum tombol `Simpan` ditekan. | `__tests__/unit/item6RecoveryAndEditors.test.tsx` & `__tests__/unit/clinicalNote.test.ts` | ✅ Triase Nadia Q5 pulih `Pertanyaan 5 dari 9 (56%)` pasca-`force-stop` (`05`); `ClinicalDecisionView` Laras memulihkan isian `"Asesmen E2E sebelum Simpan"` + opsi rujukan pasca-`force-stop` sebelum tekan `Simpan` (`10`) |

---

## 3. Pengujian Ulang Dual Emulator pada APK Rilis Final (`2d642238...3791e`)

Diadakan pada `emulator-5560` (`g1_android12`) untuk pasien/Chrome Duitku Sandbox dan `emulator-5562` (`seraphany_test_avd`) untuk praktisi setelah `pm clear id.seraphany.app` (`17.29`–`18.20 WIB`):

| Pasangan / Akun | Alur yang Diuji Langsung di APK Final | Hasil |
|---|---|---|
| **1. Isolasi Skrining (Sari → Nadia)** | Sari (`PHQ-9`) pilih `Beberapa hari` → `am force-stop` → buka ulang terpulih → Back Q1→Katalog→Beranda → Logout → Login Nadia → buka `PHQ-9` | ✅ Lulus (`01`, `02`: draf Sari tidak terbaca Nadia) |
| **2. Nadia + Laras (Psikolog)** | Triase PHQ-9 `Q1..Q5` → `am force-stop` → pulih di **Q5 (56%)** → lanjut `Q9` & Matching (`Laras Utami`) → Terima kasus (`emulator-5562`) → Checkout `Rp 150.000` → BCA VA (`7007014004486069`) → Uji Back pra-bayar → Bayar via Chrome Duitku Sandbox → Masuk ChatRoom otomatis → Uji Back pasca-bayar (langsung ke Beranda, tidak kembali ke Checkout) → Chat 2 arah + uji offline (`svc wifi/data disable`) & rekoneksi → Laras uji `ClinicalDecisionView` belum disimpan + `am force-stop` (pulih utuh) → Uji live `Cari fasilitas` `"Jakarta"` (`~17.50 WIB`: `"Pencarian gagal. Coba kembali."`) → Kirim Hasil dengan Tindak Lanjut `Ya` (`60 menit`, `14 hari`) pada `17.51.25 WIB` → Nadia terima Saran `"Pertahankan pola tidur teratur..."` & klik `Periksa status` 3x | ✅ Lulus seluruh sisi FE; **BE blokir** pada pencarian faskes (`403`) & outbox tindak lanjut (`Rekomendasi belum tersedia`) |
| **3. Sari + Fajar (Psikiater Terverifikasi)** | `pm clear` login Sari (`5560`) & Fajar (`verify-verified-psychiatrist@example.test`, `5562`) → Sari triase PHQ-9 berat (`Hampir setiap hari` x9) → Matching langsung ke **Fajar Nugraha** (`Mendesak, Konsultasi Klinis`) → Checkout & bayar Duitku Sandbox BCA VA (`7007014003804372`) → Chat 2 arah → Akhiri sesi → Fajar pilih `Resep dari dokter terkait` → Cari `Sertraline 50 mg`, isi dosis/frekuensi/14 hari → `TERBITKAN` (`18.13.12 WIB`) → Staging menolak (`"Dokumen belum diterima. Isian tetap tersedia..."`), FE menjaga draf obat → Isi CarePlan `Latihan pernapasan harian` (`2x sehari`, `2026-12-23`) + `Kirim Hasil` (`18.14.22 WIB`) → Staging menolak simpan CarePlan (`"Rencana perawatan belum dapat disimpan. Isian Anda tetap tersedia."`) → Hapus tugas opsional CarePlan, isi alasan tanpa lanjutan, `Kirim Hasil` (`18.18.47 WIB`) → Berhasil terkirim → Sari menerima saran `"Jaga kualitas tidur, olahraga ringan, dan ikuti rencana perawatan."` | ✅ Lulus seluruh guard & pemulihan draf FE; **BE blokir** pada `POST /prescriptions` (ULID `422`), simpan CarePlan saat finalisasi, & outbox tindak lanjut |
| **4. Bima (Riwayat & Status Pencocokan)** | `pm clear` login `bima.patient@example.test` → Cek `Tab Sesi` (`Dr. Arif Wijaya · 5 Nov 2026 12.05 · Hasil sedang disiapkan`, `20 Okt 2026 16.05 · Hasil sedang disiapkan`) → Cek `Tab Beranda` (`PRAKTISI DITEMUKAN` → `Lihat Status Pencocokan` → `Status konsultasi`) | ✅ Lulus |

---

## 4. Bukti Screenshot APK Final (`screenshots/final_e2e/`)

Seluruh bukti berada di `/home/tarisrizki/.gemini/antigravity/brain/3d48182a-c9a9-4e98-bd98-e7a5cc78ba4f/screenshots/final_e2e/` (emulator sudah dimatikan bersih setelah uji: `NO_QEMU_RUNNING`):

- **Item 1 (Isolasi & Recovery Skrining):** `01_item1_sari_screening_recovered.png`, `02_item1_nadia_screening_clean.png`
- **Item 6 (Pemulihan Triase & Editor Klinis Sebelum Simpan):** `05_triage_force_stop_recovered_q5.png`, `10_item6c_clinical_decision_recovered.png`
- **Item 5 (Pembayaran, Back Pasca-Lunas, Chat 2 Arah, Offline/Reconnect):** `06_laras_accepted_case.png`, `07_nadia_va_instruction.png`, `08_nadia_invoice.png`, `08b_item5_chat_back_to_dashboard.png`, `09_nadia_two_way_chat.png`, `09b_laras_two_way_chat.png`, `09c_nadia_offline.png`, `09d_nadia_reconnected.png`
- **Nadia + Laras & Rekomendasi Tindak Lanjut:** `11_laras_result_submitted.png`, `12_nadia_received_result_and_followup.png`
- **Sari + Fajar (Psikiater, Resep, CarePlan, & Hasil):** `13_sari_fajar_chat.png`, `14a_fajar_rx_review.png`, `14b_fajar_rx_issued.png`, `14c_fajar_careplan_error.png`, `14d_fajar_result_submitted.png`, `14e_sari_received_fajar_result.png`
- **Bima (Riwayat & Pencocokan):** `15_bima_session_state.png`, `15b_bima_pending_or_expired_checkout.png`

---

## 5. Daftar Penghambat Backend / Eksternal (Untuk Tim BE & Produk)

| # | Penghambat | Dampak Teramati di APK Final | Bukti Waktu / Sumber |
|---|---|---|---|
| **BE-01** | Outbox hasil konsultasi tidak menghasilkan rekomendasi tindak lanjut di `GET /follow-ups/me` | Pasien selalu melihat `"Rekomendasi belum tersedia"` meski praktisi memilih Tindak Lanjut `Ya` | Reproduksi ulang `Nadia + Laras` 16 Des `17.51–17.52 WIB` (`11`, `12`) + `OutboxPublisher` staging `v4.2.0` |
| **BE-02** | `BookFollowUp` & `billing-orders/current` `FOLLOW_UP` belum selaras | Booking tindak lanjut berpotensi melempar `400 GATEWAY_FEE_NOT_CONFIGURED`; `GET /billing-orders/current` hanya memfilter `INITIAL` (`404`) | `book-follow-up.handler.ts`, `billing-order.service.ts` (`findCurrentInitial`) |
| **BE-03** | `POST /prescriptions` menolak ID konsultasi ULID (`@IsUUID()`, `422`) | Psikiater terverifikasi (`Fajar Nugraha`) gagal menerbitkan `Sertraline 50 mg` (`"Dokumen belum diterima. Isian tetap tersedia..."`) | Reproduksi ulang `Fajar + Sari` 16 Des `18.13.12 WIB` (`14b`) & Grafana `16.40.36 WIB` |
| **BE-04** | `GET /referral/nearest-facilities` mengembalikan `403` + kontrak `referralReasons` & akses psikiater belum deploy | Psikolog (`Laras`) menerima `"Pencarian gagal. Coba kembali."` saat mencari faskes; `letterUrl` masih `null` | Reproduksi ulang `Laras` 16 Des `~17.50 WIB` & Grafana `16.14.03 WIB` |
| **BE-05** | Simpan CarePlan saat finalisasi gagal pada staging | Muncul modal `"Rencana perawatan belum dapat disimpan. Isian Anda tetap tersedia."` saat Fajar mengirim hasil dengan 1 tugas care plan (`18.14.22 WIB`), lolos setelah tugas care plan dihapus (`18.18.47 WIB`) | Reproduksi ulang `Fajar + Sari` 16 Des `18.14.22 WIB` (`14c`, `14d`) |
| **BE-06** | Didit KYC staging mengembalikan `503` -> cooldown `429` | Verifikasi KTP pasien baru terhambat (dilewati sementara sesuai arahan) | Grafana staging 16 Des `15.23–15.24 WIB` |
| **FE-COV** | Cakupan baris unit/integrasi FE (`41.93%`) masih di bawah target awal `70%` | Coverage layar & fitur kritis naik tajam (`37%–100%`), tetapi coverage global repositori belum mencapai `70%` | Output `jest --runInBand --coverage` (`73/73` suite, `724/724` tes) |
| **PRD-01** | Akun pasien BPJS aktif & aset branding / Play Console belum tersedia | Alur BPJS aktif & aset distribusi Play Store belum dapat divalidasi | Menunggu akun BPJS aktif & aset final |

---

## 6. Keputusan Akhir: **NO-GO Launching Publik**

- **Status Frontend (`psikita-mobile-app`, branch `tarisrizki`, belum di-commit/push sesuai aturan):** Seluruh temuan P0/P1 pada `docs/GEMINI-HANDOFF.md` (`Item 1`–`Item 6`) selesai diperbaiki dan tervalidasi melalui `724/724` tes otomatis (`73` suite), pemeriksaan statis bersih (`0` error TS/Knip/diff, `151` operasi kontrak lulus), serta pengujian ulang dual-emulator menggunakan APK final `app-release.apk` (`2d6422389a75dc1f7ce57fd70c5ecca03dc5a569d607ef9202e097a39ad3791e`).
- **Syarat Sebelum Mengubah Status ke GO Publik:**
  1. Deploy perbaikan **BE-01 s.d. BE-06** ke server target dan verifikasi ulang alur tindak lanjut berbayar Duitku, resep psikiater, pencarian/ekspor PDF rujukan, care plan saat finalisasi, dan Didit KYC pada APK final.
  2. Lengkapi pengujian BPJS aktif + aset Play Console (**PRD-01**), serta putuskan apakah target coverage global `70%` (**FE-COV**) diwajibkan sebagai gate rilis sebelum commit/push & distribusi APK.
