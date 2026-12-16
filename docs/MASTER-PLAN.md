# Seraphany Mobile — status implementasi

## Baseline Gemini dan pengujian 16 Desember 2026

Acuan terbaru adalah laporan Gemini 11.07 WIB, branch tarisrizki pada 64cb002 beserta perubahan lokal. Baseline awal 652 tes mobile dalam 61 suite. Catatan lama di bawah berlaku sebagai riwayat.

- [x] Tangani ruang tunggu kosong tanpa mengabaikan kegagalan lain atau sesi aktif.
- [x] Uji triase baru sampai pasien menerima hasil melalui Expo Android dan Duitku Sandbox. Lihat [catatan QA](EXPO-E2E-REPORT.md).
- [x] Periksa identitas sesi dari detail saat ringkasan tidak lengkap. Tambahkan pemulihan deadlock join di Core lokal.
- [ ] Ulangi jalur langsung dari matching dan masuk bersamaan sesudah perubahan Core tersedia di staging.
- [ ] Verifikasi akun benar-benar baru tanpa riwayat, 503 profil dan sinkronisasi SATUSEHAT.

## Catatan sebelumnya

Mobile tarisrizki dan Core lokal berbasis v4.2.1 di fix/session-publication. Kontrak staging 4.2.1.

## Perbaikan lintas repo 16 Desember 2026

- [x] PUB dan BE-05. Uji PostgreSQL membuktikan rollback hasil saat outbox gagal dan satu pemenang saat dua publikasi bersamaan.
- [x] MED dan REFR sebagian. Validator menerima ID konsultasi Core. Mobile meminta katalog alasan dari Core lokal dan memblokir pengiriman tanpa pilihan resmi.
- [ ] Verifikasi versi BE yang terpasang, ketersediaan katalog, sesi berbayar hingga hasil pasien dan log saat sesi QA baru. Lihat BACKEND-BLOCKERS.md.

## Fase 13 — prioritas peluncuran, 16 Desember 2026

- [x] MOD-01 sebagian. Kirim kontak tanpa identitas terkunci, verifikasi respons dan pertahankan isian saat data dimuat ulang. Pendaftaran hanya memakai identitas terverifikasi dan data peserta yang dimasukkan pasien.
- [x] MOD-02 dan MOD-15 sebagian. Pisahkan persyaratan SIPP psikolog dari STR dan SIP psikiater. Hapus nomor WhatsApp yang tidak diproses saat pendaftaran. Perubahan nama tampilan harus dikonfirmasi server.
- [ ] MOD-01 dan MOD-02. Penggantian foto belum operasional. Foto server tetap ditampilkan. Tombol tanpa fungsi disembunyikan. Bio dan keahlian bebas tidak tersedia pada kontrak pembaruan kompetensi.
- [ ] MOD-15. Buktikan pengajuan dokumen dan persetujuan akun praktisi. Konfirmasi alur pasien baru tanpa nomor rekam medis atau BPJS sebelum membuka pendaftaran umum.
- [ ] Prioritas peluncuran berikutnya mencakup bukti sesi baru dari matching sampai hasil pasien, pemeriksaan kegagalan publikasi dan pembayaran, serta verifikasi BE-10 dan BE-12 pada lingkungan tujuan.

## Fase 12 — jadwal tindak lanjut, 15 Desember 2026

- [x] FUP-01–07 lokal. ID asal dan lanjutan dipisah. Pilihan tanggal mengikuti rentang validitas dan slot memakai zona waktu Core. Jadwal yang ambigu, tidak aktif, terlalu singkat atau melewati masa berlaku ditolak.
- [x] FUP-08–11 lokal. Checkout menerima ID tagihan dan batas penahanan. Riwayat memeriksa status BOOKED yang masih berlaku saat layar aktif. Pelepasan perlu konfirmasi pengguna, pemeriksaan ulang sesi dan status ISSUED setelah permintaan.
- [x] FUP-12–14 lokal. Tampilkan seluruh jadwal, peninjauan admin dan pembayaran tertunda. Perubahan waktu memakai ID lanjutan dan diperiksa terhadap data server.
- [ ] FUP-15. Uji staging memakai dua akun dan Duitku, termasuk perebutan slot, pengembalian respons terlambat dan pengujian setelah logout. Belum ada bukti transaksi staging.

