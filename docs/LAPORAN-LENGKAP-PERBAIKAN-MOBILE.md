# Laporan Lengkap Total Perbaikan `psikita-mobile-app` (Dari Awal s/d 16 Desember 2026, 18.21 WIB)

Dokumen ini adalah laporan kumulatif lengkap **dari awal proyek (`1ed49fa`, 1 Oktober 2026) hingga audit akhir & validasi APK rilis final (`16 Desember 2026, 18.21 WIB`)** pada branch `tarisrizki` repositori [`psikita-mobile-app`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app), mencakup riwayat **164 commit** Git, fase audit & hardening lokal (`14–16 Des`), uji video QA & Expo staging (`11.20–16.54 WIB`), penyelesaian seluruh **6 item audit independen `GEMINI-HANDOFF.md` (`P0 & P1`)**, serta uji ulang E2E dua emulator terhadap APK rilis final (`SHA-256: 2d6422389a75dc1f7ce57fd70c5ecca03dc5a569d607ef9202e097a39ad3791e`).

> [!NOTE]
> - Branch `main` tetap di `0a3534f`; repositori backend (`serapany-api-release`), `psikita-devops`, dan folder `video/` di luar repo tidak dimodifikasi oleh rangkaian kerja final ini. Perubahan pada branch `tarisrizki` sengaja belum di-commit/push sesuai aturan pengerjaan.
> - Dokumen terkait: [`LAPORAN-FINAL-RILIS-FE.md`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/docs/LAPORAN-FINAL-RILIS-FE.md), [`GEMINI-HANDOFF.md`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/docs/GEMINI-HANDOFF.md), [`GEMINI-AUDIT-FILES.csv`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/docs/GEMINI-AUDIT-FILES.csv), [`MASTER-PLAN.md`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/docs/MASTER-PLAN.md), [`PRODUCTION-DATA-AUDIT.md`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/docs/PRODUCTION-DATA-AUDIT.md), [`API-CONTRACT-MATRIX.md`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/docs/API-CONTRACT-MATRIX.md), [`BACKEND-BLOCKERS.md`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/docs/BACKEND-BLOCKERS.md), [`RELEASE-READINESS.md`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/docs/RELEASE-READINESS.md).

---

## 1. Status Verifikasi Terakhir (`16 Desember 2026, 18.21 WIB` — Pasca Edit Kode FE Final)

| Pemeriksaan | Perintah / Target | Hasil Terakhir (Pasca Edit Kode Terakhir) |
|---|---|---|
| TypeScript Compiler | `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` | **PASS** (`0` error) |
| Contract & Route Audit | `npm run audit` | **PASS** (`151 API calls`, `149 distinct operations`, `400 paths` di [`staging-openapi.json`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/staging-openapi.json), **`38 navigation routes`**) |
| Dead Code (`knip`) | `npx knip --exclude types` | **PASS** (`Excellent, Knip found no issues.`) |
| Kebersihan Diff | `git diff --check` | **PASS** (`0` issues) |
| Jest Unit & Integration + Coverage | `node_modules/.bin/jest --runInBand --coverage` | **PASS** (**`73/73` suite lulus, `724/724` tes lulus**) |
| Coverage Keseluruhan vs Target Awal (`70%`) | Jest `--coverage` global | ⚠️ **Di bawah target `70%`**: Statements `41.33%` (`4150/10039`), Branches `39.23%` (`3897/9933`), Functions `33.32%` (`928/2785`), **Lines `41.93%` (`3883/9259`)** *(file kritis audit `scheduling.ts` `100%`, `referral.tsx` `76.19%`, `self-screening.tsx` `73.63%`, `useTriageForm.tsx` `67.17%`, `usePatientChat.tsx` `63.72%`, `useCheckout.tsx` `37.5%`)* |
| Release APK Final `x86_64` | `./gradlew assembleRelease --no-daemon -PreactNativeArchitectures=x86_64` | **BUILD SUCCESSFUL** (`1m 19s`, `73M` APK di `/home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/android/app/build/outputs/apk/release/app-release.apk`, built `17.25 WIB`, **SHA-256 `2d6422389a75dc1f7ce57fd70c5ecca03dc5a569d607ef9202e097a39ad3791e`**) |
| Dual-Emulator Live Staging E2E | `g1_android12` (`5560`) + `seraphany_test_avd` (`5562`) | **Lulus seluruh alur FE** (`Sari`, `Nadia + Laras`, `Sari + Fajar`, `Bima`, `force-stop` recovery, Back stack pasca-bayar, isolasi skrining, chat 2 arah + offline); **terhambat BE staging** pada faskes rujukan (`~17.50 WIB`), outbox tindak lanjut (`17.51–17.52 WIB`), resep psikiater (`18.13 WIB`), care plan saat finalisasi (`18.14 WIB`), & Didit (`503/429`). Kedua emulator dimatikan bersih (`NO_QEMU_RUNNING`). |
| **Keputusan Rilis Publik** | Kesiapan Launching | **NO-GO Launching Publik** (Hold publik; kandidat FE siap QA internal / staging setelah seluruh temuan P0/P1 tuntas) |

---

## 2. Kronologi Total Perbaikan Dari Awal (Fase per Fase)

### Fase A — Pondasi Awal, Google Sign-In & CI Gradle (`1–12 Okt 2026`, `1ed49fa` → `16d8d35`)
- **`1ed49fa` – `93bba7f` (1 Okt 2026)**: Inisialisasi klien Expo PsiKita Mobile, perbaikan crash portal modal React Query pada `forgot-password` (`ccdd077`), penghapusan 2.915 baris ikon manual tak terpakai (`297d37a`), dokumentasi README + 39 screenshot (`163539a`), serta eksperimen awal Firebase SDK (`fbd9e3f`, `fa0b795`, `af64084`).
- **`c653115` – `16d8d35` (8–12 Okt 2026)**: Integrasi Google Sign-In, pembersihan dead code, penyusunan GitHub Actions Android staging CI (`259dbeb`, `ca0c287`), dan alokasi 4GB JVM heap Gradle untuk mencegah `OutOfMemoryError` (`16d8d35`).

### Fase B — Fokus Android, Penghapusan Firebase/Admin/Dummy & Rebranding SeraPhany (`1–5 Nov 2026`, `be5aa71` → `8153120`)
- **Arsitektur & Pembersihan Total (`be5aa71` – `0fa6f7d`)**:
  - `be5aa71`: Menghapus seluruh konfigurasi iOS dan memfokuskan integrasi ke Android.
  - `6a8574a` & `0dc0a6c`: Menghapus total mode demo, fixture dummy, serta tombol bypass login/token pengujian.
  - `b1717b`: Menghapus Firebase SDK beserta seluruh residu halaman admin dari aplikasi mobile (admin dipindah ke panel web `psikita-admin-panel`).
  - `5699fce` – `0fa6f7d`: Menyinkronkan base URL staging `https://api.staging.seraphany.id/core` dan OpenAPI (awal 254 endpoint), menghapus fitur tak didukung backend (artikel, notifikasi lama, withdraw praktisi), lalu mengintegrasikan LMS, Community, Follow-ups, Care Plans, CDSS, Avatar, Psychometrics, ICE servers, master diagnosis ICD-10, nearest facilities, BPJS bridging, dan `withQueryParams` (`100% contract audit pass`).
- **Rebranding Total & Sistem Desain (`47514da` – `d615945`)**:
  - `47514da`, `880b910`, `6d778f9`, `7916f31`, `b971550`, `d615945`: Mengganti seluruh identitas PsiKita → **SeraPhany**, menyelaraskan Gluestack theme ke ungu kalibrasi `#4A3B6B`, menambahkan `AppIcon` SVG stroke resolver agar ikon tidak gelap/hilang di Android, menghapus tombol back di root tab bar, dan memberlakukan **Rule of 14px** (`text-xs` / `size="xs"` dihapus 100%, diganti minimum `text-sm` / 14px).
