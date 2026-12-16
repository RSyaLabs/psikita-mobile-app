# Fase 0 — AUD-07

Audit statis konfigurasi, pipeline, plugin dan skrip. Tidak ada build, pemanggilan layanan staging atau perubahan konfigurasi. Jalur relatif terhadap repo.

## Temuan

| Lokasi | Bukti dan dampak |
|---|---|
| .github/workflows/mobile-quality.yml 4–8, 18–49 | Nama pekerjaan menyebut Knip, tetapi langkah berhenti di npm run audit. Perubahan kontrak pada root saja tidak termasuk filter PR. Audit yang lulus tidak menjamin dependensi bersih. |
| .github/workflows/android-staging.yml 29–44, 92 | Tahap kualitas mendahului build manual. Runner memasang eas-cli tanpa versi tetap. Dua eksekusi pada commit sama dapat memperoleh CLI berbeda. |
| mobile/scripts/contract-audit.ts 30–78 | Regex hanya mengambil argumen pertama literal apiRequest. Angka 400 menghitung path dokumen. Metode, bentuk data, parameter dan jalur variabel belum diperiksa. |
| mobile/scripts/test-services.ts 121–169, 219–233, 254–264 dan mobile/package.json 12 | Skrip membuat data, mengubah status praktisi dan menjalankan dua kasus pembayaran yang langsung kembali sukses. Tidak dijalankan. Pensiunkan dari QA di TST-15. |
| mobile/.maestro/flows/*.yaml | Dua skenario native memulai aplikasi terpasang dan membersihkan state. Skenario Expo memakai alamat jaringan tetap dan berhenti di ketukan masuk. Ketiganya memakai identitas contoh serta label lama. TST-14 perlu memverifikasi beranda tujuan dan menghilangkan asumsi perangkat. |
| mobile/jest.config.js 1–18 dan mobile/jest.setup.ts 4–7, 26–71 | Fetch asli diblokir. Storage tiruan selalu membaca kosong dan verifikasi dengan input terisi selalu disetujui. Pemulihan sesi dan penolakan verifikasi memerlukan fixture khusus. Belum ada ambang cakupan. |
| mobile/knip.json 3–25 | Komponen UI dan tipe API diabaikan. Pola scripts hanya ts dan js. Hasil Knip harus ditinjau bersama dependensi platform. |
| mobile/gluestack-ui.config.json 3 | Jalur komponen absolut dari Windows mengacu ke mesin lain. Pembuatan komponen tidak portabel. |
| mobile/global.css 34–64 | Selektor latar dialog juga menyasar elemen posisi absolut dan anak pertama portal. Uji web untuk memastikan area nonmodal tidak ikut gelap. |
| mobile/plugins/withSslPinning.js 41 dan mobile/network_security_config.xml 15 | Konfigurasi Android di dua lokasi memuat tenggat 1 Januari 2027. Konfirmasi jadwal pemeliharaan sebelum rilis. Tidak ada verifikasi koneksi native pada tahap ini. |
| mobile/plugins/withKotlin21Compat.js 38–74 | Penanda mencegah injeksi blok Java 17 berulang. Penggantian bergantung pada bentuk blok Gradle. Pastikan hasil setelah peningkatan Expo. |
| mobile/scripts/source-inventory.cjs, audit-navigation.cjs, verify-inventory.py | Alat lokal mengukur simbol, jalur langsung dan validitas sidik. Pemetaan AST terbatas pada JS dan TS, dependensi dinamis serta urutan Metro perlu diperiksa terpisah. |

Manifest mobile/package.json cocok dengan kedua kelompok dependensi tingkat akar mobile/package-lock.json, 30 runtime dan 14 pengembangan. Ini pemeriksaan struktur, belum mencakup kebutuhan setiap dependensi transitif. Profil preview dan staging menuju staging, profil produksi memakai domain produksi. Variabel API contoh, kebijakan npm, pengabaian Git serta aturan LF tetap dipertahankan sampai evaluasi fase pembersihan.

## Klasifikasi per berkas

| Berkas | Baris | SHA-256 awal | Keputusan | Fungsi |
|---|---:|---|---|---|
| .gitattributes | 22 | a702c9e06022 | Pertahankan | project configuration .gitattributes |
| .github/workflows/android-staging.yml | 109 | cc8189ee61b7 | Perbaiki | workflow android-staging |
| .github/workflows/mobile-quality.yml | 49 | fff2c8855919 | Perbaiki | workflow mobile-quality |
| .gitignore | 55 | c1cff449eb90 | Pertahankan | project configuration .gitignore |
| mobile/.env.example | 2 | a57cf2792ae2 | Pertahankan | project configuration .env |
| mobile/.gitignore | 6 | 89cb1589918d | Pertahankan | project configuration .gitignore |
| mobile/.maestro/flows/patient-onboarding-triage.yaml | 42 | 614f98dff719 | Perbaiki | Maestro patient-onboarding-triage |
| mobile/.maestro/flows/practitioner-consultation.yaml | 33 | 474459f03e36 | Perbaiki | Maestro practitioner-consultation |
| mobile/.maestro/flows/seraphany-live-e2e.yaml | 27 | fca7e6a55ad8 | Perbaiki | Maestro seraphany-live-e2e |
| mobile/.npmrc | 3 | e881624557ea | Pertahankan | project configuration .npmrc |
| mobile/.prettierignore | 2 | fe0311e8a8dc | Pertahankan | project configuration .prettierignore |
| mobile/app.json | 109 | 063a46ef8478 | Pertahankan | project configuration app |
| mobile/babel.config.js | 9 | bfab7dc5cc4c | Pertahankan | project configuration babel.config |
| mobile/eas.json | 33 | 92ae1fa10047 | Pertahankan | project configuration eas |
| mobile/global.css | 77 | 0457a36dff8c | Perbaiki | project configuration global |
| mobile/gluestack-ui.config.json | 5 | 375c9062750f | Perbaiki | project configuration gluestack-ui.config |
| mobile/jest.config.js | 18 | 4bf4284d4060 | Perbaiki | project configuration jest.config |
| mobile/jest.setup.ts | 71 | 2298f8029db9 | Perbaiki | project configuration jest.setup |
| mobile/knip.json | 28 | 0c8162061cc5 | Perbaiki | project configuration knip |
| mobile/metro.config.js | 8 | 69aacbefc536 | Pertahankan | project configuration metro.config |
| mobile/nativewind-env.d.ts | 1 | ba93dc3eac6e | Pertahankan | project configuration nativewind-env.d |
| mobile/network_security_config.xml | 42 | 52ccaebf98b5 | Perbaiki | project configuration network_security_config |
| mobile/package.json | 90 | 493d6b44e68f | Perbaiki | project configuration package |
| mobile/plugins/withKotlin21Compat.js | 77 | 70a9ee3d41cc | Pertahankan | Expo plugin withKotlin21Compat |
| mobile/plugins/withSslPinning.js | 155 | a645f06e0c6e | Perbaiki | Expo plugin withSslPinning |
| mobile/scripts/audit-navigation.cjs | 47 | e78173c865b6 | Pertahankan | script audit-navigation |
| mobile/scripts/contract-audit.ts | 147 | d51c483899ec | Perbaiki | script contract-audit |
| mobile/scripts/source-inventory.cjs | 111 | b2be32104335 | Pertahankan | script source-inventory |
| mobile/scripts/test-services.ts | 277 | 30eb4475c938 | Pensiunkan dari QA | script test-services |
| mobile/scripts/verify-inventory.py | 71 | 67849ee44fce | Pertahankan | script verify-inventory |
| mobile/tailwind.config.js | 105 | 6c4ce828a24d | Pertahankan | project configuration tailwind.config |
| mobile/tsconfig.json | 16 | 8caeff8c8309 | Pertahankan | project configuration tsconfig |
