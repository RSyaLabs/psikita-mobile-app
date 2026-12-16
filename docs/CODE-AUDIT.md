# Audit mobile tarisrizki

Basis 64cb002. Inventaris dibuat dengan menjalankan `node scripts/source-inventory.cjs` dari mobile. AST memetakan deklarasi dan dependensi statis. Status path only menandakan isi belum dianalisis. Review manual seluruh baris belum selesai.

| Lokasi di mobile | Dampak dan tindakan | Bukti |
|---|---|---|
| src/api/followup.service.ts 15–59 | ID asal sebelumnya menggantikan ID sesi anak. Validasi DTO dan hasil booking, ikat kunci pelepasan ke sesi. | Tes 01, 26, 32 |
| src/features/follow-up/contracts.ts 31–70 | Slot lintas zona dapat jatuh pada hari UTC yang berbeda. Tolak tanggal tak cocok dan konversi dengan zona server. | Tes 32 |
| app/(patient)/patient/follow-ups.tsx 93–175 | Respons booking semula langsung memunculkan konfirmasi. Arahkan ke checkout dan verifikasi perubahan jadwal. | Perlu uji layar Expo |
| app/(patient)/patient/checkout.tsx 94–104, 385 | Tagihan lanjutan berisiko diganti INITIAL. Periksa jenis dan ID pesanan dari booking. | Perlu uji transaksi |
| src/features/session-results/diagnosis.ts 6–18 | Konflik saat membuat diagnosis bisa memicu penimpaan. Baca dahulu dan teruskan konflik. | Tes unit publikasi |
| app/(practitioner)/practitioner/diagnosis.tsx 385–469 | Status catatan tersimpan dapat usang setelah perubahan isi. Rekonsiliasi catatan dan rencana perawatan belum lengkap. | Tes 29 hanya mencakup percobaan ulang tanpa revisi |

## AUD-03 — peninjauan manual

- [Titik masuk, layout, login dan empat layar pasien](AUDIT-ENTRY.md)
- [Pendaftaran dan pemulihan akun](AUDIT-AUTH.md)
- [Referensi navigasi](NAVIGATION.csv) dihasilkan dengan `node scripts/audit-navigation.cjs` dari mobile. Daftar ini mencakup router, safeNavigateBack, deklarasi layar, Redirect dan Linking dalam app. Tujuan yang diteruskan dari komponen serta hasil runtime perlu ditelusuri terpisah.
- [Daftar versi yang ditinjau](MANUAL-REVIEWS.json) mengikat keputusan ke SHA-256. Jalankan ulang inventaris setelah perubahan. Penanda changed since review berarti pemeriksaan harus diulang.

### Temuan prioritas yang dicocokkan ulang

| Lokasi di mobile | Bukti | Risiko yang harus diuji |
|---|---|---|
| app/(patient)/patient/chat-room.tsx 439–468 dan src/components/patient/chat/InSessionAssessmentModal.tsx 34–58 | Pertanyaan kosong berubah menjadi daftar bawaan. Kode mengatur selesai di luar kondisi yang mengirim jawaban. | Saat instrumen belum termuat atau ID hilang, pasien dapat melihat asesmen selesai tanpa penyimpanan. |
| app/(patient)/patient/matching.tsx 75–85 dan 277 | Pengecekan triageId pada navigasi tidak dilakukan di handler pembatalan. | Saat ruang tunggu masih menunjukkan tiket sebelumnya, periksa ID pembatalan. |
| app/(practitioner)/practitioner/register.tsx 318–336 | Tahun lulus 2020, fasilitas dan tanggal mulai 2021 ditulis tetap ke permintaan. | Riwayat profesional yang tidak diisikan praktisi dapat ikut tersimpan. |

### Rekapitulasi AUD-03

| Laporan | File | Baris |
|---|---:|---:|
| [Titik masuk, layout, login dan empat layar pasien](AUDIT-ENTRY.md) | 10 | 1.579 |
| [Pendaftaran dan pemulihan](AUDIT-AUTH.md) | 3 | 1.378 |
| [Layar pasien A](AUDIT-PATIENT-A.md) | 13 | 5.497 |
| [Pembayaran, resep dan rujukan](AUDIT-PATIENT-PAYMENT.md) | 4 | 1.885 |
| [Profil dan keamanan pasien](AUDIT-PATIENT-PROFILE.md) | 2 | 1.363 |
| [Skrining, triase dan panggilan](AUDIT-PATIENT-SCREENING.md) | 3 | 1.285 |
| [Praktisi](AUDIT-PRACTITIONER.md) | 7 | 3.364 |
| Total | 42 | 16.351 |

