# Seraphany · Pemeriksaan FE dan serah terima staging

16 Desember 2026, WIB. Mobile tarisrizki, tanpa perubahan Core dan DevOps. Didit dilewati. Hanya gunakan akun QA dan pembayaran sandbox.

## Bukti pembanding sebelum patch

Sumber [dashboard Grafana](https://muammarzaki.grafana.net/public-dashboards/e2ae72109983418280e4624c73751181) rentang 17.25–17.55 dan 18.00–18.23 WIB serta rekaman layar Gemini. Waktu berdasarkan log HTTP. Korelasi waktu saja tidak menjamin request berasal dari pengguna yang sama. Jangan menyimpulkan penyebab berdasarkan status HTTP saja.

| Reproduksi dan ekspektasi | Observasi | Tindak lanjut |
|---|---|---|
| Praktisi menyelesaikan sesi dan mengirim hasil. Finalisasi satu catatan semestinya berhasil sekali. | POST /consultation/note/:noteId/finalize pukul 17.51.28 dan 18.14.26 mengembalikan 500 dengan Deadlock Exception. Ada 201 pada 17.51.29 dan 18.14.26. | Core periksa urutan lock dan batas transaksi saat finalisasi bersamaan. Korelasikan dengan request ID di log internal. Pastikan satu catatan final dan satu event setelah retry. |
| Psikolog yang menangani sesi mencari fasilitas dari editor rujukan. | GET /referral/nearest-facilities pada 17.50.19 ditolak 403. | Periksa pemuatan resource, hubungan praktisi dan pasien, kebijakan akses. FE mengirim patientId, city, limit, includeReasons. Tidak menghapus pemeriksaan izin. |
| Psikiater memilih obat dari katalog dan mengonfirmasi. | POST /prescriptions pada 18.13.14 ditolak 422 validation. | Identifikasi kolom ditolak dari log internal. Core HEAD cc76fe0d create-prescription.dto.ts:78 mensyaratkan UUID untuk consultationId. Diff lokal sudah menerima ULID. Verifikasi versi deploy, jangan mengganti ID sesi dengan UUID buatan. |
| Psikiater membuka rencana perawatan yang belum dibuat. | 18.14.26 care-plan 403. Controller Core care-plan.controller.ts:69–74 hanya mengizinkan PSYCHOLOGIST untuk create. | Kesalahan FE pada aplikasi sebelumnya. Sembunyikan editor dan jangan kirim tugas lama dari psikiater. Akses baca tetap dipertahankan. |
| Psikolog memilih tindak lanjut lalu pasien melihat hasil. | Submit 200 pada 17.51.29. GET /follow-ups/me 200 berulang 17.52.04–17.52.42, rekomendasi belum terlihat. | Periksa keputusan required, durationMinutes, windowDays, originConsultationId, event dan handler, lalu baris rekomendasi. Log status tidak membuktikan respons kosong. Core memiliki jalur EventBus, belum terbukti masalah outbox. |
| Praktisi masuk sebelum/selama pembayaran dan pasien menunggu selesai. | Join 400 antara 18.00.04–18.06.48, heartbeat 400 pada 17.48.33 dan 18.09.42. | Bandingkan status live dan izin saat request, termasuk sesi yang selesai dari perangkat lain. |
| Booking FOLLOW_UP berbayar | Risiko dari kode lokal, belum terbukti di staging. | book-follow-up.handler.ts:186–198 tidak mengisi gatewayChannel, billing-order.service.ts:477–483 membutuhkannya dan :88–93 mencari INITIAL. Konfirmasi order type serta cara membaca tagihan existing. |

## Perubahan dan pemeriksaan lokal

- CarePlan hanya bisa dibuat psikolog terverifikasi yang ditugaskan pada sesi. Pengiriman saran psikiater tidak lagi memanggil create CarePlan dari draf lama. Uji draf lama gagal sebelum perubahan dan lulus setelah perubahan. Tugas lama yang tidak ikut dikirim diberi keterangan.
- Join dan heartbeat membaca ulang status sebelum mengirim perubahan. Penolakan eksplisit entitlement saat menunggu dihormati, keputusan join tetap milik server bila field tidak tersedia.
- Resep tetap menggunakan ID sesi asli. Validasi ID obat, koreksi item setelah ditolak dan pemisahan kesalahan muat ulang dari kegagalan penerbitan. Panduan saat akses fasilitas ditolak.
- Tindak lanjut membedakan peninjauan, menunggu pembayaran, kedaluwarsa, dibatalkan, selesai dan absen. Instruksi pembayaran menghormati batas waktu terdekat slot dan tagihan.
- APK awal 132d94390155de3c9d3d7286866390c9898a193585e1aa3fe6f080854a37dea8 terpasang di kedua emulator. Bima dapat membuka checkout, tetapi nama yang belum tersedia menghasilkan judul janggal. Raka mengirim triase dari UI 19.31.32, /triage 201. Saat layar kasus Fajar terbuka GET /matching-requests/offers/me 200 pada 19.32.12 dan 19.32.55, tanpa penawaran di UI. Log juga mencatat CdssSourceObservationRequestedEvent dan UnprocessableEntityException pada 19.31.34–38. Perlu korelasi internal, belum terbukti terkait tiket.
- Perbaikan lanjutan memakai judul netral bila nama kosong dan interval polling stabil per mount untuk penawaran, antrean dan chat. Sebelumnya interval acak bisa berganti setiap render hitung mundur dan menunda polling terus-menerus. Tes offerRefresh.test.tsx menjalankan satu render tiap detik selama 12 detik, memeriksa pemuatan kedua serta penghentian sesudah unmount.
- Jest 746/746, 76 suite. TypeScript noEmit, noUnusedLocals, noUnusedParameters lulus. Pengujian lokal tidak membuktikan bahwa layanan staging menerbitkan rekomendasi atau dokumen.

## Hasil dua emulator, QA11

SHA-256 yang dibaca kembali dari APK terpasang pada emulator-5560 dan emulator-5562 sama, 4b440e261471fbd9e4ee39b75d9ce6ef95fd15509b67c1f6d205554458279195. Android staging, alur lewat UI tanpa membuat data langsung lewat API.

- 19.37.12–19.37.52, daftar kasus aktif memuat ulang pada detik 12, 22, 32, 42 dan 52. Raka belum mendapat pasangan saat diperiksa. Tiket Raka tidak dikirim ulang. Pengujian berikutnya menggunakan akun terpisah Nadia dan Laras.
- 19.38.43 triase 201, 19.38.58 claim 201. Di layar pasien nama Laras sesuai dengan praktisi yang menerima Nadia. 19.39.33 pembayaran BCA VA Rp150.000 dibuat (201), 19.41.15 webhook Duitku Sandbox 200. QA11 memerlukan tombol Saya Sudah Bayar setelah kembali dari Chrome.
- Join kedua pihak 200 pukul 19.41.24 dan 19.41.42. Dua pesan berbeda muncul di masing-masing perangkat. Enam heartbeat 200 antara 19.41.49 dan 19.42.57. Finish 200 pukul 19.43.03. Tidak ada join atau heartbeat 400 di rentang sesi ini.
- Dua penghentian paksa saat mengedit keputusan klinis dan rencana perawatan sebelum Simpan. Asesmen, saran, tugas, frekuensi, tenggat 7 hari dan pilihan tindak lanjut pulih. Pasien melihat status menunggu sebelum publikasi.
- Pencarian fasilitas Jakarta ditolak. Uji pengiriman hasil dilakukan dalam skenario QA tanpa rujukan dengan CarePlan satu tugas dan tindak lanjut Ya 30 menit, 14 hari. SOAP 201, finalisasi 500 kemudian 201, diagnosis 201, CarePlan 201 dan submit 200. Hasil baru muncul otomatis di akun pasien. Saran QA11 sesuai dan catatan privat tidak tampil. Praktisi dapat membuka detail hanya-baca. Penerbitan surat belum lulus.
- Status tindak lanjut masih belum tersedia setelah muat ulang. Jangan menandai booking, pembayaran lanjutan, atau jadwal terkonfirmasi sebagai lulus.

### Korelasi untuk tim Core, 16 Desember WIB

| Waktu | Operasi dan hasil | Request ID | Trace ID |
|---|---|---|---|
| 19.44.06 | GET /referral/nearest-facilities 403, resource denied, peran PSYCHOLOGIST | e424b4bf-8bd7-458f-9287-81ada4122fc6 | 773534e51f983d0433c3eb908874299c |
| 19.45.27 | POST /consultation/note/:noteId/finalize 500 DeadlockException PostgreSQL | 28237b60-a839-4505-8305-8f567f03caba | 2432f71200d159364fa035f191aad63a |
| 19.45.27 | Finalize ulang 201 | f1d379b0-b795-4b4a-842b-336c84cce27d | e314d2c89561821655b11d0add22a698 |
| 19.45.28 | POST /consultations/:consultationId/result/submit 200 | ffb8e5d8-3212-4c4f-9904-4253aa9caec4 | d3dfc5249e913ba0fafc782f8eb925af |
| 19.45.31 | GET /follow-ups/me 200 | eedfe893-da9b-4410-9761-84306e039a66 | 04476019dfdc551c1067d3a286768e5a |
| 19.46.01 | GET /follow-ups/me 200 | fc283a01-4b73-4f5b-97eb-0f286b9c9806 | d8791ca26b47eb7d05dfc3dbdb35d42b |

Pada trace submit yang sama tercatat UnprocessableEntityException berkaitan dengan observasi CDSS. Ada juga CdssSourceObservationRequestedEvent ForbiddenException dan UnprocessableEntityException di sekitar 19.45.27–32. Periksa pemrosesan observasi dan antrean gagal secara terpisah. Belum ada bukti bahwa CDSS menyebabkan rekomendasi hilang. Pastikan keputusan diterima sebagai required=true, durationMinutes=30, windowDays=14 dan bandingkan isi respons GET dengan originConsultationId. Jangan menyimpulkan dari 200 saja.

## QA12 · Kandidat staging terakhir

SHA-256 a1e9ceb9608352e5c95fe185c3eadcfb8bb4a221bd1816778281fc669f531bc7 dikonfirmasi pada kedua instalasi. APK debug-signed untuk QA, 25 pustaka native per arsitektur arm64-v8a dan x86_64. Belum diuji di perangkat ARM fisik. Penandatanganan produksi dan distribusi tidak dilakukan.

- FE kini membaca ulang status tagihan saat instruksi terbuka dan ketika aplikasi kembali aktif. Tidak mengirim permintaan sinkronisasi gateway untuk setiap polling tagihan yang masih menunggu. Tes instruksi QRIS gagal sebelum patch dan lulus sesudahnya. Teks editor CarePlan tidak lagi menjanjikan daftar tugas pasien yang belum didukung kontrak. Pengujian tampilan editor menggantikan pemeriksaan teks sumber lama.
- Uji ulang Jest 746/746, 76 suite, TypeScript dengan unused lulus, audit 151 panggilan/149 operasi, 400 path dan 38 rute lulus. Angka coverage dari laporan Gemini tidak diukur ulang di sini.
- Setelah pembaruan, hasil sesi Laras tetap terbaca dari riwayat Nadia. Rekomendasi belum tampil. Uji baru memakai pasien QA Nadia dan psikiater QA Fajar. Triase 201 pukul 19.52.50, penawaran muncul tanpa memilih praktisi, claim 201 pukul 19.53.02. Tagihan dan pembayaran baru 201 pada 19.53.23–24. VA BCA berbeda dari QA11, Rp150.000, merchant staging.
- Webhook sandbox 200 pukul 19.54.20. Setelah kembali dari Chrome, pasien otomatis masuk ke chat tanpa menekan Saya Sudah Bayar. Join 200 pada 19.54.30. Back fisik membawa pasien ke dashboard yang menandai transaksi lunas. Dua leave 200 pada 19.54.43 dan 19.54.47. Kedua pihak masuk kembali, percakapan dua arah pulih, finish 200 pada 19.55.09. Tidak ada 400 join/heartbeat yang terlihat pada alur ini.
- Editor CarePlan tidak tersedia bagi psikiater. Tidak ada POST CarePlan atau 403 CarePlan. GET 404 sebelum dokumen dibuat sesuai kondisi kosong. Hasil sesi simulasi diterbitkan tanpa resep setelah pengujian katalog terpisah. Pasien menerima saran QA12 Fajar, bukan hasil lama Laras. Teks privat tidak tampil pada halaman hasil.
- Skenario tindak lanjut Ya, 60 menit, 14 hari. Setelah polling dan tombol Periksa status, rekomendasi masih belum tampil pukul 19.57.56. Data log HTTP tidak memuat isi daftar pasien. Untuk membedakan data kosong dari kegagalan pemetaan FE, tim Core perlu mengecek payload aktual berdasarkan trace di bawah. Pengujian booking hingga pembayaran lanjutan belum bisa dilakukan dari kedua sesi baru.

### Bukti untuk tim Core · QA12

| Waktu WIB | Operasi | Request ID | Trace ID |
|---|---|---|---|
| 19.56.08 | GET /medications 200, hasil pencarian dipilih tetapi format ID tidak lolos validasi UUID FE | 703d5141-4b30-4a7c-8726-79176dbca22e | f238aec3cc866f884c1522565224aa22 |
| 19.57.07 | POST /consultation/note/:noteId/finalize 500 DeadlockException | e5dce28d-185c-4bfd-a28f-8e566a3b66d1 | a99f2b54f8f9c045efe9364f131bb87b |
| 19.57.08 | Finalize ulang 201 | 089ef124-6511-444f-8c28-c300599ddda7 | a9277757d6d9bc14e028025240a94b74 |
| 19.57.09 | POST /consultations/:consultationId/result/submit 200 | 0d41473c-92e8-4601-ae29-ac2a4282f4e1 | d0be42cee5dbdfdabcc143e4e4daef98 |
| 19.57.10 | GET /follow-ups/me 200 | 13d4695c-04da-4c53-8f4b-978b19853d5b | 712cda4f39df5a59afa99216a5500179 |
| 19.57.25 | GET /follow-ups/me 200 | 8e8c9d92-e802-4a5b-8031-f80f88f303fd | e34b0fe892de8c27a39f7b9025464fa4 |

**Resep.** Cari sert di formulir psikiater, pilih Sertraline 50 mg. FE menolak ID sebelum POST. Lihat mobile/src/features/session-results/DocumentEditor.tsx dan documentDraft.ts. Pada Core, src/infrastructures/database/seeders/seed-data/staging-prescription-catalog.seed.ts:257 membuat ID obat baru dengan ulid(), sedangkan src/modules/prescription/application/dto/create-prescription.dto.ts:21 memvalidasi medicationId dengan IsUUID. Seeder dapat memakai ulang entri lama sehingga format ID live tetap harus dicocokkan oleh Core. Pastikan obat yang ditawarkan GET dapat direferensikan POST dan cocokkan juga tipe consultationId. Tidak ada 422 baru pada QA12.

**Keputusan.** Belum siap untuk rilis publik. Pantau deadlock meski retry berhasil. Ulangi penerbitan resep, rujukan, tindak lanjut dan verifikasi tidak ada duplikasi setelah perbaikan. BPJS dan Didit di luar putaran ini. Jangan menerapkan kesimpulan dua sesi ini pada seluruh akun atau seluruh perangkat.
