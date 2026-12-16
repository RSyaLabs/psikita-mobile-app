# Fase 0 • AUD-06 dan AUD-10 • Realtime, verifikasi, konfigurasi dan konstanta

Pembacaan manual pada branch tarisrizki tanggal 14 Desember 2026. Total 12 berkas dan 1249 baris logis. Jalur relatif terhadap mobile. Sidik merupakan 12 karakter pertama SHA-256. Keputusan merupakan usulan. Dampak berikut berasal dari penelusuran statis dan perlu diuji saat fase pengujian.

| Berkas | Baris | Sidik | Keputusan | Fungsi |
|---|---:|---|---|---|
| src/services/chat-socket.ts | 371 | ee082d34dc5a | Perbaiki | Koneksi chat, keanggotaan ruang, pesan dan sinyal WebRTC |
| src/services/didit-kyc.ts | 241 | ad1a0ab884a7 | Perbaiki | Verifikasi Didit native dan pengalihan ke browser |
| src/services/practitioner-presence-socket.ts | 62 | f17f26b44c94 | Perbaiki | Koneksi kehadiran praktisi |
| src/services/socket-url.ts | 28 | a3b68bc0d618 | Perbaiki | Penentuan alamat dan jalur Socket.IO |
| src/services/war-room-socket.ts | 112 | 17f4e6723ec0 | Perbaiki | Distribusi peristiwa matching |
| src/config/capabilities.ts | 72 | c47c9e8b8b94 | Perbaiki | Status ketersediaan fitur dan pesan kegagalan |
| src/config/security.ts | 155 | 635c04594b82 | Perbaiki | Katalog kebijakan domain dan pesan gangguan jaringan |
| src/theme/colors.ts | 62 | bcd4a7ec7cfe | Pertahankan | Palet merek, status, dan kompatibilitas tema |
| src/constants/clinical.ts | 37 | d3894567f680 | Perbaiki | Pilihan kode diagnosis, tingkat, spesialisasi dan gelar |
| src/constants/enums.ts | 60 | a1d772c8aa7d | Pertahankan | Tipe praktisi, peran dan validasi status sesi |
| src/constants/index.ts | 3 | 04c0e62e88fb | Pertahankan | Ekspor rute, konstanta klinis dan enumerasi |
| src/constants/routes.ts | 46 | 360694622fb5 | Pertahankan | Jalur Expo Router menurut peran |

## Ruang konsultasi

- **P0 • chat-socket.ts 51–66, 127–177.** Saat dua operasi menunggu sambungan pertama, pemanggilan berikutnya dapat memutus soket yang masih menghubungkan dan melepas pendengar milik operasi pertama. Operasi pertama kemudian menunggu hingga sepuluh detik dan gagal meskipun sambungan baru berhasil. Gunakan satu proses koneksi bersama per sesi pengguna.
- **P0 • chat-socket.ts 111–125, 180–230, 232–248.** joinRoom menambahkan ruang ke desiredRooms sebelum membuka koneksi. Saat tersambung, penangan connect mengirim join_room untuk ruang tersebut. Setelah ensureConnected selesai, joinRoom mengirim lagi tanpa pemeriksaan. Ini membuktikan dua jalur pengiriman pada sambungan pertama, tanpa membuktikan adanya dua konsultasi di server. Balasan terlambat sesudah leaveRoom juga bisa memasukkan ruang kembali ke joinedRooms. Uji bergabung sekali, keluar sebelum balasan dan pemulihan koneksi. src/hooks/queries/chat.ts 98 menangkap kegagalan bergabung sehingga layar perlu status gagal yang dapat dicoba kembali.
- **P0 • chat-socket.ts 198–212, 278–312.** Operasi masuk ruang dan pengiriman pesan berlangganan exception yang sama tanpa korelasi. Satu kejadian bisa menggagalkan beberapa operasi bersamaan. Pengiriman menganggap keberadaan properti id cukup untuk sukses. Uji pengiriman paralel, ID kosong, balasan hilang dan pesan ulang dengan clientMessageId sama.
- **P1 • chat-socket.ts 31–40, 156–164, 318–368.** Pesan kesalahan mentah dapat diteruskan ke pemanggil. disconnect membersihkan ruang tetapi tidak mengosongkan kedua himpunan pelanggan. AuthProvider.tsx 129 memanggil disconnect. Pastikan layar melepas langganan saat pergantian akun dan memakai pesan kegagalan yang mudah dipahami.
- **P1 • chat-socket.ts 86–109, 325–357 dan constants/routes.ts 27.** Layanan meneruskan sinyal WebRTC, tanpa mengelola media dua arah. app/(patient)/patient/chat-room.tsx 287 dan 307 masih merujuk rute video. Tinjau kedua pemicu dan sembunyikan tindakan yang belum berfungsi sesuai SES-19. Pertahankan rute sampai seluruh pemanggil ditinjau.

