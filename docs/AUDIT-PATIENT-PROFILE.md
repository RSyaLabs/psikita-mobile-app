# AUD-03 · Profil dan pengaturan akun pasien

14 Desember 2026 · `psikita-mobile-app` · branch `tarisrizki` · basis `64cb002`

Pembacaan manual mencakup dua file kerja lokal di `mobile/app/(patient)/patient/` sepanjang 1.363 baris. Hash adalah 12 karakter awal SHA-256. Rujukan ke komponen serta layout lain hanya untuk mengonfirmasi alur terkait.

| File | Baris dibaca | Hash | Klasifikasi | Alasan |
|---|---:|---|---|---|
| profile.tsx | 1–1124 | 2e714b7272b5 | Perbaiki | Pisahkan tampilan akun, verifikasi dan pengaturan. Keluarkan galeri varian dan simulasi dari jalur pengguna. Pertahankan integrasi Didit asli. |
| security.tsx | 1–239 | 9b5df5ef4a32 | Perbaiki | Selaraskan label, dialog, tujuan navigasi dan hasil tindakan akun dengan fungsi yang tersedia. |

## Navigasi

| Lokasi | Jalur |
|---|---|
| profile.tsx 49–123, 128–229 | Beranda akun → mulai verifikasi → Didit → callback disetujui → profil dengan status berhasil. Pengguna dapat kembali ke akun, menunda atau keluar ke login. |
| profile.tsx 234–530 | Tampilan pindai → peninjauan → akun. Tampilan berhasil → dashboard atau akun. Tampilan ditolak → mulai lagi, bantuan atau akun. Status layar terikat parameter kyc. |
| profile.tsx 535–711 | Galeri contoh → mulai, tinjau, ditolak atau kembali. Tidak ditemukan tautan masuk ke galeri dari layar utama akun. |
| profile.tsx 716–1124 | Dua varian header dan menu data diri → edit profil. Kartu identitas → onboarding atau mulai verifikasi. Pengaturan → keamanan atau notifikasi. Kemitraan → registrasi praktisi. Bantuan → FAQ. Legal → modal privasi. Tab akun dan keluar → login. |
| security.tsx 19–60, 191–239 | Parameter view atau step → utama, ganti sandi atau hapus akun. Kembali dari sublayar → utama → profil. OTP dan lupa sandi → grup autentikasi. Google → dialog informasi. |
| security.tsx 62–189 | Keluar → dialog → login atau formulir ganti sandi. Ganti sandi → dialog hasil → utama. Pengajuan penghapusan → konfirmasi diterima → keluar → login. |

## Temuan dan bukti

