# Audit tes 16 Desember 2026

## Verifikasi setelah baseline Gemini 11.07 WIB

Core lokal 4.2.1 lulus TypeScript dan Vitest dengan 3.794 tes lulus serta 5 dilewati. Tes join mereproduksi deadlock sebelum perubahan. Setelah perubahan, 8 tes join dan retry lulus termasuk pemeriksaan event dan timer hanya dijalankan sekali.

662 tes dalam 62 suite lulus, sebelumnya 652 dalam 61 suite. Tambahan mencakup 404 khusus ruang tunggu, tiket lama, sesi ambigu, verifikasi detail, pembatalan dan navigasi checkout. TypeScript termasuk pemeriksaan unused, audit 151 pemanggilan API untuk 149 operasi, 400 path acuan dan 38 rute lulus. Cakupan belum diukur ulang.

## Catatan sebelumnya

Jest --runInBand --coverage mencakup app dan src. Hasil 638 tes lulus dalam 60 suite, 3.051 dari 8.485 baris (35,95%) dan 2.841 dari 8.907 percabangan (31,89%). Tes yang membaca teks sumber tidak mengukur eksekusi layar.

- unit/patientProfile dan unit/practitionerProfile memeriksa data identitas terverifikasi, pengeditan kontak, pemulihan isian serta respons profil yang tidak sesuai. Tiga pemeriksaan teks antarmuka di suite 20 dan 25 diganti dengan tes interaksi. Belum ada uji kamera atau galeri.
- unit/followUpScreen menggantikan dua pemeriksaan teks rekomendasi lama. Lima tes mencakup pemilihan waktu WITA, klik ganda, sesi asal, masa berlaku, penolakan booking dan perubahan jadwal. unit/followUpRelease mencakup tujuh kasus, unit/followUpConfirmation memakai timer virtual dan unit/patientSummary menambah tujuh kasus status surat. Layanan pada tes tindak lanjut menggunakan respons tiruan. Di Core 14 tes lokal lulus, termasuk penerimaan pembayaran dan kedaluwarsa. Tidak ditemukan suite khusus handler booking dan release di modul co-follow-up.
- unit/carePlanDeadline menguji delapan kasus tenggat dan perbedaan rencana pada pengiriman ulang. Suite 29 memeriksa pemulihan tanggal dari penyimpanan.
- unit/patientSummary dan unit/patientHistory menguji tujuh kasus dengan transport lokal atau hook tiruan. Waktu terkendali membuktikan polling berhenti setelah publikasi. Sepuluh tes Core pada tiga suite kueri pasien lulus.
- unit/clinicalAlerts dan unit/publication menambah 22 skenario pemeriksaan peringatan, alasan dan pemulihan kegagalan. Sebanyak 170 tes Core lokal lulus untuk modul CDSS dan handler publikasi.
- unit/documentPolicy dan unit/documentEditor menguji 18 kasus izin, dokumen kedaluwarsa, status, konfirmasi dan pemulihan. Layanan editor dimock. 109 tes lokal Core pada 34 berkas lulus tetapi uji tambahan ValidationPipe menolak ID konsultasi ULID (BE-12).
- unit/chatTransport dan unit/chatRetry menguji 12 skenario dengan transport lokal dan mutation TanStack. Termasuk pengiriman ganda, ID percobaan ulang, identitas pengirim, pengakuan server yang tidak cocok dan pemulihan ruang. Belum dilakukan pengujian perangkat.
- unit/consultationLifecycle.test.tsx menguji 13 skenario dengan QueryClient asli, waktu terkontrol dan layanan tiruan. Cakupan baris hook 75/79 (94,93%). Tiga suite handler Core lokal untuk join, heartbeat dan leave lulus 10/10. Tes tersebut tidak mereproduksi transaksi database bersamaan di staging.
- unit/paymentConfirmation menguji konfirmasi tertunda, perubahan tagihan dan transaksi, penguncian pemeriksaan, respons setelah keluar serta pemisahan BPJS. Refetch dan sinkronisasi pembayaran menggunakan mock.
- unit/patientPrescription.test.tsx memeriksa navigasi dari daftar terbit ke detail, kode yang hanya muncul di detail, sesi belum terbit, status nonaktif dan kedaluwarsa.
- unit/sessionAssessmentContract.test.tsx memeriksa katalog per sesi, versi, ID, respons tidak lengkap, batas alasan penolakan dan pemulihan setelah respons salah.
- Kedua suite tersebut lulus dengan --detectOpenHandles tanpa laporan handle tertinggal.

Pengukuran modul src/features di bawah mencakup layar, hook dan utilitas yang berada di folder tersebut. Belum termasuk semua lapisan API dan komponen terkait. Ini belum membuktikan cakupan logika bisnis 85%.

| Fitur | Baris dieksekusi | Baris terukur |
|---|---:|---:|
| Triase | 80 | 217 |
| Matching | 96 | 308 |
| Pembayaran | 137 | 542 |
| Konsultasi | 25 | 361 |
| Hasil sesi | 449 | 637 |
| Tindak lanjut | 48 | 84 |
| Resep | 13 | 15 |

Suite 12 sekarang menjalankan hook triase dengan sembilan pertanyaan. Perhitungan lokal dari lima pertanyaan dan pemeriksaan konstanta dihapus. Navigasi layar dan dialog bantuan darurat masih perlu diuji. patientMatching menguji alokasi, pembatalan saat menunggu tagihan, respons terlambat dan kegagalan. catalogSelection menggantikan ekspektasi biaya buatan di suite 26 dan 27. Pengujian layar checkout dan pembayaran sandbox masih terbuka. Kondisi kosong pada laporan berarti tes belum mengeksekusi file fitur secara langsung.

