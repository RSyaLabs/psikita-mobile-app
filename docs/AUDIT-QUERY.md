# Fase 0 — AUD-06 kueri dan mutasi

Pembacaan manual pada tarisrizki mencakup 22 modul di src/hooks/queries dan src/hooks/useQueryKeys.ts. Nomor baris mengacu pada salinan lokal dengan sidik SHA-256 berikut. Dampak bersyarat berasal dari penelusuran kode, belum diuji melalui Expo.

| Berkas | Baris | Sidik | Keputusan | Fungsi |
|---|---:|---|---|---|
| src/hooks/queries/auth.ts | 201 | a36c6e9becf2 | Perbaiki | Masuk, pendaftaran, OTP dan pemulihan akun |
| src/hooks/queries/avatar.ts | 11 | 56aa0d788d21 | Pertahankan | Avatar akun aktif |
| src/hooks/queries/careplan.ts | 41 | 705cfa9d7d31 | Perbaiki | Baca dan buat rencana perawatan |
| src/hooks/queries/cdss.ts | 14 | 1354aae47e6e | Perbaiki | Peringatan per pasien |
| src/hooks/queries/chat.ts | 148 | b80fe68a94d5 | Perbaiki | Sinkronisasi pesan dan pengiriman |
| src/hooks/queries/community.ts | 81 | eb8ef5d018ec | Perbaiki | Postingan dan balasan komunitas |
| src/hooks/queries/consultation.ts | 431 | 27803e93f42b | Perbaiki dan pisahkan | Siklus sesi, asesmen, diagnosis dan hasil |
| src/hooks/queries/diagnosis-codes.ts | 19 | b45c0aa3b2ff | Perbaiki | Katalog kode diagnosis |
| src/hooks/queries/engagement.ts | 85 | c499e4e74fdc | Perbaiki | Ulasan sesi dan rujukan |
| src/hooks/queries/followup.ts | 28 | b674ef680f4f | Perbaiki | Rekomendasi dan slot lanjutan |
| src/hooks/queries/identity-verification.ts | 56 | 82492caabe88 | Perbaiki | Verifikasi akun dan praktisi |
| src/hooks/queries/notes.ts | 105 | f4aea0f630fe | Perbaiki | Catatan dan finalisasi SOAP |
| src/hooks/queries/patient.ts | 157 | f776807f43c7 | Perbaiki | Profil, daftar hasil dan detail pasien |
| src/hooks/queries/payment.ts | 230 | 0b8983cb367a | Perbaiki | Tagihan, metode, invoice, BPJS dan pembayaran |
| src/hooks/queries/payout.ts | 75 | 0bd4ceec5cc3 | Perbaiki | Rekening, pendapatan, pajak dan laporan |
| src/hooks/queries/practitioner.ts | 209 | a67806e4eba1 | Perbaiki | Direktori, ketersediaan dan kompetensi |
| src/hooks/queries/prefetch.ts | 38 | e1a5b9904cc9 | Perbaiki | Pemuatan awal praktisi |
| src/hooks/queries/prescription.ts | 37 | 07618b959e1c | Perbaiki | Fasilitas rujukan terdekat |
| src/hooks/queries/psychometrics.ts | 57 | 3c1d02a30654 | Pertahankan | Instrumen dan asesmen personal |
| src/hooks/queries/refund.ts | 32 | 1733a545340a | Perbaiki | Pengajuan dan detail pengembalian dana |
| src/hooks/queries/shared.ts | 65 | b39d6ffae1f4 | Perbaiki | Paginasi, sinyal pembatalan dan interval |
| src/hooks/queries/triage.ts | 188 | 3f847770a159 | Perbaiki | Ruang tunggu, triase, penawaran dan klaim |
| src/hooks/useQueryKeys.ts | 289 | 553061f4c8f2 | Perbaiki | Pembuatan kunci cache lintas fitur |

## Identitas, cache dan pembatalan