625 tes mobile lulus, TypeScript dan audit statis lulus. Sebanyak 14 tes lokal Core terkait tindak lanjut dan visibilitas surat lulus.

## Fase 11 — hasil pasien, 15 Desember 2026

- [x] RES-01–07 lokal. Hasil dari daftar publikasi dipilih berdasarkan satu ID. Tes layar mencakup polling, sesi lama, respons gagal, coba lagi dan data tambahan yang tidak boleh disimpan.
- [x] RES-11–13 pada layar hasil. Tanpa catatan pribadi, tugas contoh atau rencana klinis. Kalimat umum Core tidak ditampilkan sebagai saran personal.
- [ ] RES-08–10 dan RES-14. Uji dokumen, tindak lanjut, dashboard, riwayat lama serta login ulang dengan data staging. Riwayat lokal sudah memakai tanggal dan nama hasil sesi.
- [ ] Uji draf lama bila rencana di server sudah berbeda dan tidak dapat diedit. Pengiriman berhenti jika waktu atau isi tidak cocok.

607 tes mobile lulus dalam 55 suite. Sepuluh tes kueri pasien Core lulus. Expo belum dijalankan.

## Fase 10 — pengiriman hasil sesi, 15 Desember 2026

- [x] PUB-06–07. Baca diagnosis sebelum menulis dan periksa identitas sesi serta isi respons. Pisahkan saran pasien dari catatan pribadi.
- [x] PUB-13 dan PUB-16. Uji kehilangan respons publikasi dan invalidasi riwayat setelah konfirmasi melalui pembacaan ulang.
- [x] PUB-08 lokal. Simpan waktu absolut ketika editor disimpan dan cocokkan sesi, tanggal, tujuan, tugas serta frekuensi sebelum melanjutkan. Draf lama berdurasi relatif harus disimpan ulang.
- [ ] Uji pemulihan di staging sampai pasien melihat hasil baru. Tes lokal tidak membuktikan deadlock staging selesai.

Bukti lokal ada di clinicalWrites.test.ts dan suite 28–29. Sebanyak 592 tes mobile dan 33 tes terpilih Core lulus.

## Fase 9 — dokumen klinis, 15 Desember 2026

- [x] Periksa peran, verifikasi praktisi dan penugasan. Periksa status dokumen dan kedaluwarsa resep sebelum publikasi. Pertahankan isian saat validasi ditolak.
- [x] Uji interaksi penerbitan, pengiriman ganda, dokumen tersimpan dan timeout. 549 tes mobile dan 109 tes lokal Core untuk resep dan rujukan lulus.
- [ ] Verifikasi kontrak alasan rujukan produksi BE-10 dan penerimaan ULID konsultasi BE-12 di staging.
- [x] CLI-01–07. Validasi peringatan dan keputusan pada formulir serta pemeriksaan ulang sebelum publikasi. Uji pengakuan dengan alasan praktisi dan penolakan 409 atau 422. Sebanyak 571 tes mobile dan 170 tes terkait di Core lokal lulus.
- [ ] Pastikan penolakan dan pemulihan setelah peringatan baru muncul pada pengiriman melalui Expo.

## Fase 8 — draf praktisi, 15 Desember 2026

- [x] Lindungi draf dari pembacaan terlambat, logout, penghapusan dan pembacaan gagal. Delapan tes gagal sebelum perubahan dan lulus setelahnya.
- [x] Uji interaksi formulir diagnosis, keputusan tindak lanjut dan rencana perawatan dengan pemulihan draf. Lulus 525 tes mobile dalam 48 suite.
- [x] Uji detail baca-saja dengan sisa draf lokal, status hasil kosong dan tidak dikenal, WAITING serta CANCELLED. Periksa ulang detail saat membuka hasil. Lulus 531 tes mobile dan 12 tes lokal handler finish serta submit Core.
- [ ] Uji perpindahan layar Android, keyboard dan navigasi dari riwayat lewat Expo.