# Audit tes 14 Desember 2026

Jest berjalan dengan --ci --silent --coverage --coverageReporters=text-summary. Hasil 434/434 dalam 34 suite. Cakupan baris 1.722/8.249 (20,87%), percabangan 1.316/8.458 (15,55%). Baseline awal 20,05% baris. Cakupan logika kritis belum diukur terpisah.

- Suite 01 dan 26 memakai bentuk pemesanan dan rekomendasi yang sesuai dengan pemisahan sesi asal dan lanjutan.
- Suite 14, 15 dan 23 masih mengandung pemeriksaan teks sumber. Tiga tes tampilan CarePlanDetailView pasien dihentikan setelah jalur tersebut dihapus. Tes privasi memeriksa tidak adanya akses catatan privat.
- Suite 29 merender layar dan menguji kegagalan finalisasi, retensi saran, pemakaian ID catatan yang sama serta tujuan navigasi setelah sukses.
- Suite 32 menguji 11 kasus status, jadwal, validitas, zona waktu dan booking tidak lengkap.
- unit/publication.test.ts menguji status publikasi, batas saran, respons hilang, diagnosis berbeda dan konflik saat membuat diagnosis.

Belum selesai menilai setiap tes secara manual. Berikutnya uji layar checkout dan pembayaran, perubahan isi setelah kegagalan serta pemulihan setelah aplikasi ditutup.

Pemeriksaan terakhir sebelum kembali ke Fase 0 menambahkan 14 kasus di unit/clinicalNote.test.ts dan suite 30. Kasus mencakup revisi draf memakai versi terbaru, respons finalisasi hilang, identitas berbeda, dan payload PATCH. Hasil ini hanya berlaku untuk tes lokal. Pemeriksaan AUD-08 atas validitas seluruh tes masih tertunda.

## AUD-08 — Indeks pengujian dan hasil pembacaan awal

[434 hasil Jest beserta lokasi](TEST-CASES.csv) mencakup semua parameter uji dari 34 suite. Hasil dijalankan ulang dengan dua worker. Untuk memperbarui indeks dari mobile gunakan `node_modules/.bin/jest --ci --silent --maxWorkers=2 --testLocationInResults --json --outputFile=/tmp/sera-audit-locations.json` lalu `node scripts/audit-tests.cjs /tmp/sera-audit-locations.json`.

Sebanyak 138 kasus merujuk langsung ke operasi berkas dan 77 lainnya memakai variabel hasil pembacaan dalam lingkup yang sama. Total 215 kandidat pemeriksaan statis. Tujuh kasus memanggil render langsung, empat mencantumkan simulasi interaksi. Kategori dapat bertumpang tindih. Analisis nama variabel dapat salah mendeteksi nama yang sama atau melewatkan helper. Label check behavior berarti masih perlu ditinjau, bukan bukti tes perilaku.

| Berkas di mobile/__tests__ | Keputusan dan alasan |
|---|---|
| 11, baris 5–16 dan 251–290 | Pengujian fungsi hanya menguji keberadaan, validasi OTP dan pembentukan tujuan disalin di dalam tes. Ganti dengan interaksi login, input kode dan pengalihan yang dipakai layar. |
| 12, baris 1–20 | Daftar pertanyaan dibuat dalam suite. Perlu mencocokkan perilaku dengan instrumen yang dipakai aplikasi. |
| 27, baris 34–98 dan 101–157 | Pertahankan pengurutan dan pemetaan kanal. Tambahkan data tanpa tanggal untuk menguji fallback yang dijanjikan judul. Ganti pencarian potongan kode dengan interaksi saat refetch. |
| 28, baris 93–157, 249–285, 316–335 dan 377–470 | Pertahankan pengujian draf, format durasi dan keadaan baca-saja. Harness keputusan klinis tidak menguji perpindahan nyata ke editor perawatan. Tes lobi hanya memeriksa tab awal tanpa benar-benar melepas komponen. |
| 29, baris 47–89 | Pertahankan simulasi gagal finalisasi. Tambah uji versi berubah, klik ganda dan revisi pada layar. |
| 30, baris 1–30 | Pertahankan adapter dan pemeriksaan PATCH. Tambah respons dengan consultationId berbeda. |
| 31, baris 4–25 | Pertahankan pemisahan pasien dan ambiguitas. Tambah data lengkap dengan ID tiket dan praktisi yang bertentangan. |
| 32, baris 1–38 | Pertahankan validitas waktu dan batas tanggal. Tambah uji navigasi pembayaran slot dengan tagihan resmi. |
| unit/clinicalNote.test.ts dan unit/publication.test.ts | Pertahankan pemulihan respons hilang dan verifikasi identitas. Tambahkan interaksi query serta cache di layar. |

Berkas 01–26 masih dalam peninjauan manual. Indeks statis tidak menyelesaikan AUD-08.

Berkas yang sudah ditinjau penuh pada kelompok ini

- mobile/__tests__/27-staging-qa-fixes.test.ts
- mobile/__tests__/28-practitioner-state-ux-fixes.test.tsx
- mobile/__tests__/29-diagnosis-publication-retry.test.tsx
- mobile/__tests__/30-session-note-recovery.test.ts
- mobile/__tests__/31-matching-allocation.test.ts
- mobile/__tests__/32-follow-up.test.ts
- mobile/__tests__/unit/publication.test.ts
- mobile/__tests__/unit/clinicalNote.test.ts
- mobile/scripts/audit-tests.cjs