- **KYC Didit Native SDK, Golden Flow & SSL Pinning (`8d6ae1e` – `8153120`)**:
  - `8d6ae1e`, `a8c3ad7`, `e54204c`: Integrasi KYC Didit (`didit-protocol_sdk-react-native` via `sessionToken` + fallback URL), aktivasi email, rotasi token ULID, onboarding pasien, dan upgrade praktisi.
  - `7298ff4`, `a99d324`: Penyatuan alur emas Triage → Matching Radar → Practitioner War Room; optimasi performa membuang delay transisi Android.
  - `8153120`: Implementasi native **SSL/TLS SPKI public-key pinning** untuk seluruh trafik API mobile.

### Fase C — Linear Sprint, Wireframe Parity 103 Layar & Audit Dead Code (`15–28 Nov 2026`, `039a903` → `6e04b5a`)
- **Keamanan, Finance & Auth Hardening (`039a903` – `9d3da54`)**:
  - `039a903`, `69ad190`, `426b6d5`, `081d452`, `faad787`: Menaikkan alur triage-matching menjadi hero utama dashboard, menghapus sisa tombol dev dari modal login, mewajibkan Didit native SDK tanpa browser eksternal saat gate 403, serta menulis runbook SSL SPKI pinning.
  - `1b52199`: Integrasi katalog pembayaran Duitku, checkout berbasis server, siklus refund pasien, serta payout praktisi (`RLN-14, 20, 21, 22`).
  - `6eb911c`, `8d55d57`, `d39762d`, `79a4cbf`, `57bfe6b`–`e5a8900`: Refaktor auth ke full-screen scrollable (`RLN-5, RLN-9`), OTP 6-digit standar + 8-char password rules, derivasi `firstName`/`lastName` otomatis agar tidak ter-strip oleh `ValidationPipe` NestJS, sinkronisasi 86+ kontrak endpoint, dan perbaikan Android Gradle Kotlin/Java 17 (`ab91dc0`, `e2fe63c`, `e1e6b18`).
- **Pembangunan Modular 103 Layar Wireframe (`8f7ea81` – `1c8b5c7`)**:
  - **Tahap 1–2 (`8f7ea81`, `d882166`, `77ca0dd`, `4f88052`, `c2ad925`)**: 4 tab navigasi utama + auth MS1–MS7 responsive tablet centering + OTP 6 kotak.
  - **Layar 14–73 Pasien (`ea3dbf1` – `03b4c70`)**: Dashboard BR1–BR3, Direktori & Matching Radar (`cae418d`, `d3f282c`), Triase modular 24–28 (`588fb1d`, `283d838`), Checkout & Invoice 33–42 (`6587288`), Chat & Overtime 43–47 (`bf5d0c5`), Care Plan & Follow-Up 48–51 (`239a354`), Riwayat & Refund 52–56 (`9684c2c`), Komunitas & Krisis 57–63 (`76c058f`), Self-Screening 64–66 (`81d4039`), Notifikasi & Pusat Bantuan 67–69 (`4949b9b`), serta Akun & Keamanan 70–73 (`fdd0858`).
  - **Layar 74–103 Praktisi (`bc7419d`, `75d2a67`, `10eb24c`, `59d6fb0`, `29fe4d4`, `1c8b5c7`)**: War Room 74–80, Sesi Live 81–88, Diagnosis/Care Plan/Follow-Up 89–92, Pendapatan/Bank/NPWP 93–97, dan Ketersediaan/Jadwal/Profil 98–103.
  - **Pembersihan Massal Dead Code**: Penghapusan >4.000 baris legacy modals/komponen/duplikasi (`c257d8f`, `67bb2d7`, `b4ecd93`, `8f41b7e`, `1c8b5c7`).
  - **Verifikasi OCR 103 Layar (`22 Nov 2026`, `ai-memory`)**: 103/103 layar lolos rendering UI riil pada `emulator-5554` (APK Hermes, `0` crash, solusi permanen GPU `EGL fence sync` via `am start -S -W` + cooldown).
- **Purge Dummy & Linear `RLN-32..37` (`b50c07e` – `6e04b5a`)**:
  - `b50c07e`, `26ff48a`, `24e3b2c`, `a04dffc`: Penghapusan tanggal, harga, tarif overtime, nama default, dan ID demo hardcoded dari layar/komponen.
  - `cc7db8d`, `b043d2c`: Resolusi **`RLN-32`** (Socket.IO chat + reconnect), **`RLN-33`** (batas kerahasiaan care plan), **`RLN-34`** (persistensi preferensi notifikasi), **`RLN-36`** (guard penutupan sesi), **`RLN-37`** (CI & dokumentasi).
  - `5f5b6de`, `2d8a396`, `4d13c8f`, `6b346de`, `ceee647`, `67120c2`, `6e04b5a`, `5d2977d`: Normalisasi opsi psikometrik, penanganan 403 dry-run pasien, URL produksi `/core`, `allowBackup=false`, adapter Zod di 6 endpoint, validasi NPWP 15/16 digit, resolusi `paymentId` refund, dan pengaman double-submit.

### Fase D — Penyelarasan Penuh Staging OpenAPI, Duitku QRIS, WebSocket & QA Declutter (`29 Nov – 9 Des 2026`, `9d3da54` → `64cb002`)
- **OpenAPI Wire Alignment & Live E2E (`9d3da54` – `87dca3f`)**:
  - `fb9c23d`, `cc5f4eb`, `12e19fa`, `3288626`, `3c5c5cc`, `a118f64`, `576a195`, `074cd79`, `c504319`, `7128baf`, `87dca3f`: Sinkronisasi DTO OpenAPI (`POST /triage`, `POST /consultations`), `war-room-socket.ts`, `Idempotency-Key` triase, `heartbeat`/`leave`, alokasi otomatis (`AUTO_ALLOCATED`/`CLAIMED`), reschedule (`POST /consultations/:id/reschedule`), asesmen in-session per sesi, invoice breakdown, `Hapus Akun` praktisi, WebRTC signaling helpers (`/messaging`), serta pemeriksaan lintas repo (`psikita-admin-panel` & `psikita-core-api`).
- **Role Praktisi `USER`, Presence Socket & Tab Navigation (`4d532ec` – `2622fea`)**:
  - `4d532ec`: Mendeteksi praktisi yang belum terverifikasi (`role: "USER"` di JWT) lewat `hasPractitionerProfileForToken` (`/practitioner/me`) dan menambahkan retry/timeout 30s–45s agar login & Didit tidak timeout.
  - `a74fa3e`: WebSocket `/practitioner-presence` untuk status Siap Menerima Kasus.
  - `f4cf590`, `13b9454`, `2622fea`: Mematikan animasi transisi antar-tab (`animation: "none"`), menutup bug tombol back yang memicu sign-out, dan memetakan kode kanal mentah ke canonical `PaymentChannelKey` (`BCA`→`VA_BCA`, `QRIS`→`QRIS_NOBU`, `SHOPEEPAY`→`EWALLET_SHOPEEPAY`).
- **Duitku QRIS SVG, Uji E2E Non-Duitku & Pembersihan Copy (`064e340` – `07dcb4c`)**:
  - `064e340`, `ad45aee`, `85f0094`: Encoder matriks QR pure-JS (`src/utils/qr-code.ts`) merender EMVCo `qrString` Duitku menjadi SVG QR tajam tanpa clipping zoom.
  - `fe1e701`, `038e67a`, `d52ead2`, `07dcb4c`: E2E simulasi lengkap sampai Invoice `LUNAS` + Chat + Video Call, perbaikan clipping header Video Call dan alignment tombol `Keluar Akun`, lalu pembersihan istilah teknis (`Duitku`/`Didit`/`WebRTC`) dari teks UI publik.