## Checkpoint 15 Desember 2026 — chat

- [x] Hapus simulasi pengiriman di tampilan praktisi, bersihkan draf pasien saat logout dan tampilkan status pesan dari riwayat.
- [x] Gunakan ulang clientMessageId untuk pengiriman ulang dalam formulir yang sama. Validasi respons, bagikan koneksi, dan segarkan riwayat setelah tersambung kembali.
- [x] Lulus 515 tes mobile, TypeScript, audit API dan navigasi serta 32 tes modul co-conversation di Core lokal.
- [ ] Uji dua perangkat dan konfirmasi transisi status pengiriman pada BE-11. Penggunaan ulang ID setelah proses aplikasi dihentikan belum dijamin.

## Checkpoint 15 Desember 2026 — kehadiran konsultasi

- [x] Bagikan satu proses join dan heartbeat per detail konsultasi. Urutkan leave dan join berikutnya. Hentikan pemantauan saat layar tidak aktif dan abaikan respons akun sebelumnya.
- [x] Uji respons terlambat, dua tampilan, pergantian akun, identitas sesi, retry, perubahan status dan latar belakang. Lulus 503 tes mobile dan 10 tes handler terkait pada Core lokal.
- [ ] Verifikasi kedua akun di Expo dan periksa kembali deadlock di staging. Uji reconnect dan pengiriman pesan selama transisi sesi.

## Checkpoint 15 Desember 2026 — konfirmasi tagihan

- [x] Tahan invoice dan akses dari pembayaran hingga status PAID pada tagihan yang sama. Pertahankan pemeriksaan otomatis saat gateway sudah mengonfirmasi transaksi.
- [x] Tolak nominal, jenis tagihan, transaksi atau sesi yang berubah. Pisahkan pembuatan pembayaran mandiri dari BPJS.
- [x] TypeScript, 490 tes mobile, audit operasi API dan rute lulus.
- [ ] Uji webhook tertunda serta pembukaan sesi melalui akun QA di Expo dan Duitku Sandbox.

## Checkpoint 15 Desember 2026 — triase, matching dan katalog pembayaran

- [x] Uji pengiriman berulang, kesesuaian pasien, tiket, konsultasi dan tagihan. Abaikan respons ketika tiket ditutup.
- [x] Hapus biaya bawaan dan verifikasi kanal buatan. Gunakan pilihan eksplisit dari katalog untuk nominal tagihan.
- [x] TypeScript, 482 tes mobile, audit API dan rute lulus.
- [ ] Verifikasi pembayaran hingga hasil sesi di staging setelah pengujian Expo dilanjutkan.

## Checkpoint 15 Desember 2026 — Core API dan regresi klinis

- [x] Koreksi pembacaan kode resep per sesi dan syarat publikasi. Gunakan katalog serta versi asesmen konsultasi. Sediakan penolakan oleh pasien dengan alasan eksplisit.
- [x] Audit rekursif metode dan rute HTTP mencakup 158 pemanggilan dan 156 operasi unik. Pemeriksaan bentuk payload belum menyeluruh.
- [x] TypeScript, 467 tes mobile, 38 rute dan pemeriksaan diff lulus. Hasil pemeriksaan Core API dan perbedaan checkout dari HEAD dicatat di BACKEND-BLOCKERS.md.
- [ ] Tutup kekurangan tes perilaku triase dan matching. Cakupan baris 24,18% masih di bawah target.
- [ ] Verifikasi revisi Core API yang terpasang, workflow rilis, katalog alasan rujukan dan uji dua akun dengan pembayaran sandbox melalui Expo.

## Checkpoint 15 Desember 2026 — audit data bawaan

