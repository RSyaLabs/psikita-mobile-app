# Resep · Validasi POST /prescriptions

17 Desember 2026 WIB. FE tarisrizki. Hanya pemeriksaan resep secara lokal dan pembacaan log. Tidak ada perubahan Core, transaksi staging baru, atau E2E.

## Kesimpulan untuk tim Core

Kontrak internal rilis v4.2.1 tidak konsisten. ID sesi yang dibuat oleh alur konsultasi matching selalu ULID, sedangkan validator penerbitan resep mengharuskan UUID. Ini cukup untuk menggagalkan payload yang memakai ID sesi asli. Obat yang baru dibuat oleh seeder staging juga memakai ULID. Kombinasi ini mereproduksi dua kesalahan validasi, sesuai jumlah yang dilaporkan Grafana. Nama kedua field pada request historis tidak tersedia di log publik. Versi layanan teramati 4.2.1, SHA image yang berjalan belum diketahui.

## Bukti staging

[Grafana pada menit kejadian](https://muammarzaki.grafana.net/public-dashboards/e2ae72109983418280e4624c73751181?from=2026-12-16T11:13:00.000Z&to=2026-12-16T11:13:59.999Z). Cari berdasarkan kedua ID di bawah. Waktu 16 Desember 2026 pukul 18.13.14 WIB.

- Request ID `2acc26b5-9e88-4adf-9423-c29e22c7dc1d`
- Trace ID `da8f1a9e057022deda1a181e65011df0`

| UTC | Event | Bukti |
|---|---|---|
| 11:13:14.752 | AuditTrail / state.changed | 422, payload disamarkan |
| 11:13:14.754 | HttpExceptionFilter / input.validation_failed | core 4.2.1, invalidFieldCount = 2 |
| 11:13:14.755 | http.server.request.completed | POST /prescriptions, 422 |

Core menghitung jumlah path field unik melalui flattenValidationErrors. Log tidak memuat nama path atau nilai asli. Jangan menganggap seluruh kesalahan 422 memiliki penyebab sama. Percobaan QA12 yang berhenti pada pilihan obat sebelum POST adalah kejadian terpisah.

## Kontrak dan referensi kode

Semua lokasi Core berikut relatif terhadap `serapany-api-release` **tag v4.2.1**, commit `750f67fd635cc62025ee8a9d418a9352e5eabcda`. Baca dengan `git show v4.2.1:<path>`. Checkout lokal memiliki perubahan terpisah dan tidak menjadi bukti deployment.

| File | Perilaku |
|---|---|
| src/modules/consultation/application/commands/create-consultation.handler.ts L139–147 | Consultation.create memakai id dari ulid() dan matchingRequestId |
| src/modules/consultation/application/commands/create-scheduled-consultation.handler.ts L30–31 | Sesi terjadwal juga memakai ulid() |
| src/infrastructures/database/seeders/seed-data/staging-prescription-catalog.seed.ts L251–263 | Entri obat baru memakai ulid(). Entri lama dengan kfaCode sama dipakai ulang sehingga format ID live bisa berbeda |
| src/modules/prescription/application/queries/get-paginated-medications.handler.ts L27–30 | Katalog meneruskan medication.getId() |
| src/modules/prescription/infrastructure/http/controllers/prescription.controller.ts L382–403 | POST menerima CreatePrescriptionDto lalu memakai consultationId untuk mencari sesi |
| src/modules/prescription/application/dto/create-prescription.dto.ts L18–20, L78–90 | IsUUID pada medicationId dan consultationId. Item divalidasi secara bertingkat |
| src/app.bootstrap.ts L35–40 | ValidationPipe menjalankan whitelist dan transform, melempar ValidationException |
| src/infrastructures/errors/http-exception.filter.ts L94–113 | ValidationException menjadi HTTP 422, nama field tersedia di response.messages, log publik hanya menyimpan jumlah |

Snapshot FE `staging-openapi.json` versi 4.2.1 mendefinisikan CreatePrescriptionDto.consultationId dan PrescriptionItemDto.medicationId sebagai string tanpa format UUID. FE `mobile/src/features/session-results/documents.ts` meneruskan ID konsultasi asli. Mengganti ID secara lokal akan memutus hubungan resep dengan data Core.

## Reproduksi lokal terisolasi

Dari psikita-mobile-app dengan dependensi Core terpasang di checkout sebelahnya, jalankan `node docs/qa/reproduce-rx-422.cjs`. Skrip memuat DTO dari tag tanpa checkout, menjalankan Nest ValidationPipe dengan opsi rilis dan mencatat path yang ditolak. Data sintetis satu item menggunakan dosage, frequency, duration berupa string nonkosong dan refill 0. Hanya jenis ID yang berubah. Uji ini tidak menjalankan controller, basis data, ataupun penerbitan dokumen.

| ID sesi | ID obat | Jumlah | Path gagal |
|---|---|---:|---|
| UUID | UUID | 0 | — |
| UUID | ULID | 1 | items.0.medicationId |
| ULID | UUID | 1 | consultationId |
| ULID | ULID | 2 | consultationId dan items.0.medicationId |

Keempat asersi lulus. Pemeriksaan lokal membuktikan konflik validator rilis. Untuk mengonfirmasi request historis, cocokkan trace dengan build staging dan nama field validasi bila tersedia secara internal. Tidak perlu mengirim data klinis.

## Pekerjaan FE dan syarat penutupan

- FE sebelumnya membuang path seperti items.1.frequency saat mengubah messages menjadi teks. Kini hanya nama field resep yang dikenal dipertahankan untuk petunjuk koreksi per item. Respons mentah tidak ditampilkan kepada pengguna. Draf tetap tersedia.
- Dua tes regresi baru gagal sebelum patch dan lulus sesudahnya. Total 16 tes resep lulus, enam kasus rujukan di file campuran dilewati. Tidak ada E2E.
- FE saat ini membatasi ID obat ke UUID mengikuti validator rilis. Obat ULID ditandai belum tersedia sebelum pengisian. Ini tidak menyelesaikan kompatibilitas katalog. Setelah Core mengonfirmasi format baru, selaraskan medicationIdSchema dan tes seleksi katalog di FE dengan kontrak tersebut.
- Mohon Core menerima ID sesi dan obat yang benar-benar dikeluarkan layanan, mempertahankan dukungan ID lama yang masih valid, dan menyelaraskan OpenAPI. Uji ID sintetis rusak tetap ditolak serta sesi dan obat tetap diperiksa kepemilikan, keberadaan dan kewenangannya. Verifikasi ulang dengan ID sah dari matching dan katalog. Penerbitan sukses staging belum dibuktikan.
