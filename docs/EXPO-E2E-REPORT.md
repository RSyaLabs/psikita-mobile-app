# Expo QA

## Expo Go Android, staging 4.2.1, 16 Desember 2026 WIB

Dua emulator, pasien QA Sari dan praktisi QA Laras. Semua tindakan melalui UI Expo dan simulator resmi Duitku. Tidak ada pembuatan data lewat API langsung atau build APK. Waktu HTTP dari [Grafana staging](https://muammarzaki.grafana.net/public-dashboards/e2ae72109983418280e4624c73751181).

| WIB | Bukti |
|---|---|
| 11.27.21 | Akun QA lain menerima 404 ruang tunggu. Dashboard tetap menawarkan sesi aktif. Kasus tanpa riwayat diuji lokal. |
| 11.30.59 | Triase baru Sari diterima 201. Sari punya riwayat dan tiket lama. |
| 11.31.20–21 | Laras menerima kasus 201. Satu pembacaan profil pasien mendapat 503. Halaman matching tertahan. Pasien membuka tagihan sesi baru melalui dashboard. |
| 11.33 | VA BCA Rp150.000 mendapat SUCCESS di simulator. Pasien memeriksa pembayaran dan masuk 11.33.23, HTTP 200. |
| 11.33.30–43 | Join praktisi 500 DeadlockException. Satu kali coba lagi berhasil 200. Pesan dua arah diterima dan timer mulai 59:59. |
| 11.35.27 | Finish 200. Saran dan pilihan tetap ada setelah kembali dari keputusan klinis. |
| 11.36.50–51 | Finalisasi 201, pengiriman hasil 200. Layar pasien otomatis menampilkan “Ringkasan QA1133 sesi baru 16 Desember”. Penanda privat tidak terlihat di layar hasil. |

Perbaikan jalur langsung matching dan retry join dibuat setelah sesi ini. Bukti di atas mencakup pemulihan manual. Belum menguji ulang keduanya bersama di staging.

## Catatan 14 Desember 2026

Expo Web berhasil menampilkan login pada localhost port 8096. Akun QA pasien dan psikolog gagal masuk dengan net::ERR_FAILED. Browser melaporkan preflight ke /core/auth/password/login tidak mengizinkan origin http://localhost:8096. Validitas kredensial belum dapat disimpulkan.

Emulator seraphany_test_avd berhenti dengan kode 139 pada konfigurasi biasa, SwiftShader dan GPU off. ADB tidak mendeteksi perangkat aktif setelah proses berhenti.

E2E-01 dan E2E-02 terhambat. E2E-03 sampai E2E-25 belum terverifikasi pada perubahan ini. Belum ada bukti transaksi baru lunas atau hasil baru terlihat di akun pasien. Tidak ada build APK atau jalan pintas API.

## Uji ulang jalur langsung pada 16 Desember 2026 WIB

Triase baru diterima pukul 11.45.14 dan Laras mengambil kasus pukul 11.45.27. **Periksa status sesi** membuka checkout langsung dari matching. Duitku Sandbox mengonfirmasi BCA VA Rp150.000. Pasien masuk pukul 11.46.37. Praktisi mengalami deadlock 500 pukul 11.46.45 dan berhasil masuk lewat Coba lagi pukul 11.46.55.

Finalisasi mendapat 201 dan publikasi 200 pukul 11.49.05. Pasien tetap di layar hasil dan melihat “Ringkasan QA 1147 matching langsung” secara otomatis. Grafana kembali mencatat kegagalan pengiriman observasi SATUSEHAT pukul 11.45.16 tanpa status HTTP upstream. Core lokal kini mencatat kode transport yang aman dan mensyaratkan ID observasi sebelum menandai sinkronisasi berhasil. Status 503 pembacaan profil ditangani dengan satu retry pada mobile. Core staging masih perlu diverifikasi dengan versi yang memuat perubahan backend.

## Persiapan uji pasien baru dan tindak lanjut pada 16 Desember 2026

Layar Buat Akun Baru terbuka di Expo Android staging. Registrasi memerlukan kotak masuk QA untuk tautan verifikasi. Setelah itu, onboarding masih memerlukan Didit serta nomor rekam medis dan BPJS menurut kontrak Core 4.2.1 yang diperiksa. Pendaftaran akun QA baru dan pengiriman profil tanpa kedua nomor belum dijalankan. Core memvalidasi nomor rekam medis sebelum membuat profil dan skema pasien menyimpannya sebagai kolom wajib.

Empat suite tindak lanjut lulus dengan 25 tes. Cakupan meliputi validasi booking, navigasi, konfirmasi, dan pelepasan slot. Pembayaran tindak lanjut dan status jadwal terkonfirmasi belum diuji di Expo staging.

## Perubahan lokal onboarding pasien tanpa nomor rekam medis atau BPJS

Core menerima profil tanpa kedua nomor dan menyimpan nomor rekam medis yang belum tersedia sebagai NULL. Nomor lama dan aturan uniknya tetap berlaku. Uji PostgreSQL sementara menerapkan SQL migrasi pada tabel uji, mempertahankan satu nomor lama, lalu menambah dua pasien tanpa nomor. Migrasi turun memerlukan pengisian nomor sah untuk profil yang masih NULL sebelum constraint NOT NULL diterapkan kembali.

Mobile memberi label opsional pada nomor rekam medis dan menghapus isian BPJS dari onboarding. TypeScript Core dan mobile lulus. Sebanyak 138 tes Core terkait serta 661 tes mobile lulus. Expo Android membuka layar pendaftaran. Pembuatan akun dan pengujian onboarding belum selesai karena inbox QA untuk tautan verifikasi belum ditemukan dan migrasi Core masih lokal.

## Publikasi draf dan pemeriksaan tindak lanjut pada 16 Desember 2026 WIB

Draf QA 1216 dipulihkan, dilengkapi, dan dikirim melalui Expo Android. Grafana mencatat pengiriman hasil HTTP 200 pukul 12.19.35. Pasien melihat “Saran QA 1216 bertahan”. Rekomendasi tindak lanjut 60 menit dalam 14 hari tidak muncul di hasil atau detail sesi. Permintaan daftar tindak lanjut mengembalikan 304 dan antarmuka tidak menyediakan pilihan jadwal. Booking dan pembayaran tindak lanjut belum dilakukan.

Core lokal sekarang mengirim event publikasi ke consumer outbox yang menunggu pembuatan rekomendasi selesai dan dapat mencoba ulang saat gagal. Staging belum memuat perubahan. Untuk hasil yang sudah dikirim, periksa status event sebelum memutuskan replay atau menggunakan sesi QA baru. Mobile juga mengarahkan kembali dari hasil yang dibuka lewat pembayaran ke riwayat sesi agar checkout lama tidak muncul kembali. Sebanyak 26 tes Core dan 62 tes mobile terkait lulus.

## Verifikasi UX tindak lanjut di Expo Android

Pada staging, hasil QA 1216 menampilkan **Rekomendasi belum tersedia** dan menyediakan **Periksa status**. Data uji FE sementara digunakan untuk membuka status **Menunggu pembayaran** dan **Jadwal lanjutan terkonfirmasi** pada emulator Android. Tombol dari slot yang masih ditahan membuka checkout, sedangkan **Lihat Jadwalku** membuka jadwal mendatang. Data uji sementara sudah dilepas dari aplikasi. Pengujian ini memverifikasi tampilan dan navigasi. Transaksi dan konfirmasi pembayaran aktual tetap memerlukan rekomendasi serta tagihan staging yang valid.

## Regresi kegagalan checkout tindak lanjut di Expo Android

- Buka checkout dengan tenggat uji yang masih berlaku selama 12 detik. Hitung mundur tampil, kemudian layar berubah menjadi **Waktu pembayaran habis** dan tombol bayar hilang. **Lihat jadwal** membuka jadwal mendatang.
- Dengan status FAILED dari data uji FE sementara, checkout menampilkan **Pembayaran tidak berhasil**. **Lihat jadwal** membawa pasien ke jadwal mendatang. Data uji dilepas. Pengujian ini tidak mengirim transaksi ke Duitku.
- Tombol Kembali di header checkout dan Back Android membawa pasien ke jadwal mendatang tanpa mengirim permintaan pembayaran atau membatalkan slot.

## Kembali ke checkout dan pemilihan ulang slot di Expo Android

Dengan respons FE sementara berstatus BOOKED, buka tagihan dari Jadwal mendatang, tekan Back Android, lalu buka kembali slot yang sama. Checkout masih dapat dibuka. Setelah tenggat uji lewat, kartu menawarkan **Periksa status slot** dan tidak membuka checkout lama. Ubah respons uji menjadi ISSUED untuk mensimulasikan Core melepas slot. Setelah pembacaan ulang, pemilih jadwal tampil. Jam 23.00 WIB dapat dipilih dan tombol **Pesan dan Lanjut Bayar** aktif. Tidak ada booking atau pembayaran yang dikirim untuk data uji. Fixture telah dilepas.

## Booking ulang dan proteksi tagihan lama di Expo Android

Dengan data uji FE sementara, pilih jam 23.00 WIB dan tekan **Pesan & Lanjut Bayar**. Respons booking dengan ID tagihan baru membuka checkout dan menampilkan Rp150.000. Buka kembali checkout dengan ID tagihan lama dan respons Core tiruan yang tetap menunjukkan ID baru. Layar menampilkan **Tagihan sudah berubah**, tanpa metode atau tombol bayar. FE juga membaca ulang tagihan sebelum meneruskan pembayaran. Semua data uji dilepas setelah pengujian. Tidak ada booking atau pembayaran aktual yang dikirim.