- **Full Live Staging E2E v1.0.0 (`238f96e` – `64cb002`, 8–9 Des 2026)**:
  - `238f96e`, `5074ead`, `1d42e34`, `0a3534f`, `64cb002`: Eliminasi seluruh toggle simulasi dari build produksi, filter konsultasi `WAITING` kedaluwarsa, guard masuk `chat-room`, penutupan `care-episode` saat tidak ada tindak lanjut, konversi tes statis menjadi tes perilaku, serta persistensi draf diagnosis (`diagnosis-draft.ts`), read-only `Detail hasil sesi`, dan perbaikan bug rekaman video tim QA (9 Des 2026). Uji E2E live penuh tanpa bypass berhasil untuk `nadia.patient` ↔ `Laras Utami`.

### Fase E — Hardening Produksi & Audit Data Bawaan Phases 0–13 (`14–16 Des 2026`, Working Tree `tarisrizki`)
Semua perbaikan komprehensif pasca-`64cb002` tercatat dalam [`MASTER-PLAN.md`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/docs/MASTER-PLAN.md), [`PRODUCTION-DATA-AUDIT.md`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/docs/PRODUCTION-DATA-AUDIT.md), [`CODE-AUDIT.md`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/docs/CODE-AUDIT.md), dan [`TEST-AUDIT.md`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/docs/TEST-AUDIT.md):
- **AUD-01..08 & Modularisasi**: Memecah seluruh layar besar menjadi modul fitur (`<= 300` baris/berkas), memindai **422 file runtime** dan membersihkan sisa fallback/placeholder pada 13 fase prioritas (Identitas/KYC, Triase PHQ-9 dinamis 9 pertanyaan, Matching & Alokasi, Billing Catalog & Checkout server-only, Invoice & Poll Locking, Lifecycle Join/Heartbeat/Leave anti-race, Chat Idempotency `clientMessageId`, Draft Recovery catatan/diagnosis/care-plan, Publikasi & Dokumen Klinis Resep/Rujukan, serta Penjadwalan Tindak Lanjut lintas zona waktu WIB–WIT + pelepasan slot `BOOKED`).
- **Penambahan Test Perilaku & Unit Suites**: Ekspansi suite dari 27 suites → **61 suites** (termasuk `29-diagnosis-publication-retry`, `30-session-note-recovery`, `31-matching-allocation`, `32-follow-up`, serta 30 unit suite di `__tests__/unit/`).

### Fase F — Uji 2-Arah Live Staging + Audit Total 38 Route, Button & Navigasi (`16 Des 2026`, Hari Ini)
1. **Temuan & Fix Uji 2-Arah Live Staging (`sari.patient` ↔ `Laras Utami` + `bima.patient`)**:
   - **Pembayaran (`PM-01`, `PAY-01..03`)**: Menambahkan mapping channel BE tambahan (`MAYBANK`, `ATM_BERSAMA`, `ARTHA_GRAHA`, `BNC`, `LINKAJA_*`, `SHOPEEPAY_LINK`, `OVO_LINK`, `JENIUS_PAY`, `VIRTUAL_ACCOUNT`, `E_WALLET`), label konsisten `"Biaya pembayaran"`, dan resolusi channel pada [`instructions.ts`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/payment/instructions.ts) & [`PaymentMethodSelector.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/patient/payment/PaymentMethodSelector.tsx).
   - **Klinis & Chat**: Retensi `canEditResult` di [`useClinicalSession.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/session-results/useClinicalSession.tsx), `SafeAreaView` di [`InSessionAssessmentModal.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/patient/chat/InSessionAssessmentModal.tsx), parsing `dimensionScores` + `severity` `GAD-7` di [`assessments.ts`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/api/consultation/assessments.ts) & [`SessionAssessmentAnswers.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/consultation/practitioner/SessionAssessmentAnswers.tsx), `fullScreen` + `onBack` di [`AsyncState.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/common/AsyncState.tsx) / [`JoiningRoom.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/consultation/JoiningRoom.tsx), format tanggal komunitas [`formatCommunityDate.ts`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/patient/community/formatCommunityDate.ts), serta resolusi matching & retry di [`useDashboard.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/dashboard/useDashboard.tsx) & [`CheckoutScreen.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/payment/CheckoutScreen.tsx).