| ID | Lokasi | Bukti dan dampak | Pemeriksaan lanjutan |
|---|---|---|---|
| AK-01 | profile.tsx 51–60, 85–100, 196–208, 234–297, 304–331, 391–418, 450–487 | Tampilan pindai memakai ikon kamera dan tombol yang hanya membuka peninjauan. Peninjauan menyatakan dokumen diterima. Tampilan berhasil, ditinjau dan ditolak mengikuti parameter tanpa mencocokkannya dengan hasil kueri. Callback disetujui membuka tampilan berhasil sebelum pembacaan ulang selesai. Risiko yang terlihat adalah informasi status yang salah di UI. | Bandingkan tampilan setelah kembali dari Didit dengan data resmi, termasuk saat pembaruan lambat, pembatalan dan gangguan jaringan. |
| AK-02 | profile.tsx 535–711 | Galeri varian berisi lima status sekaligus, label internal dan alasan penolakan contoh. Cabang ini menambah 177 baris pada layar akun. | Cek pemanggil lama dan pisahkan contoh dari aplikasi pengguna. |
| AK-03 | profile.tsx 55–61, 83, 890–941 | Layar mengambil data tanpa memakai indikator gagal atau memuat. Saat status belum tersedia, kartu menawarkan verifikasi baru. Status PENDING masih memunculkan tindakan yang sama. Profil yang sedang dimuat dapat dianggap belum dibuat. Jika email kosong, label pengganti menyatakan akun terverifikasi. | Uji status tertunda, gagal, tidak ada profil dan data terlambat secara terpisah. |
| AK-04 | profile.tsx 85–114, 196–209, 921–940 | Indikator sibuk dipasang di tombol menuju halaman mulai. Tombol yang benar-benar memanggil mutasi pada halaman mulai tidak menerima indikator itu. | Uji klik cepat pada tombol mulai sewaktu layanan belum merespons. |
| AK-05 | profile.tsx 128–134, 218, 243, 309, 376, 396, 434, 455, 519, 540, 701 | Aksi kembali atau batal berulang kali melakukan push ke profil. Riwayat navigasi dapat menumpuk dan Back perangkat berpotensi membuka langkah lama. | Ulangi mulai, tunda dan kembali, lalu periksa urutan Back Android. |
| AK-06 | profile.tsx 153–155, 191–193, 329–331, 370–372, 480–487 | Estimasi durasi, saluran pemberitahuan dan contoh alasan penolakan ditulis tetap. Ajakan membaca kebijakan privasi di halaman mulai berupa teks biasa. | Validasi klaim terhadap layanan dan pastikan tautan legal dapat dibuka. |
| AK-07 | profile.tsx 716–735, 739–850, 853–861 | Header besar dan kecil tetap dirender, termasuk dua tombol edit. Pergantian melalui opacity dan tinggi. Header ringkas tetap mengizinkan anak menerima sentuhan. | Periksa urutan fokus pembaca layar, ukuran teks besar dan sentuhan saat posisi gulir berubah. |
| AK-08 | profile.tsx 1006–1037, 1049–1079 | Menu kemitraan selalu membuka pendaftaran. FAQ dan hubungi dukungan membuka rute bantuan yang sama tanpa penanda tujuan. | Periksa jalur pengguna yang sudah menjadi praktisi dan tujuan langsung ke kontak. |
| AK-09 | security.tsx 34–55, 193–215 | Gagal memuat jumlah perangkat tidak menampilkan status gagal atau coba lagi. Tidak ada pemuatan ulang pada fokus di layar ini. | Uji keadaan kosong dan saat data tidak dapat dimuat. |
| AK-10 | security.tsx 83–119, 121–142, 211–215 | Label tindakan perangkat lain dan semua perangkat tidak konsisten dengan dialog yang menawarkan perubahan sandi atau keluar di perangkat ini. Opsi perangkat lain dari formulir tidak mengubah pengiriman di layar. Label terkait ada di `src/components/patient/account/SecuritySettingsView.tsx` 103–122 dan `ChangePasswordView.tsx` 129–142. | Verifikasi kemampuan yang dikonfirmasi layanan. Gunakan hanya label dan pilihan yang sesuai tindakan nyata. |
| AK-11 | security.tsx 197–210, 224 dan app/(auth)/_layout.tsx 9–15 | Menu OTP serta lupa sandi menuju grup autentikasi. Layout mengarahkan pengguna yang sudah masuk ke beranda bila kedua parameter pengecualian kosong. Menu Google menyatakan fitur tersedia, sementara halaman login yang ditinjau memiliki jalur sandi dan OTP. | Jalankan kedua tautan dari profil masuk dan pastikan tujuan terlihat. Konfirmasi ketersediaan Google sebelum menampilkan pilihan. |
| AK-12 | security.tsx 36, 62–80, 126–151, 153–189 | Parameter guest menghasilkan dialog belum masuk di grup pasien yang sudah mensyaratkan autentikasi. Hasil sukses ganti sandi mengandalkan tombol pada Alert.alert, sedangkan tindakan keluar dan penghapusan memakai showPlatformAlert. | Bandingkan penyelesaian dan kondisi dialog pada Expo Web dan Android. |

Temuan di atas berasal dari pembacaan kode UI. Belum ada pengujian perangkat, perubahan akun, pemanggilan staging, perubahan kode atau tes pada audit ini. Layar edit profil berada di file tersendiri dan tidak termasuk hitungan dokumen ini.