- useQueryKeys.ts 21–90, 92–115, 231–289. Banyak ID disamarkan, tetapi pencarian diagnosis dan ID surat rujukan disimpan langsung pada kunci. Kunci me dan my juga tidak dibedakan per akun. providers/AuthProvider.tsx 148–196 menolak upaya masuk usang dan membersihkan cache kueri ketika menerima sesi. Uji respons mutasi terlambat setelah pergantian akun karena pembersihan tersebut tidak memeriksa identitas pada setiap penulisan berikutnya.
- auth.ts 38–51, 108–150, 172–182. Masuk membawa nomor upaya saat menetapkan sesi. Sebaliknya, sukses pendaftaran praktisi memanggil setAppRole tanpa pembanding upaya di hook. Jika respons tiba setelah pergantian akun, peran yang diubah perlu diverifikasi.
- avatar.ts 5–11. Pembacaan avatar meneruskan sinyal pembatalan dan menerima enabled. Pertahankan pola ini dan gunakan pengujian lintas akun untuk kunci my.
- shared.ts 31–43, 49–64. callWithSignal menyisipkan sinyal sebagai argumen terakhir melalui any sehingga kesalahan urutan argumen bisa lolos pemeriksaan tipe. shouldPollRoom menolak status akhir, tetapi status kosong dan WAITING tetap lolos. Fungsi ini juga dipakai untuk membuka koneksi ruang, sehingga status boleh membaca dan izin mengirim perlu diuji terpisah.
- identity-verification.ts 12–19, 25–55. Status tersimpan segar satu menit. Memulai Didit memicu invalidasi segera setelah sesi verifikasi dibuat. Tanpa penyegaran pada saat kembali, hasil akhir bisa terlambat terlihat.
- practitioner.ts 72–113. Kegagalan perubahan ketersediaan mengembalikan seluruh salinan profil sebelumnya. Dua perubahan yang saling menyusul dapat menampilkan status lama sampai data dimuat ulang. Baris 116–167 mencari satu praktisi melalui maksimum sepuluh halaman berurutan untuk pasien atau setelah 403. Jangan menghapus pembacaan identitas praktisi hasil matching ketika menghentikan pemilihan manual.
- prefetch.ts 25–36. Kunci detail tanpa peran dan panggilan getById tidak sama dengan practitioner.ts 146–165 yang menambahkan peran dan memilih direktori untuk pasien. Pemuatan awal tidak mengisi kunci yang dibaca layar. Pencarian pada app dan src belum menemukan pemanggil fungsi ini. Konfirmasi ekspor dan tes sebelum menghapus.

## Matching, sesi dan pesan

- triage.ts 27–50, 148–157. Kesalahan menghentikan interval ruang tunggu dan daftar penawaran. Tanpa kejadian socket, pemuatan ulang layar atau tindakan pengguna, pembaruan bisa terhenti. EXPIRED tidak ditangani secara eksplisit dan clinical/activeConsultation.ts 100–106 hanya mencakup FINISHED serta CANCELLED. Jika EXPIRED diterima, interval bisa tetap berjalan.
- triage.ts 80–101, 118–143, 163–173. Pengiriman triase mendukung kunci idempotensi opsional dan memperbarui data terbaru. Klaim menghapus kesegaran penawaran, antrean dan konsultasi tetapi detail tiket bergantung pada kejadian socket untuk ikut diperbarui. Uji klaim ketika socket terputus.
- consultation.ts 36–76. Pengunci pengiriman ganda hanya membungkus mutate. mutateAsync masih dapat dipanggil bersamaan. Pemanggil yang menggunakan pembuatan sesi saat alokasi otomatis perlu ditelusuri sebelum mempertahankan jalur ini.
- consultation.ts 112–187. Jika layar dilepas sebelum join berhasil, pembersihan melihat joined masih salah lalu respons terlambat menetapkan joined setelah pembersihan berakhir. Tidak ada leave pada cabang itu. Heartbeat tiap 25 detik tidak menunggu permintaan sebelumnya selesai. Kegagalan join dapat membuat pending dan failed sama-sama benar. Ketika ID kosong, kedua string kosong juga cocok dalam perhitungan failed. Uji navigasi cepat, koneksi lambat dan percobaan ulang pada kedua akun.
- consultation.ts 81–106, 190–205, 298–324. Finish memerlukan konteks ACTIVE dan mengisi detail dengan hasil server. Reschedule belum memperbarui kelompok followUps. Publikasi menginvalidasi seluruh consultations lalu mengulang detail dan diagnosis sebagai turunannya. Jika respons hilang dan publikasi baru diketahui saat muat ulang, onSuccess mutasi tidak mencakup jalur pemulihan itu. Periksa penyegaran riwayat setelah pemulihan.
- consultation.ts 208–257, 330–377, 401–416. Penugasan dan jawaban menyegarkan asesmen pada klien masing-masing. Detail sesi dan catatan dapat dianggap segar sepuluh menit. Interval hak akses lima detik hanya berjalan pada WAITING ketika akses belum benar, termasuk bila bidang tidak ada. Pastikan perpindahan layar menghentikan interval saat layar masih terpasang.
- chat.ts 50–73. Cabang berhenti saat WAITING dan 404 membaca err.status, sedangkan api/response.ts 3–18 menyediakan statusCode. ApiError 404 jatuh ke penundaan sekitar 30 detik. Baris 86–121, 127–147 membersihkan langganan dengan benar tetapi kejadian socket dan sukses pengiriman sama-sama menyegarkan seluruh halaman ruang. Ukur permintaan ganda untuk satu pesan.

## Hasil, catatan dan tindak lanjut

