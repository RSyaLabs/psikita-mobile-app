# Rujukan psikolog · 17 Desember 2026

Lihat [REF-01 dan REF-02](../../problem.md) untuk request ID dan status tindak lanjut. Pemeriksaan terbatas pada fitur rujukan. Tidak ada perubahan Core, transaksi baru atau E2E.

## Penolakan pencarian fasilitas

Grafana mencatat layanan core 4.2.1 pada 16 Desember 2026 pukul 12.44.06.101 UTC untuk event authorization.denied, peran PSYCHOLOGIST dan status 403. Pada 12.44.06.119 UTC permintaan selesai dengan 403 di trace yang sama. Versi layanan tersedia, SHA image dan nilai patientId historis tidak tersedia dalam bukti ini.

Pembanding menggunakan tag v4.2.1, commit 750f67fd635cc62025ee8a9d418a9352e5eabcda. Semua lokasi Core di bawah relatif terhadap src/modules pada tag tersebut.

| Lokasi | Bukti |
|---|---|
| referral/infrastructure/http/controllers/facility.controller.ts L39–80 | Endpoint meminta read Referral tanpa pemuat data sesi. Parameter terdokumentasi meliputi patientId, city, latitude, longitude dan limit. |
| referral/infrastructure/http/referral-permission.matrix.ts L12–16 | Hak baca satu rujukan untuk psikolog bergantung pada identitas praktisi penanggung jawab. |
| iam/infrastructure/guards/policies.guard.ts L117–204 | Pemeriksaan menolak izin bersyarat bila hubungan tersebut tidak dapat diverifikasi. |
| referral/infrastructure/http/controllers/referral.controller.ts L79–103 dan L136–147 | Operasi rujukan per konsultasi menggunakan pemuat data konsultasi. |
| referral/referral.module.ts L60–61 dan referral/infrastructure/adapters/default-facility-locator.adapter.ts | Pencarian bawaan mengurutkan fasilitas dari titik acuan Jakarta Pusat ketika koordinat kosong. Parameter kota tidak dipakai untuk menyaring hasil pada adapter rilis. |

Jalankan `node docs/qa/reproduce-referral-403.cjs` dari psikita-mobile-app dengan checkout Core beserta dependensinya di direktori sejajar. Skrip membaca sumber dari tag, menjalankan PoliciesGuard dan AbilityFactory dengan matriks izin rilis, serta memodelkan metadata rute, praktisi yang memenuhi syarat dan tanpa izin tambahan. Dua variasi permintaan sintetis dengan dan tanpa includeReasons sama-sama ditolak 403 sebelum pencarian. Tidak ada permintaan ke Core. Ini reproduksi kebijakan standar, bukan rekaman ulang sesi historis.

## Kontrak alasan rujukan

- referral/application/dto/create-referral.request.dto.ts L4–20 mewajibkan ID dan nama alasan. referral/infrastructure/persistence/repositories/referral.dao.ts L18–28 mereferensikan alasan yang sudah ada.
- referral/application/dto/facility-response.dto.ts dan staging-openapi.json tidak mendeklarasikan referralReasons. Rilis tidak membaca includeReasons. Dukungan yang ditemukan pada checkout lokal berbeda dari tag, sehingga belum membuktikan dukungan staging.
- FE mempertahankan includeReasons untuk kompatibilitas dengan implementasi lokal. Tanpa alasan dari server, pengajuan diblokir. Tidak ada data contoh atau penggantian ID.

## Pemeriksaan mobile

Alur patientId berawal dari consultation.patientId di mobile/src/api/consultation/context.ts. useClinicalSession.tsx mencocokkan sesi dan praktisi sebelum meneruskan context.patientId ke documents.ts. Pencarian mengirim patientId, city bila diisi, limit 20 dan includeReasons. Tidak ada penggantian identitas atau pengulangan dengan hak akses berbeda ketika 403.

Lima tes regresi baru gagal sebelum perbaikan untuk data tujuan berubah, sesi berbeda, ID rujukan berbeda, status kosong dan ID teknis pada tampilan pasien. Setelah patch, 18 tes rujukan lulus di empat suite. Sebanyak 13 tes di luar fitur dilewati. Pengajuan dan penerbitan surat pada staging belum terverifikasi.
