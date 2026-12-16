# Pemeriksaan FE Seraphany

Dari direktori `mobile`, jalankan satu kali di terminal interaktif.

```sh
npm run test:launch
```

Siapkan dependensi mobile, Python 3.10+, ADB, port 8081 kosong dan dua emulator hidup dengan aplikasi debug `id.seraphany.app` yang kompatibel dengan Expo SDK proyek dan Metro. APK rilis dan Expo Go tidak memenuhi prasyarat. Skrip tidak membangun, memasang atau menghapus aplikasi. Pasien memakai `emulator-5560` dan praktisi `emulator-5562`. Atur `QA_PATIENT_DEVICE` dan `QA_PRACTITIONER_DEVICE` untuk port lain.

TypeScript, audit kontrak dan rute lokal, Knip, serta Jest berjalan berurutan meskipun satu gagal. Target baris keseluruhan 70%. Ambang 85% memakai agregat direktori fitur kritis yang tercantum di skrip. Angka itu belum mengukur seluruh logika kritis di luar direktori tersebut.

Metro memakai staging. Pastikan kedua aplikasi memuat ulang bundel dari Metro ini sebelum login. Gunakan hanya akun dan data sintetis QA di staging. QA menjalankan interaksi di kedua emulator, termasuk login, triase, penerimaan kasus, pembayaran Duitku Sandbox dan pengisian klinis. Skrip memeriksa teks melalui ADB saat Enter ditekan. Gunakan b jika terhambat atau f jika gagal. Tahap yang bergantung pada prasyarat gagal dapat dilewati. Skenario kedua tetap dicoba. Didit dikecualikan.

- Sari dan Laras memeriksa rujukan. Raka dan Fajar memeriksa resep. Gunakan akun praktisi terverifikasi. Matching tetap ditentukan server.
- Gunakan penanda unik yang diminta untuk percakapan dan saran. Periksa sendiri kesesuaian sesi, dokumen, nominal, nomor VA, dan waktu jadwal. Jangan bayar jika merchant atau lingkungan tidak cocok.
- Grafana dipantau selama interaksi Android. Kesalahan HTTP dapat berasal dari pengguna staging lain. Korelasikan waktu UTC dengan tindakan QA sebelum melaporkan ke BE.

Lihat `coverage/launch/<waktu>/report.json` dan log lokal. PASS menandakan pemeriksaan otomatis lulus, OBSERVED menandakan teks terlihat di layar, REVIEW memerlukan korelasi, BLOCKED berarti belum terverifikasi, dan FAIL berarti gagal. Kode keluar nol tidak menjamin kesiapan rilis. Hasil UI tidak membuktikan relasi ID transaksi, penyebab kegagalan, atau validitas klinis dokumen.

Knip mengecualikan biner sistem `python3` karena interpreter skrip QA dipasang oleh sistem operasi dan tidak didistribusikan sebagai dependensi npm.