- [x] Pindai 422 file runtime dan koreksi nilai pengganti di alur utama. Lihat [audit data produksi](PRODUCTION-DATA-AUDIT.md).
- [x] TypeScript termasuk pemeriksaan unused, 458 tes dalam 39 suite, audit 400 path dan 38 rute lulus setelah perubahan.
- [ ] Validasi alur nyata melalui Expo ditunda. Hasil ekspor pada checkpoint sebelumnya tidak mencakup perubahan ini.

## Checkpoint 15 Desember 2026 — pembersihan untuk produksi

- [x] CLN-06 dan CLN-08. Hapus pembuat transaksi simulasi, QRIS contoh, pemilih dompet statis dan parameter tamu yang menampilkan hasil rekaan. Pemeriksaan batas modul ada di `mobile/__tests__/unit/productionBoundary.test.ts`.
- [x] Hilangkan data pendidikan, pengalaman, tarif, status pajak dan jadwal aktif rekaan dari formulir praktisi. Pertahankan slot tindak lanjut ketika mengubah jadwal praktik.
- [x] Pisahkan keputusan kanal pembayaran, pengolahan jadwal dan akses notifikasi di `src/features`. Preferensi disimpan melalui Core API.
- [x] TypeScript, 447 tes dalam 38 suite, audit 400 path dan 38 rute, serta ekspor Android Expo dengan URL produksi lulus. Pemeriksaan string pada bundle tidak menemukan URL Core staging atau URL sandbox Duitku.
- [ ] Validasi akun staging melalui Expo, termasuk jadwal mingguan, pengajuan praktisi, notifikasi, transaksi dan publikasi hasil. Unggah dokumen praktisi belum terhubung. Pemilih berkas nonaktif telah dihapus.
- [x] Pisahkan 20 layar besar ke modul fitur, termasuk autentikasi, triase, matching, pembayaran, chat dan hasil. Semua berkas JS/TS di app dan src maksimal 300 baris. Batas ini hanya mengukur ukuran berkas.
- [x] Hapus modal apotek tanpa integrasi, indikator kepatuhan tanpa data, tombol simpan resep nonaktif, sinyal panggilan yang tidak memiliki pemanggil dan empat modul tidak terpakai. Persetujuan pendaftaran kini harus dipilih pengguna.
- [x] Verifikasi ulang setelah refaktor. TypeScript dengan pemeriksaan unused, 447 tes, audit 400 path dan 38 rute, serta ekspor Expo Android lulus. Knip khusus file tidak melaporkan file tak terpakai. Petunjuk konfigurasi expo-router/entry masih muncul.
- [ ] Lanjutkan audit data bawaan per fitur dan penggantian tes statis. Belum ada bukti kelulusan seluruh kriteria rilis.

## Fase aktif 0 — audit dan pengamanan kondisi awal

Instruksi 14 Desember 2026 mengharuskan eksekusi berurutan. Perubahan yang mendahului instruksi ini tetap lokal dan harus ditinjau. Tabel sprint di bawah adalah riwayat, bukan penanda kelulusan fase.

- [x] AUD-01. [Snapshot Git](GIT-BASELINE.csv) mencatat nama dan status awal 84 berkas serta kondisi saat kembali ke Fase 0. Basis 64cb002a606ac95bca0a8dab5e2d02823f82d01d. Tidak ada perubahan staged. Snapshot awal berisi 78 modifikasi, 5 berkas baru dan satu penghapusan careEpisode.ts. Checkpoint memiliki 123 modifikasi, 26 berkas baru dan 14 penghapusan. Snapshot hanya membuktikan status dan nama berkas.
- [ ] AUD-02. Validasi inventaris simbol, dependensi dan fungsi berkas. Tandai sumber non-TypeScript secara terpisah.
- [x] AUD-03. Sebanyak 42 layar dan layout ditinjau manual, mencakup 16.351 baris. [Laporan per modul](CODE-AUDIT.md). [Peta navigasi](NAVIGATION.csv) mencatat 273 referensi statis, termasuk deklarasi Stack, tombol kembali dan tautan eksternal. Tujuan dinamis memerlukan evaluasi manual.
- [x] AUD-04. Seluruh 162 berkas src/components ditinjau manual, termasuk pasien, praktisi dan UI bersama. Dua komponen fitur diperiksa terpisah. [Bukti dan klasifikasi](CODE-AUDIT.md).
- [x] AUD-05. Seluruh 23 berkas API, 3 berkas tipe, 2 modul klinis serta schema dan layanan fitur diperiksa. [Bukti per domain](CODE-AUDIT.md).
- [x] AUD-06. Hook, provider, penyimpanan, socket dan utilitas.
- [x] AUD-07. Konfigurasi, plugin, workflow dan skrip.
- [ ] AUD-08. Tes dan kaitannya dengan perilaku.
- [ ] AUD-09. Matriks layar dan kontrak.
- [ ] AUD-10. Keputusan per berkas dengan bukti.
- [ ] AUD-11. Catat lokasi, dampak dan bukti seluruh temuan.
- [ ] AUD-12. Bandingkan kode lokal dengan kontrak staging dan keluhan video.