## Matching dan kehadiran

- **P0 • war-room-socket.ts 40–50, 73–109.** subscribe mulai mengambil sesi secara asinkron. Bila pelanggan terakhir keluar sebelum pembacaan selesai, disconnect dapat terjadi sebelum soket dibuat. Proses lama tetap bisa memasang sambungan tanpa pelanggan. Uji pelepasan segera saat navigasi dan cek kembali keberadaan pelanggan setelah operasi asinkron. src/hooks/queries/triage.ts 125 memakai layanan ini.
- **P1 • war-room-socket.ts 12–32, 59–79, 86–91.** Enam nama peristiwa ditulis dua kali. Gunakan satu daftar bertipe dan validasi korelasi tiket di penerima karena data peristiwa masih unknown. Kegagalan memulai koneksi diabaikan dengan asumsi pemuatan berkala berjalan. Verifikasi bahwa layar aktif benar-benar memuat ulang saat koneksi gagal.
- **P1 • practitioner-presence-socket.ts 17–48, 51–58.** connect mengembalikan objek sebelum konfirmasi sambungan. Penangan catch di app/(practitioner)/_layout.tsx 49 sendiri tidak menjamin kegagalan koneksi berikutnya terdeteksi. Uji praktisi tersedia saat jaringan terputus, percobaan sambung habis, dan keluar saat pembacaan sesi belum selesai.
- **P1 • socket-url.ts 11–27.** Alamat API tidak valid mengalihkan ketiga layanan ke staging. Ini bisa membuat data HTTP dan peristiwa langsung berasal dari lingkungan berbeda. Hentikan pengaktifan koneksi ketika konfigurasi salah dan uji jalur dengan serta tanpa prefiks.

## Verifikasi identitas

- **P1 • didit-kyc.ts 76–104, 170–193.** Batas 35 detik berlaku untuk seluruh janji SDK. Jika SDK masih menunggu tindakan pengguna, browser dapat terbuka saat proses native masih berjalan. Uji verifikasi lama. Pastikan status resmi dimuat kembali saat aplikasi aktif. Perbandingan status dengan konstanta SDK opsional juga perlu menolak dua nilai yang sama-sama tidak tersedia.
- **P1 • didit-kyc.ts 135–168, 176–231, 233–240.** Pembukaan URL berulang di empat cabang. Setelah kegagalan membuka browser, beberapa cabang mencoba lagi dan pesan terakhir bisa menyebut data sesi hilang padahal URL tersedia. Beberapa log mencetak URL sesi. Satukan penanganan, hilangkan URL dari log dan bedakan proses dibatalkan, gagal membuka browser serta data tidak lengkap.

## Konfigurasi, tema dan konstanta

- **config/capabilities.ts 15–27, 62–72.** chatWrite ditandai tidak tersedia, tetapi pencarian chatWrite di app dan src hanya menemukannya di konfigurasi ini. chat-socket.ts 250–315 mengirim langsung. Peta ini belum mewakili perilaku aplikasi. Rekonsiliasi status dengan akses ruang yang dikonfirmasi server sebelum menggunakannya.
- **config/security.ts 32–97, 130–155.** Tanggal kebijakan kedua lingkungan tercatat 1 Januari 2027. Jadwalkan peninjauan konfigurasi rilis. Pesan jaringan masih menyertakan nama host dan istilah teknis. Pisahkan informasi diagnostik dari teks dalam aplikasi.
- **theme/colors.ts 3–36, 47–61.** Nama warna lama dan warna merek menggunakan sejumlah nilai identik. Pertahankan kompatibilitas sambil memetakan pemakaian sebelum konsolidasi agar tampilan lama tetap stabil.
- **constants/clinical.ts 1–24.** Empat kode lokal menjadi pilihan cadangan di src/components/practitioner/diagnosis/ClinicalDecisionView.tsx 53. Daftar terbatas ini bisa terlihat seperti seluruh pilihan ketika data layanan kosong. Bedakan kegagalan memuat, daftar kosong dan masukan manual yang diizinkan kontrak.
- **constants/enums.ts 24–60, constants/index.ts 1–3, constants/routes.ts 1–46.** Pertahankan validasi empat status konsultasi dan bedakan dari status penerbitan hasil. Modul enumerasi berdiri sendiri tanpa dependensi aplikasi. Ekspor terpusat dapat dimigrasikan setelah semua pemanggil tercatat. Daftar rute memisahkan matching dan jadwal tindak lanjut.