2. **Audit & Perbaikan Seluruh 38 Route, Button, Modal, Ikon & Hardware BackHandler (35 File)**:
   - **Role Switch 2-Arah**: Mempertahankan `serverRole` di [`AuthProvider.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/providers/AuthProvider.tsx) & [`persistedSession.ts`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/providers/persistedSession.ts); menambahkan tombol **`Beralih ke tampilan praktisi`** di [`PatientProfileScreen.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/profile/patient/PatientProfileScreen.tsx) & [`usePatientAccount.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/profile/patient/usePatientAccount.tsx); mengisolasi redirect pasien di [`useLoginForm.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/auth/login/useLoginForm.tsx).
   - **Modal Close & Ikon SVG Android**: Default ikon `<X>` di [`modal/index.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/ui/modal/index.tsx); perbaikan fill/warna `Star` & error inline di [`rating.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/app/(patient)/patient/rating.tsx); warna & tombol aktif di [`PaymentBpjsScreen.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/payment/bpjs/PaymentBpjsScreen.tsx); kontras CTA `#222222` di [`CaseAcceptedView.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/practitioner/war-room/CaseAcceptedView.tsx); `isDisabled` di [`RegisterStepRole.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/practitioner/register/RegisterStepRole.tsx); warna ikon & tautan aktif (`mailto:`, `Syarat Layanan`, `Kebijakan Privasi`, `Baca Kebijakan Privasi (English)`) di [`CareTeamModal.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/patient/referral/CareTeamModal.tsx), [`PatientPrivacyModal.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/modals/patient/PatientPrivacyModal.tsx), [`StartVerification.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/profile/patient/StartVerification.tsx), [`ReferralFaqAccordion.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/patient/referral/ReferralFaqAccordion.tsx), [`prescription.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/app/(patient)/patient/prescription.tsx), [`NotificationSettingsView.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/patient/notifications/NotificationSettingsView.tsx), [`PractitionerNotifModal.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/modals/practitioner/PractitionerNotifModal.tsx), serta [`ProfessionalProfileView.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/practitioner/profile/ProfessionalProfileView.tsx) / [`DailyAvailabilityView.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/practitioner/profile/DailyAvailabilityView.tsx) / [`EditScheduleHoursView.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/practitioner/profile/EditScheduleHoursView.tsx) / [`WeeklyScheduleView.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/practitioner/profile/WeeklyScheduleView.tsx).
   - **Tab Bar, BackHandler & Navigation Guards**: `PractitionerTabBar` di [`WarRoomScreen.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/matching/war-room/WarRoomScreen.tsx) `offers` + cabang `follow-up` di [`MyCasesListView.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/practitioner/war-room/MyCasesListView.tsx); `BackHandler` di [`WarRoomScreen.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/matching/war-room/WarRoomScreen.tsx), [`PractitionerProfileScreen.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/profile/practitioner/PractitionerProfileScreen.tsx), [`PractitionerRegistrationScreen.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/practitioner/registration/PractitionerRegistrationScreen.tsx) (+ redirect duplikat di [`usePractitionerRegistration.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/practitioner/registration/usePractitionerRegistration.tsx)), dan [`history.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/app/(practitioner)/practitioner/history.tsx); perbaikan Back `PatientContextView` & `exitNotesView` di [`usePractitionerChat.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/consultation/practitioner/usePractitionerChat.tsx) & [`PractitionerChatScreen.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/consultation/practitioner/PractitionerChatScreen.tsx); guard `session-summary.tsx`, `overtime-modal.tsx`, `SessionOvertimeSheet.tsx`, `ChatHeaderBar.tsx`, `SessionDetailView.tsx`, `follow-ups.tsx`, `referral.tsx`, `PaymentScreen.tsx`, `MatchingScreen.tsx`, `TriageScreen.tsx`, `TriageReviewStep.tsx`, `VerificationRejected.tsx`, `CommunityFeedView.tsx`, `CommunityEmptyView.tsx`, dan `CommunityDetailView.tsx` (`KeyboardAvoidingView`).
   - **Hidrasi & Penguncian Status**: Menghilangkan default palsu `VERIFIED` di [`PractitionerAccountHubView.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/practitioner/profile/PractitionerAccountHubView.tsx); hidrasi NPWP & persetujuan pajak ([`practitioners.ts`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/types/practitioners.ts), [`practitioner.ts`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/api/adapters/practitioner.ts), [`history.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/app/(practitioner)/practitioner/history.tsx)); penguncian form rekening terverifikasi di [`BankAccountFormView.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/practitioner/payout/BankAccountFormView.tsx); sinkronisasi `isReady` di `DailyAvailabilityView.tsx`; serta pembatasan query payout khusus `VERIFIED` + banner `SUSPENDED` / `ON_LEAVE` di [`dashboard.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/app/(practitioner)/practitioner/dashboard.tsx).

### Fase G — Regresi Video QA, Onboarding Tanpa MRN/BPJS, & Penuntasan Rilis FE Fase 1–5 (`16 Des 2026 Siang–Sore`)
Rincian pengujian Expo Go & perbaikan pasca-`11.20 WIB` terdokumentasi di [`QA-VIDEO-REGRESSION.md`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/docs/QA-VIDEO-REGRESSION.md), [`EXPO-E2E-REPORT.md`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/docs/EXPO-E2E-REPORT.md), dan [`LAPORAN-FINAL-RILIS-FE.md`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/docs/LAPORAN-FINAL-RILIS-FE.md):
- **Regresi Dua Video Tim QA (`09.02.08` & `09.02.09`)**: Perbaikan durasi & hitung mundur `1 detik` (`59:59`, mencegah tampilan `1308:19`), `KeyboardAvoidingView` (`behavior=undefined`) + `keyboardShouldPersistTaps="handled"` agar editor terbuka pada ketukan pertama, ketahanan draf Saran/CarePlan/Keputusan Klinis setelah `force-stop`, penonaktifan checkbox mati `logoutOtherDevices`, tanggal contoh `CarePlanEditorView`, responsivitas `360x780` & tablet `800dp`, penghapusan kurung siku `Sisa {formattedTimer}` (`PaymentCountdownTimer.tsx`), accordion `Lewat ATM` default tertutup (`TransferInstructions.tsx`), dan perbaikan label `"Hasil tersedia"` vs `"Hasil sedang disiapkan"` di `SessionListView.tsx`.
- **Fase 1–5 Kandidat Rilis (`QA10` → APK Dual Emulator)**: Penambahan `Cache-Control: no-store` di `client.ts`, invalidasi query `followUps` & `consultations` pasca-bayar (`usePaymentStatus.tsx`), guard anti-klik-ganda `DocumentEditor.tsx`, pemetaan `reasonName`/`reasonDescription`, serta reproduksi pertama alur **Psikiater Terverifikasi (`Fajar Nugraha`)** pada staging (`422` `@IsUUID()` resep, `403` faskes rujukan, outbox tindak lanjut).

### Fase H — Penyelesaian 6 Item Audit Independen (`GEMINI-HANDOFF.md`, P0 & P1) & Verifikasi APK Final (`16 Des 2026, 17.00–18.21 WIB`)
Menindaklanjuti audit independen [`GEMINI-HANDOFF.md`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/docs/GEMINI-HANDOFF.md) dan [`GEMINI-AUDIT-FILES.csv`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/docs/GEMINI-AUDIT-FILES.csv) dengan pola TDD (tes gagal terlebih dahulu → implementasi → regresi penuh → rebuild APK final `app-release.apk` SHA-256 `2d6422389a75dc1f7ce57fd70c5ecca03dc5a569d607ef9202e097a39ad3791e` → uji ulang dua emulator):
1. **Item 1 (P0 · Isolasi Skrining Lintas Akun):** Menambahkan [`screeningDraft.ts`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/screening/screeningDraft.ts) (kunci berbasis `userId`, `code` ter-normalisasi, `version` positif; serialisasi terlindung `sessionEpoch`; penghapusan kunci legacy), [`AuthProvider.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/providers/AuthProvider.tsx) (`clearScreeningDrafts()` saat `clearLocalSession` & `signOut`), [`self-screening.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/app/(patient)/patient/self-screening.tsx) (`BackHandler` & `busy.current`), dan [`ScreeningQuestionView.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/patient/screening/ScreeningQuestionView.tsx) (`selfScreeningIsolation.test.tsx`: `5/5` lulus tanpa warning; terverifikasi di Android Sari → force-stop → logout → Nadia bersih).
2. **Item 2 & 3 (P0 · Rujukan Tepat Sasaran, Info Klinis & Status BPJS/SATUSEHAT):** Meneruskan `{ consultationId, referralId }` ketat lewat [`PatientDocuments.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/session-results/PatientDocuments.tsx), [`useQueryKeys.ts`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/hooks/useQueryKeys.ts), [`engagement.ts`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/hooks/queries/engagement.ts), [`prescription.service.ts`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/api/prescription.service.ts), dan [`referral.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/app/(patient)/patient/referral.tsx); memisahkan **Alasan Rujukan** vs **Diagnosis ICD-10** di [`ReferralHospitalCard.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/patient/referral/ReferralHospitalCard.tsx); mengubah default BPJS/SATUSEHAT ke `"Belum terkonfirmasi dari server"` di [`ReferralSatuSehatCard.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/patient/referral/ReferralSatuSehatCard.tsx); serta mewajibkan `letterUrl` `https://` alih-alih ekspor teks palsu (`patientPrescription.test.tsx` + `patientReferralScreen.test.tsx`: `10/10` lulus).
3. **Item 4 (P0 · Rekomendasi Tindak Lanjut Berantai):** Memisahkan rekomendasi keluar (`originConsultationId === consultationId`) vs mode reschedule di [`scheduling.ts`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/follow-up/scheduling.ts) (`followUpForSession`) & [`follow-ups.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/app/(patient)/patient/follow-ups.tsx) (`followUpChaining.test.tsx` + `followUpScreen.test.tsx`: `15/15` lulus).
4. **Item 5 (P1 · Stack Navigasi Pembayaran & Physical Back):** Menambah [`navigation.ts`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/utils/navigation.ts) (`useOptionalNavigationRoutes`, `exitToSafePatientRoute`, `navigateClearingPaymentStack`); memperluas `isOrderPaid` ke seluruh order termasuk `FOLLOW_UP` di [`useCheckout.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/payment/useCheckout.tsx); mewajibkan `BackHandler` di [`usePatientChat.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/consultation/patient/usePatientChat.tsx); dan menyelaraskan [`session-summary.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/app/(patient)/patient/session-summary.tsx), `PaymentScreen.tsx`, `CheckoutScreen.tsx`, serta `usePaymentInstructions.tsx` (`paymentNavigation.test.tsx` + suite terkait: `24/24` lulus; terverifikasi langsung di Android pada VA Duitku Sandbox Nadia & Sari).
5. **Item 6 (P1 · Pemulihan Triase, Deadlock Catatan & Editor Sebelum Simpan):** Menambahkan preflight `triageService.getMyLatest()` + `submitAttempt` & guard Back di [`useTriageForm.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/triage/useTriageForm.tsx), pemulihan `>= 500` deadlock di [`clinicalNote.ts`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/session-results/clinicalNote.ts) & [`useResultSubmission.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/session-results/useResultSubmission.tsx), serta persistensi & pemulihan draf `pendingClinicalDecision` / `pendingCarePlan` lintas `force-stop` sebelum tombol `Simpan` di [`diagnosis-draft.ts`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/utils/diagnosis-draft.ts), [`ClinicalDecisionView.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/practitioner/diagnosis/ClinicalDecisionView.tsx), [`CarePlanEditorView.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/components/practitioner/diagnosis/CarePlanEditorView.tsx), dan [`DiagnosisScreen.tsx`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/mobile/src/features/session-results/DiagnosisScreen.tsx) (`item6RecoveryAndEditors.test.tsx` & `clinicalNote.test.ts`; terverifikasi langsung di Android `Pertanyaan 5 dari 9 (56%)` pada Nadia & pemulihan `Asesmen E2E sebelum Simpan` + opsi rujukan pada Laras pasca-`force-stop`).

---

## 3. Arsip Lintas Repositori (Admin Panel & Core API Staging)

Berdasarkan catatan audit bersama pada [`ai-memory`](file:///home/tarisrizki/.gemini/antigravity/brain/3d48182a-c9a9-4e98-bd98-e7a5cc78ba4f) (`notes/e2e-full-stack-fixes-2026-12-01.md`) dan [`BACKEND-BLOCKERS.md`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/docs/BACKEND-BLOCKERS.md):
- **`psikita-admin-panel` (`fix/status-badge-null-guard` @ `5c49677`)**: Null guard `StatusBadge.vue`, pembacaan `meta.total ?? meta.totalItems` dan queue `/practitioner/verification-queue` di overview (`index.vue`) & direktori praktisi.
- **Temuan & Item Terbuka Backend (`serapany-api-release` / `psikita-core-api`)**:
  - `BE-01` (deadlock `leave` + `finalize` 14 Des), `BE-05` (transaksi SQL outbox saat publikasi), `BE-10` (katalog `referralReasons` di `nearest-facilities`), `BE-12` (validasi ID konsultasi ULID vs UUID pada resep), serta kebijakan eligibilitas akun staging (`fajar.psychiatrist@example.test` masih menerima `403 "Final practitioner verification required"` pada `/consultations`; `maya.psychologist` & `arif.psychologist` masih berstatus `PENDING` / `USER`).

---

## 4. Peta Singkat 38 Route & Indeks 164 Commit Git

### A. 38 Route Terdaftar (`mobile/src/constants/routes.ts`)
- **Root & Auth (5)**: `/`, `/login`, `/register`, `/forgot-password`, `/reset-password`.
- **Patient (26)**: `onboarding`, `dashboard`, `triage`, `assessment-result`, `self-screening`, `matching`, `checkout`, `payment-regular`, `payment-bpjs`, `refunds`, `video-call` (redirect), `chat-room`, `overtime-modal`, `rating`, `history`, `profile`, `prescription`, `referral`, `session-summary`, `edit-profile`, `community`, `community-detail`, `follow-ups`, `notifications`, `help`, `security`.
- **Practitioner (7)**: `register`, `dashboard`, `war-room`, `chat`, `diagnosis`, `history`, `profile`.
*(Peta detail tombol per tombol & Back behavior masing-masing layar tercantum lengkap di [`navigation-map.md`](file:///home/tarisrizki/.gemini/antigravity/brain/3d48182a-c9a9-4e98-bd98-e7a5cc78ba4f/navigation-map.md)).*

### B. Indeks Lengkap 164 Commit Git (`1ed49fa` → `64cb002`)

<details>
<summary>Klik untuk membuka seluruh daftar 164 commit dari awal repositori (2026-10-01 s/d 2026-12-09)</summary>

| # | Commit | Tanggal | Ringkasan Commit |
|---:|---|---|---|
| 1 | `1ed49fa` | 2026-10-01 | PsiKita Mobile: Expo client for mental-health telehealth |
| 2 | `ccdd077` | 2026-10-01 | fix(mobile): modal portal lost react-query context, crashing forgot-password |
| 3 | `297d37a` | 2026-10-01 | chore(mobile): delete 2,915 lines of unused hand-rolled icons |
| 4 | `163539a` | 2026-10-01 | docs: rewrite README for product readers and track all 39 screenshots |
| 5 | `fbd9e3f` | 2026-10-01 | feat(mobile): install Firebase SDK and prove the project is reachable |
| 6 | `fa0b795` | 2026-10-01 | feat(mobile): add the Firebase Auth client, in-memory, not yet wired |
| 7 | `af64084` | 2026-10-01 | test(mobile): cover the Firebase auth client's own decisions |
| 8 | `93bba7f` | 2026-10-01 | docs(mobile): correct two comments that claimed the contract has no role |
| 9 | `c653115` | 2026-10-08 | feat(mobile): integrate Google Sign-In, prune dead code, and add Android staging CI workflow |
| 10 | `259dbeb` | 2026-10-08 | ci(android): optimize gradle cache key and add --no-install to prebuild |
| 11 | `ca0c287` | 2026-10-08 | ci(android): use runner pre-installed android sdk and accept licenses |
| 12 | `16d8d35` | 2026-10-12 | ci(android): allocate 4GB JVM heap to prevent Gradle OutOfMemoryError |
| 13 | `be5aa71` | 2026-11-01 | feat(android): eliminate iOS configurations, install Expo & Gluestack skills, focus on Android integration |
| 14 | `6a8574a` | 2026-11-01 | feat(core): eliminate demo mode, mock fixtures, and dummy data integrations |
| 15 | `b17177b` | 2026-11-01 | feat(auth): completely remove firebase and purge all admin residue |
| 16 | `5699fce` | 2026-11-01 | feat(api): synchronize staging base URL to api.staging.seraphany.id and update OpenAPI contract to 254 endpoints |
| 17 | `7514e6f` | 2026-11-01 | feat(core): purge unsupported features (articles, notifications, practitioner withdraw) to achieve 100% backend API parity |
| 18 | `3486043` | 2026-11-01 | feat(api-integration): complete 100% backend integration with LMS, Community, Follow-ups, Care Plans, CDSS, Avatar, Psychometrics, and ICE servers |
| 19 | `5c2f52f` | 2026-11-01 | feat(api): integrate diagnosis-codes master lookup, practitioner competency profile, and account deletion |
| 20 | `2e961a8` | 2026-11-01 | feat(api): integrate consultation results, nearest facilities, BPJS direct bridging, password reset, and LMS competency testing |
| 21 | `0fa6f7d` | 2026-11-01 | fix(api): use withQueryParams for lms and community endpoints to achieve 100% contract audit pass |
| 22 | `47514da` | 2026-11-01 | feat(branding): complete total rebranding from PsiKita to SeraPhany (identity, assets, tokens, copywriting, and configs) |
| 23 | `21a52a6` | 2026-11-01 | feat(e2e): configure live staging API fallback and add Maestro live E2E test suite |
| 24 | `880b910` | 2026-11-01 | fix(theme): harmonize GluestackUIProvider and theme colors with SeraPhany brand tokens |
| 25 | `4e05313` | 2026-11-01 | feat(prod): cutover dev screen catalog to production auth gateway |
| 26 | `6d778f9` | 2026-11-02 | style(theme): calibrate SeraPhany purple #4A3B6B, fix back button stroke, eliminate tiny text, place brand logos, and remove unmount warning |
| 27 | `7916f31` | 2026-11-02 | fix(ui): implement AppIcon SVG stroke resolver, purge all <14px text, remove tab root back buttons, and place brand emblem |
| 28 | `2b35bf9` | 2026-11-02 | fix(ui): harmonize education header with brand curved bar and balance dashboard action items |
| 29 | `d2064b9` | 2026-11-02 | test: purge legacy test files and rebuild test suite from scratch for SeraPhany |
| 30 | `e5da48d` | 2026-11-02 | fix(api): align health probe adapter with live staging {status: ok} payload and update contract audit target |
| 31 | `8d6ae1e` | 2026-11-02 | feat(kyc): integrate Didit identity verification API, query hooks, and UI flows |
| 32 | `711bc61` | 2026-11-02 | chore(repo): complete purge of obsolete root files, legacy docs, and unreferenced audit scripts |
| 33 | `f9ceb51` | 2026-11-02 | chore: purge local .agents cache, persist global skills, and resolve all 21 TypeScript compiler errors |
| 34 | `3a31c34` | 2026-11-02 | perf(render): memoize core UI components, hoist static descriptor arrays, and sanitize redundant style classes |
| 35 | `0dc0a6c` | 2026-11-02 | chore(auth): remove dev tokens, 1-click test login bypass, and dev preview query param |
| 36 | `bfa3277` | 2026-11-02 | build(android): configure versionCode and preview APK profile in eas.json |
| 37 | `2dffc6a` | 2026-11-02 | chore(build): sync package.json android run script |
| 38 | `0b00c7e` | 2026-11-02 | feat(eas): configure EAS project linking and preview apk profile |
| 39 | `7298ff4` | 2026-11-05 | feat(clinical): unify golden flow for triage, matching radar, and practitioner war room |
| 40 | `b971550` | 2026-11-05 | fix(ui): enforce Rule of 14px on matching & war-room and enable dev testing logins |
| 41 | `a8c3ad7` | 2026-11-05 | feat(auth): unify registration, email activation notice, ULID token rotation, patient onboarding & practitioner Didit upgrade |
| 42 | `e54204c` | 2026-11-05 | feat(kyc): integrate Didit Native React Native SDK (sessionToken) with URL fallback and 403 business gate |
| 43 | `d615945` | 2026-11-05 | style(typography): complete 100% elimination of text-xs in favor of text-sm across all screens (Rule of 14px) |
| 44 | `4cc2fa7` | 2026-11-05 | test: recreate ground-up modular test suite for SeraPhany architecture (6 suites, 70 passed) |
| 45 | `a99d324` | 2026-11-05 | perf: eliminate Android transition delay and nested stack animation collision |
| 46 | `8153120` | 2026-11-05 | feat(security): implement native SSL/TLS SPKI public-key pinning for mobile API traffic |
| 47 | `039a903` | 2026-11-15 | feat(patient): elevate triage-matching golden flow to primary hero goal on dashboard |
| 48 | `69ad190` | 2026-11-15 | fix(auth): purge dev-only buttons and test tokens from AuthLoginModal |
| 49 | `426b6d5` | 2026-11-15 | feat(kyc): enforce Didit native SDK verification without external browser and handle 403 unverified |
| 50 | `081d452` | 2026-11-15 | docs(security): add SSL SPKI pinning policy and certificate rotation runbook |
| 51 | `faad787` | 2026-11-15 | fix(api): strictly validate health response and expand behavioral tests |
| 52 | `1b52199` | 2026-11-15 | feat(finance): integrate duitku catalog, server checkout, refund lifecycle, and practitioner payout (RLN-20, RLN-21, RLN-22, RLN-14) |
| 53 | `6eb911c` | 2026-11-15 | fix(auth): implement clean full-screen login and register flows without modal scroll and link legal policies (RLN-5) |
| 54 | `8ded715` | 2026-11-16 | refactor: change expo project to valid org account |
| 55 | `65e17c2` | 2026-11-16 | fix: simplify the eas installation |
| 56 | `d8c2608` | 2026-11-16 | fix: simplify the eas installation |
| 57 | `af28992` | 2026-11-16 | fix: remove eas-cli as recommendation |
| 58 | `5d5f7cf` | 2026-11-16 | feat: configure expo build properties to supporting newest kotlin version |
| 59 | `01c61b6` | 2026-11-17 | chore(merge): merge branch 'origin/main' into tarisrizki |
| 60 | `8d55d57` | 2026-11-17 | fix(auth,clinical): harden full-screen auth contracts, password reset, and triage-matching continuity (RLN-5, RLN-9) |
| 61 | `839234f` | 2026-11-17 | fix(auth): align OTP input to 6 digits and password to min 8 chars in legacy ForgotPasswordView |
| 62 | `4679992` | 2026-11-17 | test(auth): add explicit OTP 6-digit regex and length test assertions |
| 63 | `d39762d` | 2026-11-17 | fix(api): align all 86 endpoint contracts, response adapters, and DTO validations with core API |
| 64 | `79a4cbf` | 2026-11-17 | fix(patient): auto-derive firstName and lastName in updateProfile to prevent field stripping by NestJS whitelist pipe |
| 65 | `57bfe6b` | 2026-11-17 | fix(auth): enforce 6-digit OTP UI, counter, and 8-char password placeholder |
| 66 | `b92568d` | 2026-11-20 | fix(auth): enter new password first, request OTP, remove explicit 6-digit text labels |
| 67 | `0a7f5b2` | 2026-11-20 | fix(auth): streamline copy, eliminate redundant text clutter and shorten button labels |
| 68 | `3522aef` | 2026-11-20 | fix(auth): remove duplicate top-bar title and redundant OTP form label |
| 69 | `2e6e3ce` | 2026-11-20 | fix(auth): connect in-app OTP request and verification to live staging core API with 15s timeout |
| 70 | `e5a8900` | 2026-11-21 | fix(ux): change OTP button to Verifikasi, allow direct dashboard access, and remove KYC copy slop |
| 71 | `8f7ea81` | 2026-11-21 | feat(nav): complete Tahap 1 - purge articles, implement 4 wireframe tabs, and responsive tablet centering |
| 72 | `d882166` | 2026-11-21 | feat(auth): complete Tahap 2 - non-modal full-screen scrollable auth, standalone OTP verification, and responsive tablet centering |
| 73 | `77ca0dd` | 2026-11-21 | refactor(auth): purge dead LMS code, remove bloated/cluttered auth elements, and align 100% with wireframe MS2-MS6 |
| 74 | `4f88052` | 2026-11-21 | feat(auth): refine auth flow - retain warm healthcare theme, 6-box OTP, and eliminate visual clutter |
| 75 | `c2ad925` | 2026-11-21 | test(auth): expand and fix test suites - clean console mocks, 6-digit OTP mechanics, SeraPhany initials, and wireframe auth contracts |
| 76 | `ea3dbf1` | 2026-11-21 | feat(dashboard): align patient dashboard with wireframe BR1-BR3 - dynamic KYC gate, active consultation state, and zero visual clutter |
| 77 | `cae418d` | 2026-11-22 | feat(practitioners): align doctor directory, profile detail, and matching queue with wireframe - eliminate visual clutter and ensure responsive layout |
| 78 | `d3f282c` | 2026-11-22 | refactor(patient): refine content, eliminate diagnostic clutter, and align matching states with wireframe |
| 79 | `9edc364` | 2026-11-22 | refactor(icons): standardize semantic icons, add empty-state anchors, and align with wireframe |
| 80 | `588fb1d` | 2026-11-22 | feat(patient): implement Wireframe Screens 24-28 triage intake, review, and crisis help |
| 81 | `283d838` | 2026-11-22 | refactor(patient): modularize triage steps into reusable subcomponents and eliminate code bloat |
| 82 | `6587288` | 2026-11-22 | feat(payment): align Screens 33-42 payment checkout and invoice flow with modular subcomponents |
| 83 | `c257d8f` | 2026-11-22 | chore(cleanup): purge 2200+ lines of dead legacy modals, unused components, and imports |
| 84 | `bf5d0c5` | 2026-11-22 | feat(consultation): align Screens 43-47 chat room, in-session assessment, overtime, and session summary |
| 85 | `67bb2d7` | 2026-11-22 | chore(cleanup): purge 200+ lines of unused imports and enforce Rule of 14px across practitioner modals and chat components |
| 86 | `8e51d1f` | 2026-11-22 | fix(typography): eliminate all text-xs and size=xs occurrences across src/ and app/, lock Rule of 14px in unit tests |
| 87 | `239a354` | 2026-11-22 | feat(follow-up): align Screens 48-51 care plan, schedule picker, confirmation, and recommendation |
| 88 | `b4ecd93` | 2026-11-22 | chore(cleanup): knip dead code audit, purge 1170+ lines of unused components, dependencies, and queries |
| 89 | `0469151` | 2026-11-22 | chore(cleanup): unexport internal AccessTokenClaims type in jwt.ts |
| 90 | `9684c2c` | 2026-11-22 | feat(history): align Screens 52-56 session list, session detail, upcoming schedule, and refund flow |
| 91 | `76c058f` | 2026-11-22 | feat(community): align Screens 57-63 community feed, post detail, post authoring, editing, my-posts, crisis help, and empty state |
| 92 | `81d4039` | 2026-11-22 | feat(screening): align Screens 64-66 self-screening catalog, question form with Likert scale, and assessment result flow |
| 93 | `b4d512f` | 2026-11-22 | refactor(screening): privatize internal constants and eliminate unused exports |
| 94 | `4949b9b` | 2026-11-22 | feat(mobile): implement tahap 12 notifications and patient help center (screens 67-69) |
| 95 | `8f41b7e` | 2026-11-22 | refactor: eliminate dead code, legacy modals, and streamline notification components (-667 lines, Knip clean) |
| 96 | `fdd0858` | 2026-11-22 | feat(mobile): implement Tahap 13 Akun & Keamanan Pasien (Screens 70-73) |
| 97 | `03b4c70` | 2026-11-22 | refactor(mobile): eliminate code bloat and prune obsolete edit-profile modules |
| 98 | `bc7419d` | 2026-11-22 | feat(practitioner): implement Sub-tahap 14.1 War Room & Matching (Screens 74-80) |
| 99 | `75d2a67` | 2026-11-22 | feat(practitioner): implement complete session and in-consultation flow (Screens 81-88) [Tahap 14.2] |
| 100 | `10eb24c` | 2026-11-22 | feat(practitioner): implement clinical diagnosis, care plan editor and follow-up flow (Screens 89-92) [Tahap 14.3] |
| 101 | `59d6fb0` | 2026-11-22 | feat(practitioner): implement earnings, payout history, bank account and tax flow (Screens 93-97) [Tahap 14.4] |
| 102 | `29fe4d4` | 2026-11-22 | feat(practitioner): implement Sub-tahap 14.5 availability, schedule & professional profile flow (Screens 98-103) |
| 103 | `1c8b5c7` | 2026-11-22 | refactor(practitioner): aggressively eliminate repetitive markup and streamline profile views (-895 lines) |
| 104 | `8b2526b` | 2026-11-22 | fix(practitioner): enable preview and guest deep linking in release builds |
| 105 | `0d356d8` | 2026-11-23 | fix(router): support guest preview routes in patient layout and gateway index |
| 106 | `3ed6e24` | 2026-11-23 | fix(content): align KYC identity verification copy with wireframe, remove synthetic vendor mentions and developer codes |
| 107 | `6f51f41` | 2026-11-25 | fix(e2e): resolve deep-link, API contract, auth guard, and UI copy bugs across 103 screens |
| 108 | `b50c07e` | 2026-11-26 | refactor(mobile): remove all remaining hardcoded dummy data across screens and components |
| 109 | `26ff48a` | 2026-11-26 | refactor(mobile): purge remaining dummy fallbacks in chat, session summary, dashboard, and bank form |
| 110 | `24e3b2c` | 2026-11-26 | refactor(mobile): remove remaining hardcoded dates, sample prices, and demo IDs |
| 111 | `5f5b6de` | 2026-11-26 | fix(psychometrics): normalize staging form questions and shared responseOptions |
| 112 | `2d8a396` | 2026-11-27 | fix(mobile): wire visible UX handlers for video-call flip camera, chat attach, and follow-up calendar reminder |
| 113 | `4d13c8f` | 2026-11-28 | fix(screening): handle 403 practitioner-only dry-run permission gracefully for patient users |
| 114 | `6b346de` | 2026-11-28 | fix(release): fix production /core URL, dynamic legal URLs, crisis modal dialer, overtime guest flag, and allowBackup=false |
| 115 | `cc7db8d` | 2026-11-28 | feat(linear): resolve RLN-36 closeout guard, RLN-32 Socket.IO chat, RLN-33 care-plan boundary, RLN-34 notif persistence, RLN-37 CI & docs |
| 116 | `b043d2c` | 2026-11-28 | fix(regression): pass valid ISO-8601 date for follow-up booking and harden Socket.IO reconnect/WsException handling |
| 117 | `a04dffc` | 2026-11-28 | refactor(mobile): purge remaining fallback dummy dates, payout amounts, overtime rates, and credential dates |
| 118 | `ceee647` | 2026-11-28 | fix(api): add missing response adapters across 6 endpoints and normalize 15/16-digit NPWP validation |
| 119 | `67120c2` | 2026-11-28 | fix(mobile): resolve deep OpenAPI contract mismatches, query cache/polling bugs, and UI/runtime crash traps |
| 120 | `6e04b5a` | 2026-11-28 | fix(mobile): align care-plan OpenAPI DTO, resolve refund paymentId, preserve diagnosis/schedule state, and add submit guards |
| 121 | `5d2977d` | 2026-11-28 | fix(mobile): wire remaining FE UX guards, payment clipboard/invoice, OpenAPI adapters for cdss/followup/prescription/community/auth |
| 122 | `5fb18e5` | 2026-11-28 | fix(ci): replace failing setup-android@v3 tools step with explicit SDK 35 & NDK 26 setup |
| 123 | `6686d2d` | 2026-11-28 | fix(ci): install eas-cli before running eas build --local |
| 124 | `ab91dc0` | 2026-11-29 | fix(auth,android): enforce strong password rules, parse 422 validation messages, and fix RN 0.76 Kotlin 2.1 Gradle alignment |
| 125 | `e2fe63c` | 2026-11-29 | fix(mobile): dynamic PHQ9 triage, KYC vs onboarding 403 gate, smooth options, reply input height, folded profile header, forgot-password check-email, and AGP finalizeDsl Java 17 |
| 126 | `6a24874` | 2026-11-29 | fix(mobile): edit-profile display name & onboarding shortcut, screening form loading state, and guest shortcut on landing |
| 127 | `e1e6b18` | 2026-11-29 | fix(profile,android): give expanded profile header breathing room (240px) and enforce Java 17 compileOptions on :app |
| 128 | `e90aa4f` | 2026-11-29 | fix(auth): align MS1-MS7 screens with designer wireframe and default /forgot-password to reset |
| 129 | `3a7d9ff` | 2026-11-29 | fix(triage,profile): refetch live KYC/patient on 403, fallback KYC display name, and drop transition-all lag |
| 130 | `9d3da54` | 2026-11-29 | fix(api,ci): resolve mobile-to-core-api DTO/schema/permission mismatches and prevent D8 OOM on CI |
| 131 | `fb9c23d` | 2026-11-30 | fix(patient,api): align patient prescriptions with /patient/me/results, use /auth/logout, and cache billing order lookups |
| 132 | `cc5f4eb` | 2026-11-30 | fix(matching,onboarding,practitioner): handle AUTO_ALLOCATED/CLAIMED, combine Didit+form input, and wire practitioner views |
| 133 | `7410d51` | 2026-11-30 | chore: add agent skills and lockfile |
| 134 | `41b1215` | 2026-11-30 | chore: remove staging OpenAPI snapshot |
| 135 | `20f5c7b` | 2026-11-30 | docs: add agent guidelines |
| 136 | `12e19fa` | 2026-12-01 | fix(mobile): resolve staging live E2E bugs (schedule 403, allocation dashboard & expired ticket recovery, profile/earnings display) |
| 137 | `3288626` | 2026-12-01 | fix(mobile): complete full patient, practitioner, onboarding & staging schema audit fixes |
| 138 | `3c5c5cc` | 2026-12-01 | fix(mobile): eliminate remaining static mocks and wire real patient/psychometric/profile APIs |
| 139 | `a118f64` | 2026-12-01 | fix(mobile): resolve patient GET /practitioner 403, purge PatientContextView static triage Q&A, clarify ADMIN login notice |
| 140 | `576a195` | 2026-12-01 | fix(mobile): purge remaining payment/screening defaults, wire real patient session history & session-summary practitioner lookup |
| 141 | `074cd79` | 2026-12-01 | fix(mobile): wire statement/practitioner/psychometric/triage contracts and handle empty billing response |
| 142 | `c504319` | 2026-12-01 | fix(mobile): wire war-room socket, stable triage idempotency, lifecycle heartbeat/leave, and strict matching allocation |
| 143 | `7128baf` | 2026-12-01 | fix(mobile): align all launch-blocking OpenAPI wire payloads, reschedule, assessments, invoices, and practitioner account deletion |
| 144 | `87dca3f` | 2026-12-01 | fix(mobile): resolve yesterday QA gaps (concurrent Didit+input CTA, matching allocation, practitioner verification UX, WebRTC signaling) |
| 145 | `a005d08` | 2026-12-01 | Merge remote-tracking branch 'origin/main' into tarisrizki |
| 146 | `4d532ec` | 2026-12-01 | fix(mobile): resolve practitioner USER role probe, Didit fallback guard, and request timeout retries |
| 147 | `a74fa3e` | 2026-12-01 | feat(mobile): connect /practitioner-presence WebSocket for live War Room matching |
| 148 | `f4cf590` | 2026-12-01 | fix(mobile): keep tab bar static on tab switches and prevent back buttons from signing out |
| 149 | `13b9454` | 2026-12-01 | fix(mobile): wire payment channels fallback in checkout, practitioner-to-patient switch, and signed-in register back route |
| 150 | `2622fea` | 2026-12-01 | fix(mobile): map fallback payment channels to canonical PaymentChannelKey enum |
| 151 | `064e340` | 2026-12-03 | feat(mobile): render Duitku raw qrString as scannable SVG QR code |
| 152 | `ad45aee` | 2026-12-03 | fix(mobile): prevent QR SVG clipping when zoomed in PaymentInstructionQRIS |
| 153 | `85f0094` | 2026-12-03 | fix(mobile): highlight auto-selected server payment method in checkout |
| 154 | `fe1e701` | 2026-12-03 | feat(payment,session): add non-Duitku E2E simulation for QRIS/E-Money/Chat/VC and fix VC/account UI glitches |
| 155 | `038e67a` | 2026-12-03 | fix(video-call,invoice): fix status bar header clipping on Video Call and sync channel method label on Invoice |
| 156 | `d52ead2` | 2026-12-03 | feat(war-room): add interactive War Room simulation mode for offer -> accept -> session E2E |
| 157 | `07dcb4c` | 2026-12-03 | chore(copy): remove vendor/technical clutter (Duitku/Didit/WebRTC/dev toggles) from user-facing UI |
| 158 | `5a09bda` | 2026-12-08 | chore: update contract |
| 159 | `238f96e` | 2026-12-08 | fix(mobile): resolve QA payment/session/practitioner/socket bugs and remove technical clutter |
| 160 | `5074ead` | 2026-12-08 | fix(mobile): filter expired WAITING consultations and guard chat-room before active |
| 161 | `b5aaed4` | 2026-12-08 | Merge remote-tracking branch 'origin/main' |
| 162 | `1d42e34` | 2026-12-08 | fix(mobile): cherry-pick dashboard/chat resilience and preserve diagnosis/chat drafts |
| 163 | `0a3534f` | 2026-12-08 | test(mobile): replace static assertions with behavioral unit tests for QA fixes and payment helpers |
| 164 | `64cb002` | 2026-12-09 | fix(practitioner): preserve diagnosis form drafts, add read-only result detail, and polish session/care-plan UX |

</details>

---

## 5. Penghambat Backend, Coverage, Bukti Screenshot & Keputusan Rilis (`18.21 WIB`)

1. **Penghambat Backend Staging & Eksternal (Tereproduksi Langsung di APK Final):**
   - **`BE-01` Outbox Tindak Lanjut:** Setelah Laras mengirim hasil (`17.51.25 WIB`) dengan tindak lanjut `Ya`, pasien Nadia menekan `Periksa status` 3x (`17.52 WIB`) dan tetap mendapat `"Rekomendasi belum tersedia"`.
   - **`BE-02` `BookFollowUp` & `billing-orders/current` `FOLLOW_UP`:** `BookFollowUpHandler` / `findCurrentInitial` di staging `v4.2.0` belum selaras untuk order `FOLLOW_UP`.
   - **`BE-03` `POST /prescriptions` (`422` `@IsUUID()`):** Psikiater terverifikasi (`Fajar Nugraha`) gagal menerbitkan `Sertraline 50 mg` (`18.13.12 WIB`); FE menampilkan `"Dokumen belum diterima. Isian tetap tersedia..."` tanpa menghilangkan draf.
   - **`BE-04` `GET /referral/nearest-facilities` (`403`) & PDF Rujukan:** Psikolog (`Laras`) menerima `"Pencarian gagal. Coba kembali."` saat mencari faskes (`~17.50 WIB`); kontrak `referralReasons`, validasi psikiater, dan `letterUrl` belum aktif di staging.
   - **`BE-05` Simpan CarePlan Saat Finalisasi (`18.14.22 WIB`):** Mengembalikan `"Rencana perawatan belum dapat disimpan. Isian Anda tetap tersedia."` saat menyertakan tugas care plan; pengiriman hasil baru berhasil (`18.18.47 WIB`) setelah tugas care plan dikosongkan.
   - **`BE-06` Didit KYC Staging (`15.23–15.24 WIB`):** Mengembalikan `503 SERVICE_UNAVAILABLE` diikuti cooldown `429` (dilewati sementara).
   - **`PRD-01` & `FE-COV`:** Akun BPJS aktif, aset Play Console final, dan target coverage global `70%` (`41.93%` terukur saat ini di `73/73` suite / `724/724` tes).
2. **Bukti Screenshot Verifikasi APK Final (`24` berkas bersih):**
   - Disimpan di `/home/tarisrizki/.gemini/antigravity/brain/3d48182a-c9a9-4e98-bd98-e7a5cc78ba4f/screenshots/final_e2e/` (`01`–`15b`), dengan seluruh detail per skenario pada [`LAPORAN-FINAL-RILIS-FE.md`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/docs/LAPORAN-FINAL-RILIS-FE.md).
3. **Catatan Audit Manifest `MANUAL-REVIEWS.json` & Observasi Statis Non-Blocking:**
   - Status manifest awal tercatat di [`MANUAL-REVIEWS.json`](file:///home/tarisrizki/Projects/serapany/psikita-mobile-app/docs/MANUAL-REVIEWS.json); `PractitionerProfileScreen` sub-view `jadwal` dan `DiagnosisScreen` sub-view `follow-up` tetap selaras dengan struktur layar yang diawasi suite regresi.
4. **Keputusan Akhir: NO-GO Launching Publik**
   - Sisi FE untuk seluruh temuan audit `Item 1`–`Item 6` sudah selesai, teruji otomatis (`724/724`), dan tervalidasi ulang di dua emulator Android pada APK `2d6422389a75dc1f7ce57fd70c5ecca03dc5a569d607ef9202e097a39ad3791e`. Launching publik menunggu deploy perbaikan backend **BE-01 s.d. BE-06**, verifikasi ulang 1 siklus, kelengkapan BPJS/Play Console (**PRD-01**), serta keputusan terkait ambang coverage global `70%`.