Fase 1 menunggu semua butir di atas selesai. Selama audit hanya dokumentasi dan alat audit yang diperbarui.

## Riwayat implementasi sebelum pengurutan ulang

| Sprint | Bukti saat ini | Tersisa |
|---|---|---|
| 1 Audit dan tes | Pemindaian sumber, regresi pasien berbeda, batas saran dan konfirmasi publikasi | Audit manual, penggantian tes statis dan coverage |
| 2 Refaktor | Ekstraksi polling, konfirmasi publikasi dan layar masuk sesi | Pecah layar dan layanan besar, lint, Knip |
| 3 Matching | Direktori manual dihapus, skrining dashboard dipisah, alokasi bersama | Uji dua akun, validasi sesi lama dan pembatalan |
| 4 Pembayaran dan chat | Cache tagihan, polling, kegagalan join dan heartbeat | Duitku, reconnect dan pembayaran lanjutan |
| 5 Draf dan klinis | Draf per akun dan sesi, validasi saran | Pemulihan setelah restart, resep, rujukan dan peringatan |
| 6 Publikasi | Periksa ID dan status sebelum membersihkan draf | Rekonsiliasi kegagalan parsial dan hasil pasien |
| 7 Tindak lanjut | Status, ID sesi, zona waktu, tagihan dan batas waktu dipisahkan | Verifikasi Expo, pembayaran dan pelepasan slot |
| 8 UX dan performa | Hapus akses pratinjau publik dari layout | Bersihkan simulasi internal, profil, notifikasi dan profiling |
| 9 Expo | [Laporan Expo](EXPO-E2E-REPORT.md) | Seluruh alur staging dan pengujian Android |

Belum siap rilis. Tes lokal tidak membuktikan transaksi staging.

## Pemeriksaan 14 Desember 2026

- [x] FUP-01–03. Pisahkan ID dan status asli server, tanpa konfirmasi otomatis.
- [x] FUP-07. Tolak respons booking tanpa sesi, tagihan atau batas waktu valid.
- [x] FUP-11. Sertakan kunci idempotensi pelepasan slot per pemesanan.
- [x] PUB-06–07. Baca diagnosis sebelum menentukan operasi, hentikan pembaruan otomatis saat konflik.
- [x] PUB-13–14. Muat ulang sesi ketika respons hilang. Tunggu bukti publikasi sebelum menghapus draf.
- [x] RES-12–13. Hilangkan tugas pasien buatan dan jalur rencana perawatan privat.
- [ ] FUP-08–10 dan FUP-15. Implementasi lokal perlu bukti dua akun dan Duitku.
- [ ] PUB-02–05 dan PUB-08–09. Uji perubahan setelah kegagalan parsial, pemulihan catatan, rencana dan status akhir.
- [ ] AUD-03–10. Tinjau manual setiap modul dan tentukan tindakan per file.

Lihat [inventaris](FILE-INVENTORY.csv), [audit kode](CODE-AUDIT.md), [audit tes](TEST-AUDIT.md) dan [kesiapan rilis](RELEASE-READINESS.md).
