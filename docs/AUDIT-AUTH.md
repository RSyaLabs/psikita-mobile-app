# Fase 0 • Pendaftaran dan pemulihan akun

Audit manual pada 14 Desember 2026, cabang `tarisrizki`. Seluruh 1.378 baris tiga layar di bawah dibaca. Temuan berasal dari kode lokal. Skenario Expo belum dijalankan dalam audit ini. Nomor baris merujuk ke salinan kerja pada waktu peninjauan. Sidik berkas memakai 12 digit pertama SHA-256.

## AUD-03 dan AUD-10

| Berkas relatif terhadap mobile/app/(auth) | Baris | Sidik | Keputusan dan navigasi |
|---|---:|---|---|
| forgot-password.tsx | 1–380 | 1cf1152b784a | Perbaiki. Dari login, mode reset mengirim tautan lalu menampilkan konfirmasi, pilihan kirim ulang, ubah email atau kembali masuk. Mode OTP meneruskan email dan mode otp ke /reset-password. Tombol kembali memakai riwayat atau /login. |
| register.tsx | 1–442 | 922aa4762345 | Perbaiki. Dari formulir pasien ke konfirmasi aktivasi lalu /login. Tautan mitra membuka /practitioner/register. Kembali memakai riwayat atau /login. |
| reset-password.tsx | 1–556 | 15b5399efe7e | Perbaiki dan pecah. OTP masuk menuju beranda berdasarkan peran. Ganti email menuju /forgot-password. Tautan pemulihan membuka kata sandi baru lalu konfirmasi dan /login. Mode reset tanpa token memasuki cabang OTP terpisah yang perlu dikonfirmasi. |

Ketiga layar membuka syarat layanan dan kebijakan privasi dalam bahasa Indonesia dan Inggris melalui Linking. Pertahankan tujuan tautan. Tinjau penggabungan tampilan legal dan penanganan kegagalannya setelah audit.

## AUD-09 • Pemetaan kontrak

Metode dan jalur diperiksa di `staging-openapi.json` dan `mobile/src/api/auth.service.ts`. Jalur di bawah belum membuktikan respons staging atau keberhasilan pengiriman email.

| Aksi | Metode dan jalur | Bukti pemanggilan di layar dan layanan |
|---|---|---|
| Daftar | POST /auth/password/register | register 103–108, layanan 138. Formulir mengirim username, email, password. Nama lengkap disimpan lokal setelah registrasi. |
| Tautan pemulihan | POST /auth/password/forgot | forgot-password 76–82, layanan 272–280. Layanan mengembalikan void. |
| OTP baru atau ulang | POST /auth/otp/request | forgot-password 85–94, reset-password 92–114, layanan 151. |
| Verifikasi OTP | POST /auth/otp/verify | reset-password 116–175, layanan 173. |
| Gunakan tautan pemulihan | POST /auth/password/reset | reset-password 196–197, layanan 285–293. |
| Ubah kata sandi untuk akun yang sudah masuk | PUT /user/password | reset-password 198–200, layanan 341–351. Perlu verifikasi apakah alur pemulihan lewat OTP masih didukung produk. |

## AUD-11 • Bukti dan dampak

| ID | Lokasi | Bukti dan dampak | Pemeriksaan lanjutan |
|---|---|---|---|
| A01 | forgot-password 95–106, 160–226, 245–251 | Kegagalan kirim ulang mengisi errorMsg. Pesan hanya dirender pada formulir awal. Selama resetEmailSent terisi, pengguna tetap melihat konfirmasi lama. | Setelah pengiriman pertama berhasil, gagalkan pengiriman kedua. Periksa apakah pesan dan tindakan ulang terlihat. |
| A02 | forgot-password 53–62, 64–94, 273–282, 297–301 | Tombol mengikuti isPending tetapi submit keyboard masuk ke handler tanpa pemeriksaan yang sama. Perpindahan ke OTP tetap tersedia saat tautan reset diminta. Respons lama dapat menimpa layar baru. | Tunda respons, tekan Enter dua kali, lalu pindah mode. Periksa jumlah permintaan dan layar yang tetap aktif. |
| A03 | forgot-password 176–181, reset-password 294–300 | Teks masa berlaku tautan 30 menit dan OTP 10 menit ditulis tetap di layar. Nilai tersebut tidak diperoleh dari respons di kedua pemanggil. | Cocokkan dengan kebijakan staging sebelum menampilkan batas waktu. |
| A04 | register 44, 77–81, 336–366 | Persetujuan dimulai dengan true. Pendaftaran dapat diteruskan tanpa interaksi dengan kotak persetujuan. Pressable juga tidak menyatakan peran dan status centang bagi pembaca layar. | Periksa kondisi awal serta dampak membuka tautan legal terhadap pilihan pengguna. |
| A05 | register 83–145, 319, 369–372 | Nama pengguna dibuat otomatis. Percobaan ulang pada konflik bergantung pada kata username dalam pesan server. Jika tetap gagal, pesan menyarankan mengganti username meski tidak tersedia bidang untuk mengubahnya. Handler keyboard juga tidak mengunci pengiriman selama registrasi. | Uji dua konflik berurutan, pesan terlokalisasi, serta input keyboard saat permintaan masih berjalan. |
| A06 | reset-password 46–77, 196–203, 382–385 | Keberadaan parameter token langsung memunculkan klaim tautan terverifikasi. Layanan reset baru dipanggil setelah formulir disimpan. Pengguna dapat mengisi dua bidang sebelum mengetahui bahwa tautannya sudah kedaluwarsa. | Uji tautan kedaluwarsa dan berikan jalan kembali meminta tautan baru. |
| A07 | reset-password 80–114, 318–356 | Kirim ulang hanya dikunci oleh canResend. Keadaan itu berubah setelah permintaan berhasil. Kode lama tetap terisi dan tombol verifikasi dapat digunakan selama pengiriman ulang. | Dengan respons lambat, periksa pengiriman ganda dan apakah kode lama tetap dikirim. |
| A08 | reset-password 143–175, src/hooks/queries/auth.ts 38–50, src/providers/AuthProvider.tsx 148–179 | Ketika peran tidak dapat dipetakan, layar memberi nilai pasien. Provider memvalidasi ulang dan dapat menolak sesi. Kesalahan lokal tersebut masuk pesan gangguan jaringan umum. | Uji akun yang tidak didukung dan pastikan pesan sesuai penyebab. |
| A09 | reset-password 47–51, 156–160, 194–201, 221–229, forgot-password 76–94 | Cabang reset tanpa token menggunakan verifikasi OTP lalu pembaruan kata sandi akun aktif. Pemanggil internal yang ditemukan menuju /reset-password hanya mengirim mode otp. Cabang reset tanpa token belum terbukti diperlukan. | Verifikasi bentuk tautan dari email dan perilaku kembali sebelum memutuskan mempertahankan cabang ini. |
| A10 | forgot-password 109–112, register 149–152, reset-password 216–219 | Ketiga fungsi openUrl membuang kegagalan pembukaan tautan. Pengguna yang gagal membuka dokumen tidak mendapat penjelasan. | Uji kegagalan Linking dan penawaran tindakan ulang. |

Tidak ada keputusan penghapusan dari audit ini. Bukti di atas mencakup pembacaan berkas dan pencocokan terbatas terhadap dependensi. Audit penuh layanan, provider, dan pengujian tetap tercatat terpisah.
