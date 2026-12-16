# Catatan untuk tim backend

## Temuan staging 4.2.1 pada 16 Desember 2026 WIB

- 11.33.30, join praktisi setelah pasien masuk. 500 DeadlockException, berhasil 200 pukul 11.33.43. Core lokal membaca ulang sesi setelah rollback dan menjalankan event serta timer di luar retry. Verifikasi ulang setelah rilis Core.
- 11.31.21, GET detail pasien setelah klaim menghasilkan 503 dengan pesan umum. War Room kini memakai nama dalam daftar bila tersedia. Penyebab 503 belum diketahui.
- 11.31.02, Grafana mencatat kegagalan sinkronisasi observasi triase SATUSEHAT. Periksa respons integrasi dan antrean retry secara terpisah dari publikasi hasil yang berhasil.
- 404 ruang tunggu dengan MATCHING_REQUEST_NOT_FOUND berarti tiket kosong. Mobile tetap memblokir galat lainnya. Ringkasan sesi tanpa relasi tiket dan pasien perlu detail untuk memverifikasi pemilik.

Lihat [kronologi dan sumber log](EXPO-E2E-REPORT.md).

## Catatan sebelumnya

## Pembaruan 16 Desember 2026

Status ini menggantikan catatan historis di bawah untuk poin terkait. Perubahan lokal belum diterapkan di staging.