Setiap berkas app memiliki satu entri manual dan setidaknya satu referensi dalam NAVIGATION.csv. Jumlah 38 pada audit otomatis menghitung rute, sedangkan 42 mencakup empat layout. Temuan mencakup cabang yang mungkin tidak dapat dicapai dari menu saat ini. Bukti keterjangkauan melalui Expo tetap diperlukan.

## AUD-04 — Komponen

Semua 162 berkas src/components dicocokkan dengan laporan, jumlah baris logis dan SHA-256. Total 19.850 baris. Laporan ini mencakup varian platform dan berkas ekspor. Temuan perilaku masih memerlukan uji interaksi.

| Laporan | Berkas | Fokus |
|---|---:|---|
| [Pasien A](AUDIT-COMP-PATIENT-A.md) | 38 | Draf chat, hasil tertunda, transaksi, jadwal dan rujukan |
| [Pasien B dan komponen bersama](AUDIT-COMP-PATIENT-B.md) | 45 | OTP, skrining, triase, bantuan, komunitas dan modal |
| [Praktisi](AUDIT-COMP-PRACTITIONER.md) | 39 | Keputusan klinis, draf, ketersediaan, jadwal dan War Room |
| [UI](AUDIT-COMP-UI.md) | 40 | Interaksi web dan native, pengguliran dialog, label dan gaya |
| [Komponen fitur di luar hitungan di atas dan tipe](AUDIT-API-TYPES.md) | 5 | Dua komponen fitur dan tiga berkas tipe |

## Validasi inventaris

Dari mobile jalankan `node scripts/source-inventory.cjs` lalu `python3 scripts/verify-inventory.py`. Verifikasi mencocokkan daftar Git lokal dengan baris CSV, sidik pemeriksaan manual, bukti laporan, referensi navigasi dan [dependensi](DEPENDENCIES.csv). Sebanyak 349 berkas JS/TS memuat 1.714 pasangan sumber dan dependensi unik, termasuk 1.038 impor lokal dengan kandidat berkas. Kandidat juga mencakup varian web dan native. Pemeriksaan ini tidak menjalankan resolusi Metro. Referensi paket melalui konfigurasi, pemuatan dinamis dan berkas non-JS perlu pemeriksaan tersendiri.

## AUD-05 — Layanan dan tipe

- [Akun dan transport](AUDIT-API-ACCOUNT.md) mencakup sembilan berkas. Prioritas pada hasil pasien yang menjadi daftar kosong saat format berubah dan hilangnya izin penerbitan resep.
- [Klinis](AUDIT-API-CLINICAL.md) mencakup tujuh layanan dan tiga modul publikasi. Prioritas pada identitas catatan, penyebab kegagalan pengiriman dan konflik diagnosis.
- [Pembayaran dan matching](AUDIT-API-PAYMENT.md) mencakup tujuh layanan dan schema tindak lanjut. Prioritas pada pemisahan identitas transaksi, tagihan dan sesi.
- [Tipe](AUDIT-API-TYPES.md) dan [validasi konteks](AUDIT-PROVIDERS.md) mencakup tipe domain dan validasi hasil asesmen. Pemeriksaan statis ini belum membuktikan kesesuaian respons staging.

## AUD-06 — Provider dan hook

[Provider dan hook dasar](AUDIT-PROVIDERS.md) mencatat risiko pemulihan sesi yang terlambat serta polling yang bertumpuk setelah aplikasi kembali aktif.

- [Kueri dan mutasi](AUDIT-QUERY.md) mencakup seluruh 22 modul query dan pembentukan kunci.
- [Utilitas](AUDIT-UTILS.md) mencakup 22 berkas termasuk penyimpanan native dan web.
- [Realtime, konfigurasi dan konstanta](AUDIT-REALTIME.md) mencakup 12 berkas termasuk socket dan integrasi Didit.

## AUD-07 — Konfigurasi

[Laporan konfigurasi](AUDIT-CONFIG.md) membedakan pemeriksaan workflow dan konfigurasi dari eksekusi build. Tidak ada APK yang dibuat.