- patient.ts 76–100. Polling daftar mencari consultationId yang tepat dan berhenti ketika entri muncul. Detail memiliki kunci terpisah tanpa polling. Jika daftar berhasil lebih dahulu lalu detail belum tersedia, pembaruan otomatis dari hook ini berhenti sebelum saran terbaca. Riwayat pasien di history.tsx 51 tidak mengirim waitForId sehingga tidak ikut menunggu hasil baru secara mandiri.
- patient.ts 121–156. ID unik dideduplikasi tetapi setiap ID tetap memicu kueri profil pada cache kosong. Nama eksplisit baru diperiksa saat tampilan memilih teks. Hindari memasok ID yang sudah mempunyai nama bila tidak memerlukan detail lainnya. Kegagalan dapat memunculkan potongan ID dalam label pasien.
- notes.ts 25–65. Tipe menerima input consultationId tanpa context tetapi fungsi menolaknya saat dijalankan. Pertahankan kewajiban konteks dan samakan tipe dengan perilaku. Baris 68–104 menginvalidasi daftar catatan sesuai respons, namun finalisasi menerima versi opsional tanpa ID konsultasi yang diharapkan. Pertahankan pemeriksaan lanjutan pada features/session-results/clinicalNote.ts 55–61.
- careplan.ts 10–40. Data termasuk null dianggap segar lima menit. Pembuatan hanya menginvalidasi setelah sukses. Jika server menyimpan dan respons hilang, cache kosong berpotensi bertahan. Baca ulang status sebelum mengulang pembuatan.
- cdss.ts 6–14. Satu kunci per pasien tanpa filter konsultasi maupun penyegaran berkala. Status segar 30 detik bukan interval pemuatan. Peringatan baru saat formulir tetap terbuka mungkin belum terlihat sebelum publikasi.
- diagnosis-codes.ts 8–18. Kueri hanya menerima system, search dan limit. Nomor halaman tidak diteruskan walaupun api/diagnosis-codes.service.ts 24–35 mendukungnya. Kode di halaman berikut dapat sulit ditemukan.
- engagement.ts 32–65, 71–85. Ulasan mensyaratkan sesi FINISHED tetapi menginvalidasi detail dan seluruh konsultasi sekaligus. Data rujukan termasuk null dianggap segar sepuluh menit sehingga surat baru dapat terlambat muncul.
- prescription.ts 20–36. Koordinat mentah masuk ke kunci fasilitas dan kueri aktif tanpa syarat. Saat digunakan, pastikan pemuatan sesuai kebutuhan formulir dan hindari koordinat terbaca pada diagnostik cache. Modul ini belum mencakup mutasi penerbitan.
- followup.ts 10–27. Slot dibedakan berdasarkan ID, tanggal dan praktisi pengganti. ID praktisi ditambahkan secara langsung. Slot dianggap segar satu menit sehingga slot yang baru diambil orang lain perlu ditangani saat pemesanan. staleTime nol pada rekomendasi tidak memicu polling otomatis.
- psychometrics.ts 11–56. Instrumen dan formulir dibaca melalui layanan psikometri. Pengiriman membawa tipe, versi dan jawaban lalu menyegarkan riwayat personal tanpa memanggil triase. Pertahankan pemisahan ini dan verifikasi pemilihan hook pada layar tes mandiri.

## Pembayaran, pencairan dan komunitas

- payment.ts 24–30, 56–105. Kueri metode dinonaktifkan tanpa nominal positif tetapi fungsi masih memiliki nominal cadangan 50.000 saat dipanggil ulang manual. Saat tagihan gagal dan detail konsultasi sukses, isSuccess dan isError dapat sama-sama benar. Hook dapat mengambil cache layanan selama belum kedaluwarsa. api/payment.service.ts 672–682 sudah memeriksa umur cache. Uji pemisahan status tagihan dari status konsultasi.
- payment.ts 112–229. Pemeriksaan BPJS dan pembayaran mengunci mutate serta mutateAsync terpisah per instans hook. Keduanya memeriksa konteks server. Getaran atau ketukan ulang setelah layar dipasang kembali tetap membutuhkan idempotensi di tingkat transaksi. Pesan kesalahan internal berbahasa Inggris perlu dipetakan sebelum ditampilkan.
- payout.ts 15–59, 62–74. Pembacaan rekening tidak meneruskan sinyal pembatalan, berbeda dari laporan lainnya. Sukses penyimpanan menulis langsung ke kunci rekening me. Verifikasi respons terlambat setelah akun berganti dan urutan pembacaan lama terhadap penyimpanan baru.
- refund.ts 8–31. Detail memakai ID mentah dan tidak meneruskan sinyal pembatalan. Mutasi langsung mengisi detail dan menginvalidasi daftar tanpa pengunci lokal. Uji ketukan ganda dan kecocokan transaksi di layar pengajuan.
- community.ts 38–80. Pembuatan balasan menginvalidasi balasan serta detail lalu seluruh komunitas. Perubahan posting mengulang pola yang sama. Awalan community sudah mencakup turunannya, sehingga permintaan aktif yang tidak berkaitan juga bisa dimuat ulang.