- BE-01. [Grafana](https://muammarzaki.grafana.net/public-dashboards/e2ae72109983418280e4624c73751181) pada 14 Desember WIB mencatat HTTP 500 dengan deadlock saat keluar sesi (06.17.28) dan finalisasi catatan (06.18.22). Sampel 16 Desember pukul 02.35–05.35 WIB tidak memuat lalu lintas konsultasi. Uji lokal dua transaksi dengan urutan penguncian terbalik memverifikasi retry. Ulangi kedua tindakan dari Expo sambil memeriksa log.
- BE-05. Sebelum perbaikan, penolakan insert outbox meninggalkan RESULT_SUBMITTED. Setelah SQL memakai konteks transaksi yang sama, status tetap PENDING_RESULT dan saran tidak diterbitkan. Dua publikasi serentak menghasilkan satu event. Bukti di test/consultation/publication-postgres.integration.spec.ts dengan basis data PostgreSQL kosong sementara melalui SERAPH_TEST_SOCKET.
- BE-09. Pembaruan 4.2.1 memakai resolusi khusus dotgitignore dari tag resmi. Tes rilis lulus. Riwayat sebelumnya berikut ini. Override minimatch global memaksa dotgitignore memakai versi yang tidak kompatibel. Setelah resolusi ulang per dependensi, 13 tes workflow lulus.
- BE-10. Core lokal menyediakan referralReasons saat pencarian fasilitas dengan includeReasons=true. Pastikan database lingkungan tujuan berisi alasan resmi dan respons mengembalikannya sebelum merilis mobile. Pilihan kosong menghentikan pengajuan. ID hilang atau nama berubah ditolak dengan 422.
- BE-12. Validator lokal menerima ID konsultasi ULID dan UUID. ID obat tetap UUID. Perlu konfirmasi penerbitan dari akun psikiater di staging.

## Pemeriksaan Core API lokal 15 Desember 2026

Acuan checkout serapany-api-release versi 4.2.0 pada cc76fe0d dengan 10 file termodifikasi dan 4 file baru yang sudah ada. Hasil di bawah berlaku pada kondisi lokal tersebut. Tidak ada perubahan kode Core API dalam pemeriksaan ini. Versi staging dan produksi belum terkonfirmasi.

- BE-01. Checkout saat ini menyertakan retryDeadlock untuk leave dan finalize. Handler finalize juga mengembalikan catatan yang sudah selesai tanpa penerbitan ulang. Perubahan tersebut masih lokal. Tes dengan deadlock buatan belum membuktikan kejadian di Grafana terselesaikan.
- BE-03 dan BE-07. Penambahan hasSessionEntitlement di get-consultation.handler.ts, resultStatus dan warRoomMatchingRequestId pada daftar konsultasi pasien berada dalam diff lokal. Pastikan kontrak yang terpasang mendukung ketiganya.
- BE-04. patient-consultation-read.handlers.ts baris 89–90 dan 125–126 lokal menyaring FINISHED serta RESULT_SUBMITTED. Dua kondisi pada detail belum ada pada HEAD cc76fe0d. Mobile menggunakan daftar terbit untuk mengizinkan pengambilan kode resep melalui detail. Backend tetap perlu memverifikasi filter saat rilis.
- BE-05. consultation.dao.ts menggunakan em.transactional dan dua tx.getConnection().execute. Periksa rollback pada database uji saat insert outbox gagal. Tes unit tidak membuktikan atomisitas.
- BE-09. Vitest lokal dengan --no-cache --maxWorkers=3 menjalankan 762 berkas. 3.769 tes lulus, 4 gagal dan 5 dilewati. Empat kegagalan di test/release/release-workflow.spec.ts meliputi gate rilis biasa dan minor, pembuatan tag pada fixture serta dry run. dotgitignore 2.1.0 memerlukan minimatch ^3.0.4 dan memanggil minimatch.makeRe di lib/dotignore.js baris 23. Override root ^11.0.1 menghasilkan 11.0.9. Resolusi dari dotgitignore pada Node dan Bun mengembalikan typeof makeRe === "undefined". Tim BE perlu memperbarui rantai alat rilis dan mengulang keempat tes pada fixture.
- BE-10. staging-referral.seed.ts memuat alasan khusus staging. Data ini tidak memberi jaminan ID produksi yang valid. Jangan menyalin fixture menjadi katalog produksi.

**BE-10 · P0 · 15 Desember 2026** — Pembuatan rujukan membutuhkan katalog alasan.
Pada sesi psikolog, pilih rujukan lalu cari fasilitas. POST /consultation/{consultationId}/referral
mewajibkan reasonId dan reasonName. ReferralDao.save menggunakan getReference untuk alasan
yang sudah tersimpan (referral.dao.ts baris 21–26). OpenAPI staging tidak mencantumkan
operasi untuk mengambil katalog tersebut. Mohon sediakan daftar ID dan nama resmi per lingkungan
atau endpoint baca. Mobile mendukung konfigurasi EXPO_PUBLIC_REFERRAL_REASONS berupa array
objek id dan name. Tanpa katalog resmi pengajuan dinonaktifkan. Temuan kontrak, belum reproduksi UI.

Belum dikirim. Tidak ada perubahan di repo backend. Temuan awal di bawah perlu dicocokkan dengan versi staging yang berjalan. Jangan sertakan data pasien atau kredensial dalam bukti.

| ID | Pengujian dan bukti yang tersedia | Permintaan |
|---|---|---|
| BE-01 P0 | Pada 14 Desember 2026 sekitar 06.17.28 WIB saat leave dan 06.18.22 WIB saat finalize, [Grafana staging](https://muammarzaki.grafana.net/public-dashboards/e2ae72109983418280e4624c73751181) mencatat deadlock. Reproduksi dengan mengakhiri sesi lalu finalisasi catatan. Hubungan kausal kedua kejadian belum terbukti. | Periksa urutan penguncian, rollback dan idempotensi. Catatan seharusnya final tepat satu kali. |
| BE-02 P0 | Klaim kasus War Room dapat menghasilkan respons tanpa ID sesi langsung. | Sertakan relasi tiket dan sesi untuk kedua akun. |
| BE-03 P0 | Kontrak staging belum menjamin status akses praktisi sebelum join. | Dokumentasikan keputusan join saat hak akses belum diketahui. |
| BE-04 P0 | Bandingkan daftar dan detail hasil pada sesi yang baru diterbitkan. Audit awal 4.2.0 menemukan filter berbeda. | Terapkan syarat publikasi yang sama. |
| BE-05 P0 | Tinjau finalizeResult dan outbox di consultation.dao.ts. Konteks transaksi SQL belum jelas dari pembacaan kode. | Uji rollback saat penulisan outbox gagal. |
| BE-06 P1 | Belum ada kontrak ringkasan rencana perawatan khusus pasien. | Definisikan bidang yang boleh ditampilkan ke pasien. |
| BE-07 P1 | Daftar konsultasi pasien belum menjelaskan semua status hasil dan relasi matching. | Lengkapi DTO dan OpenAPI. |
| BE-08 P1 | Dokumen pembuatan sesi dan alokasi otomatis perlu diselaraskan. | Tegaskan idempotensi dan kapan sesi dibuat. |
| BE-09 P1 | Audit awal rilis mencatat empat tes workflow gagal terkait minimatch. | Ulangi dengan versi dependensi rilis. |
| QA-Web | Buka Expo Web di localhost port 8096 lalu masuk. Preflight /core/auth/password/login diblokir sebelum respons autentikasi dapat dibaca. | Konfirmasi origin pengujian yang disetujui untuk staging. |

Waktu dan jejak permintaan untuk BE-02 hingga BE-09 belum tersedia pada putaran ini. Informasi di atas merupakan bahan investigasi, bukan konfirmasi akar masalah staging.

**BE-11 · P1 · 15 Desember 2026** — Pembaruan status pengiriman pesan.

- Core lokal, modul co-conversation. message.entity.ts baris 44 membuat pesan dengan status PENDING. send-message.handler.ts baris 43 dan 68 mencari pesan dengan kunci ruang, pengirim dan clientMessageId lalu menyimpan pesan baru. messaging.gateway.ts baris 219 meneruskan pesan ke ruang.
- Metode markAsDelivered pada message.entity.ts baris 65 hanya ditemukan pada definisi dan tes unit di src. Belum ada bukti perangkat penerima mengonfirmasi pengiriman di staging.
- Untuk verifikasi dua akun, kirim pesan di sesi aktif, tunggu sampai penerima membukanya dan periksa status riwayat pengirim setelah menyambung ulang. Konfirmasikan kapan status berubah ke DELIVERED dan READ. Jangan sertakan isi percakapan pada laporan.
- Mobile menampilkan “Tersimpan” untuk PENDING yang telah muncul di riwayat server. “Terkirim” dan “Dibaca” membutuhkan status eksplisit. Sebanyak 32 tes lokal modul percakapan lulus, tanpa simulasi perangkat staging.

## BE-12 · P0 · 15 Desember 2026 — ID konsultasi ditolak saat menerbitkan resep

Temuan pada checkout lokal Core 4.2.0, belum dikonfirmasi pada versi staging yang terpasang. Alur terdampak adalah penerbitan resep oleh psikiater melalui POST /prescriptions dan publikasi hasil yang memerlukan resep.

- create-consultation.handler.ts baris 140 dan create-scheduled-consultation.handler.ts membuat ID konsultasi dengan ulid(). create-medication.handler.ts baris 20 menggunakan randomUUID() untuk obat.
- prescription/application/dto/create-prescription.dto.ts baris 78–80 menggunakan IsUUID pada consultationId. prescription.controller.ts baris 391 menerima CreatePrescriptionDto. app.bootstrap.ts baris 35–40 mendaftarkan ValidationPipe global dengan ValidationException (422).
- Reproduksi lokal tanpa jaringan atau data pasien. Muat DTO asli dengan metadata dekorator, jalankan ValidationPipe Nest dengan whitelist dan transform. Gunakan satu item dengan kolom wajib terisi, refill 0 dan ID obat UUID. Kontrol dengan ID konsultasi UUID diterima. Mengganti ID konsultasi menjadi ULID menghasilkan “consultationId must be a UUID”. Pengujian terisolasi memakai exception factory standar untuk membaca pesan, sehingga 422 adalah pemetaan di bootstrap, bukan respons HTTP yang diamati.
- Harapan untuk BE adalah menerima format ID yang diterbitkan layanan konsultasi dan menambah uji integrasi melalui pipe HTTP sebelum handler. Pertahankan pembatasan psikiater dan pemeriksaan penugasan. Mobile tetap mengirim ID asli dan menjaga isian pada penolakan. Jangan mengganti ID dengan UUID buatan.

## BE-13 · P1 · 15 Desember 2026 — teks pengganti saran pasien

Pemeriksaan kode lokal Core 4.2.0 di src/modules/patient/application/queries/patient-result.mapper.ts, fungsi toPatientConsultationResultDto. Pada GET /patient/me/results dan detail, jika patientFacingAdvice kosong, mapper mengisi kalimat umum. Nama praktisi kosong juga diganti nama generik. Mohon kembalikan null atau indikator eksplisit agar klien dapat membedakan saran personal dari teks pengganti. Mobile menyaring nilai persis dari mapper. Jika praktisi mengetik kalimat yang identik, nilainya juga akan disaring. Belum direproduksi di staging.

## BE-14 · P1 · 15 Desember 2026 — ketersediaan berkas surat

Core lokal di src/modules/referral/application/commands/generate-referral-letter.handler.ts membentuk URL dari ID lalu menyimpannya. Handler ini tidak memperlihatkan pembuatan atau unggahan berkas. get-referral-letter.handler.ts juga dapat mengembalikan URL bawaan saat dokumen belum ada. Mohon verifikasi proses produksi berkas dan izin baca pasien di staging. Mobile hanya menawarkan tautan HTTPS yang tersedia pada hasil pasien untuk status yang diizinkan. Keberadaan PDF belum terbukti.

## BE-15 · P0 · 16 Desember 2026 — pasien tanpa nomor rekam medis atau BPJS

Pada Core 4.2.0 lokal, POST /patient mensyaratkan medicalRecordNumber, healthCoverageType bernilai BPJS dan healthInsuranceId. docs/reference/identity/patients.md menyebut input pasien. CreatePatientHandler memakai MedicalRecordNumber dan tidak meneruskan healthInsuranceId ke Patient.create. Belum ada bukti nomor peserta tersimpan. Mobile meminta nomor asli, tidak membuat nomor acak atau menyalin NIK. Verifikasi alur pasien baru tanpa nomor tersebut serta sumber nomor yang sah. Bukti berupa pemeriksaan kode, belum uji staging.
