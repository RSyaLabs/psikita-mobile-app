# Audit insiden dan kontrak staging 4.2.1

17 Desember 2026 WIB · FE tarisrizki · Investigasi saja. Tidak ada perubahan aplikasi, Core, DevOps, transaksi atau E2E.

## Acuan

- [OpenAPI staging](https://api.staging.seraphany.id/core/api-docs/json) mengembalikan versi 4.2.1. JSON sama dengan staging-openapi.json di mobile. Acuan kontrak memakai respons tersebut.
- Kode Core diambil dari commit 750f67fd635cc62025ee8a9d418a9352e5eabcda yang dirujuk tag v4.2.1 melalui git archive dan git show. Tidak memakai file sumber checkout BE yang sudah berubah. Lokasi kode Core di bawah relatif terhadap src/modules kecuali bila disebutkan lain. SHA image deployment dan konfigurasi runtime belum diketahui.
- [Grafana staging](https://muammarzaki.grafana.net/public-dashboards/e2ae72109983418280e4624c73751181) panel 1 dan 2 dibaca pada jendela dua menit sekitar insiden yang dilaporkan 14 dan 16 Desember. Sampel tidak mewakili seluruh trafik. Request ID memungkinkan penelusuran internal. Korelasi waktu saja tidak membuktikan dua request untuk sesi atau pasien yang sama.
- Laporan khusus [resep](RESEP-422-17-DES.md) dan [rujukan](RUJUKAN-403-17-DES.md) tetap berlaku. Tidak ada pengujian ulang lintas fitur tersebut.

## Reproduksi tanpa staging

Jalankan dari psikita-mobile-app. Pilih satu pemeriksaan per perintah. Skrip menggunakan modul terpasang dari checkout Core sebelah, membaca sumber dari commit rilis, dan tidak menghubungi DB atau API.

```sh
node docs/qa/reproduce-follow-up-421.cjs ../serapany-api-release followUpList
node docs/qa/reproduce-follow-up-421.cjs ../serapany-api-release billing
node docs/qa/reproduce-follow-up-421.cjs ../serapany-api-release registration
```

### FU-01 · Rekomendasi dapat hilang saat membaca daftar

1. FE mobile/src/features/session-results/useResultSubmission.tsx mengirim followUp bersama saran. mobile/src/api/followup.service.ts meminta GET /follow-ups/me tanpa status sesuai kontrak. Layar mencocokkan originConsultationId dan memuat ulang setelah 5, 15, dan 30 detik.
2. co-follow-up/infrastructure/http/controllers/consultation-follow-up.controller.ts L121–154 dan application/services/consultation-follow-up-query.service.ts L24–31 meneruskan status opsional. infrastructure/persistence/repositories/consultation-follow-up.dao.ts L54–68 membentuk objek dengan properti status meskipun nilainya undefined.
3. Reproduksi menjalankan metode listByPatient dan list dari tag. MikroORM 7.2.13 menggunakan pengaturan standar ignoreUndefinedInQuery=false. Driver dihentikan sebelum eksekusi, lalu filter yang sudah dinormalisasi dikompilasi menjadi SQL dengan skema minimal. Tanpa status, predikatnya patient_id = ? AND status IS NULL. Kolom status pada migrasi consultation_follow_ups bersifat NOT NULL. Dengan ISSUED, predikatnya status = ?. Dengan properti status dihilangkan, hanya patient_id = ? yang tersisa.
4. Koreksi untuk BE adalah menghilangkan properti status ketika tidak diberikan. Uji daftar tanpa filter dengan beberapa status dan verifikasi isolasi per pasien. Jangan membatasi FE ke ISSUED saja karena booking, jadwal terkonfirmasi, dan riwayat akan hilang.
5. Publikasi 200 dan pembacaan 200 tidak membuktikan rekomendasi tersimpan atau hilang. Periksa dahulu keputusan required dan baris menurut originConsultationId. Jika belum ada, periksa ConsultationResultSubmittedEvent, outbox dan IssueFollowUpOnResultSubmittedHandler. Rilis memiliki jalur EventBus di src/infrastructures/outbox/outbox.publisher.ts L115–122. Belum ada bukti pasti bahwa outbox gagal. Konfigurasi ORM pada deployment perlu dikonfirmasi.

### FU-02 dan FU-03 · Booking serta pemulihan pembayaran

- co-follow-up/application/dto/book-follow-up.dto.ts hanya menerima slotStart. application/commands/book-follow-up.handler.ts L186–198 menyusun FOLLOW_UP, SELF_PAY, durasi dan kunci idempotensi tanpa gatewayChannel.
- co-billing/application/services/billing-order.service.ts L264 dan L457–483 mengharuskan gatewayChannel ketika menghitung biaya pembayaran sendiri. Reproduksi memakai objek tagihan dari handler rilis dan metode resolveFinancialQuote dengan prasyarat kebijakan keuangan dimodelkan tersedia. Hasil lokal HTTP 400 GATEWAY_FEE_NOT_CONFIGURED. Ini hasil tingkat metode, bukan respons booking staging.
- co-billing/infrastructure/http/billing-order.controller.ts L59 memanggil findCurrentInitial. Metode di billing-order.service.ts L77–93 memfilter INITIAL. Dalam simulasi dengan satu tagihan FOLLOW_UP, hasilnya null. FE meminta billing-orders/current di mobile/src/hooks/queries/payment.ts. Booking sudah mengembalikan billingOrderId, tetapi kontrak staging tidak menyediakan GET tagihan menurut ID untuk menggantikan jalur ini.
- Tentukan di Core kapan kanal dipilih dan biaya dikunci. Sediakan pembacaan tagihan FOLLOW_UP yang masih berlaku untuk sesi anak. Jangan membuat INITIAL pengganti. Dokumentasikan holdExpiresAt dalam daftar jika diperlukan untuk melanjutkan pembayaran. Book response mendokumentasikannya, FollowUpResponseDto tidak, walau implementasi menyalin properti tambahan.

### REG-01 · Pembuatan profil setelah login

mobile/src/features/onboarding/usePatientOnboarding.tsx L113–119 dan profile/patient/contact.ts memungkinkan rekam medis kosong dan tidak mengirim BPJS. OpenAPI POST /patient dan patient/application/dto/create-patient.dto.ts L48–58 mewajibkan medicalRecordNumber, healthCoverageType dan healthInsuranceId. Nest ValidationPipe dengan DTO rilis menolak ketiga kolom yang hilang. Ini konflik kontrak dengan target pasien umum, bukan bukti kegagalan OTP atau registrasi akun. Tentukan aturan pasien non-BPJS bersama BE. Jangan kirim nomor fiktif.

### FE-01 dan BPJS-01 · Temuan mobile

- Alasan menolak sesi lanjutan dibatasi 10–500 karakter di consultation/application/dto/submit-consultation-result.dto.ts. mobile/src/features/session-results/followUpDecision.ts dan FollowUpFields.tsx hanya memeriksa minimum. Risiko penolakan 422 untuk lebih dari 500 karakter. Tidak menjelaskan keputusan required=true.
- mobile/src/features/payment/bpjs/useBpjsPayment.tsx hanya mengambil nomor dari patientProfile.bpjsNumber. Kontrak GET /patient/me (PatientGetMyProfileResponse) tidak menyediakannya. Tanpa nomor, tindakan tidak tersedia. Tentukan sumber resmi nomor atau isian pengguna yang didukung.
- Ada dua kelas bernama CheckBpjsEligibilityDto di co-billing dan bpjs-claim. Swagger mewajibkan patientId dan memberNumber. Controller billing memakai DTO co-billing dan membaca memberNumber, sementara service mengambil pasien dari tagihan. Jangan menyimpulkan FE salah hanya karena tidak mengirim patientId.
- co-billing/application/services/bpjs-claim.service.ts L24–73 mensyaratkan BPJS dan ELIGIBILITY_PENDING lalu mengembalikan tagihan. FE mobile/src/api/payment/bpjs.ts membuang isi respons dan memakai UNKNOWN. Hook mengizinkan navigasi setelah mutasi sukses. Perlu verifikasi status hak akses dan identitas order sebelum lanjut. Belum ada pengujian akun BPJS aktif. Tes lokal hanya memastikan BPJS tidak membuat transaksi mandiri.

## Bukti Grafana

Semua waktu WIB. Tanggal 16 Desember 2026 kecuali disebutkan. Nilai di bawah adalah request ID, bukan ID pasien.

| Waktu | Temuan | Request ID |
|---|---|---|
| 14 Des 06.17.28 | leave 500 DeadlockException | 98041d04-e7a1-4225-8647-2ac81fa3f4da |
| 11.31.21 | 503 ServiceUnavailableException terkait pasien, label rute /unmatched | cfd7d4b5-b775-4c58-a8c4-f276ba70fae4 |
| 11.33.30 | join 500 DeadlockException | 2db4e206-3dc8-4fbb-9549-85e91f2c7e1f |
| 11.33.43 | join 200 | 9d2cf5a4-0adc-474e-8531-be45304ed6e5 |
| 15.23.32 | Didit session 503 | 96390700-49e8-4b3f-91ba-ac7320cca539 |
| 15.24.00 | Didit session 429 | 73eee50f-93c8-4818-b2e6-ac786be568d8 |
| 17.48.33 | heartbeat 400 | 3545737a-eecf-4ac6-99e9-980356730833 |
| 17.51.28 | finalize 500 DeadlockException | 56b1b44d-5f0d-4ca7-ab4a-ecae91d238b3 |
| 18.00.04 | join 400, psikiater | 26417004-2e86-49c9-803b-a015cef474c1 |
| 18.09.42 | heartbeat 400 | 8213a3b1-a63b-4c51-92d6-c6f28610c92a |
| 18.14.26 | finalize 500 DeadlockException | cc385f56-e9be-4d0a-994c-ec06cf0bb842 |
| 19.45.27 | finalize 500 DeadlockException | 28237b60-a839-4505-8305-8f567f03caba |
| 19.45.28 | result/submit 200, exception CDSS dalam trace yang sama | ffb8e5d8-3212-4c4f-9904-4253aa9caec4 |
| 19.45.31 | follow-ups/me 200 | eedfe893-da9b-4410-9761-84306e039a66 |
| 19.54.30 | join 200 | 1eb576d2-d5c2-442c-aa36-2fd8c57af7b3 |
| 19.54.43 | leave 200 | 5226d4e1-23cf-4a73-90ce-7b24512deddc |
| 19.57.07 | finalize 500 DeadlockException | e5dce28d-185c-4bfd-a28f-8e566a3b66d1 |
| 19.57.09 | result/submit 200, exception CDSS dalam trace yang sama | 0d41473c-92e8-4601-ae29-ac2a4282f4e1 |
| 19.57.10 | follow-ups/me 200 | 13d4695c-04da-4c53-8f4b-978b19853d5b |

## Analisis insiden lain

- Finalisasi, join dan leave mengalami deadlock server. Beberapa respons sukses menyusul. Belum diketahui transaksi yang saling menunggu. Tim BE perlu menghubungkan request ID ke log PostgreSQL, urutan penguncian dan idempotensi. Jangan menganggap retry FE menyelesaikan deadlock.
- Heartbeat Core menolak FINISHED atau CANCELLED. Join praktisi WAITING memeriksa waktu yang telah dibayar atau diberikan. Periksa status tepat saat 400 dan waktu konfirmasi pembayaran. Alasan per request disamarkan. Tidak semua 400 merupakan bug.
- Detail pasien 503 bertepatan dengan klaim pada catatan QA. Pemeriksaan kelayakan praktisi juga dapat memunculkan 503. Belum ada bukti sumber spesifik. Gunakan trace c3248a03 dari request di tabel untuk penelusuran internal.
- SATUSEHAT pada 11.31.02 mencatat SATU_SEHAT_SYNC_TRIAGE_OBSERVATION gagal dengan status internal 500. Ini tidak membuktikan pihak eksternal mengembalikan 500. Periksa hasil integrasi yang sudah disamarkan dan antrean retry. CDSS mencatat ForbiddenException serta UnprocessableEntityException di CdssOutboxConsumer. Dua trace submit mencatat kegagalan CDSS walau hasil diterima. Tidak terbukti menjadi penyebab hilangnya rekomendasi.
- Care Plan hanya boleh dibuat psikolog menurut care-plan/infrastructure/http/controllers/care-plan.controller.ts L69–74. FE kini menahan editor psikiater. GET 404 ketika belum dibuat dapat berarti kosong. Tidak ada bukti baru untuk menganggap semua 404 sebagai bug.
- Didit terbatas pada pembacaan log historis sesuai keputusan menunda. Penyebab spesifik 503 dan batas pemicu 429 belum terkonfirmasi.

## Tes FE per fitur

| Kelompok | Lulus |
|---|---:|
| Tindak lanjut, jadwal, dan tenggat pembayaran | 45 |
| Join, heartbeat, leave | 18 |
| Rekonsiliasi catatan | 16 |
| Onboarding dan validasi pasien | 6 |
| Peringatan klinis dan keputusan tindak lanjut | 19 |
| BPJS dan navigasi pembayaran FOLLOW_UP | 2 |
| Hak akses Care Plan dan draf | 4 |
| **Total** | **110** |

Seluruh tes terpilih lulus. Sebanyak 30 kasus di luar cakupan dilewati oleh filter. Tes lokal memvalidasi perilaku FE dengan data uji, termasuk penerimaan formulir pasien umum, sehingga kelulusan tidak membuktikan kompatibilitas Core. Tidak ada tes live Didit, BPJS, pembayaran atau E2E.
