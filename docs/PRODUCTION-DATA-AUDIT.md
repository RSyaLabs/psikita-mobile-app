# Audit data bawaan mobile

15 Desember 2026 · tarisrizki

Pemindaian statis mencakup 422 file JavaScript dan TypeScript di mobile/app serta mobile/src. Pemeriksaan manual berfokus pada nilai pengganti yang dapat dianggap sebagai fakta oleh pengguna atau ikut dikirim ke Core. Acuan kontrak lokal ada di staging-openapi.json. Tidak ada koneksi ke staging atau pengujian Expo pada tahap ini.

| Alur | Perubahan | Lokasi di mobile |
|---|---|---|
| Pendaftaran dan KYC | Jenis kelamin dipilih pemohon. Hapus label verifikasi email tanpa bukti, janji lama persetujuan, dan status VERIFIED bawaan. Status KYC kosong ditolak. | src/features/practitioner/registration, src/api/adapters/practitioner.ts, src/api/identity-verification.service.ts |
| Tes mandiri dan triase | Pertanyaan memakai kode dan pilihan server, termasuk optionsOverride dan skor nol. Tolak kode ganda atau skor hilang. Hasil harus sesuai ID, pasien, jenis tes dan versi. | src/api/adapters/psychometrics.ts, src/api/psychometrics.service.ts, src/api/triage.service.ts |
| Matching | Tampilkan posisi dan estimasi hanya untuk tiket yang cocok. Hilangkan posisi satu, prioritas dan estimasi rekaan. | src/features/matching/WaitingPanel.tsx |
| Dashboard dan riwayat | ACTIVE membuka sesi. Hanya PAID pada INITIAL atau FOLLOW_UP dengan ID konsultasi yang sesuai membuktikan pelunasan konsultasi. | src/features/payment/consultationPayment.ts |
| Checkout dan transaksi | Ambil praktisi dari konsultasi. Jangan kirim nominal cadangan. Instruksi tanpa transaksi tidak menghasilkan ID pembayaran, status atau nominal fiktif. | src/features/payment, src/api/payment/response.ts |
| Invoice | Cocokkan paymentId dan gunakan subtotal, serviceFee, otherFee, discountAmount, bpjsCoveredAmount serta totalAmount. Tanpa invoice, tampilkan rincian tagihan tanpa nomor atau tanggal rekaan. | src/api/payment/invoice.ts, src/components/patient/payment |
| Ruang konsultasi | Validasi heartbeat sesuai sesi. Durasi kosong tidak memulai hitung mundur 60 menit. | src/api/consultation/lifecycle.ts, src/utils/practitioner-session.ts |
| Perawatan | Draf boleh disimpan sebelum lengkap. Rencana baru memerlukan frekuensi dan tenggat sebelum publikasi. Judul tugas yang ditulis praktisi dipakai sebagai deskripsi tujuan. | src/features/session-results/useResultSubmission.tsx, src/api/careplan.service.ts |
| Tindak lanjut | Slot harus tersedia. Tombol ubah jadwal hanya untuk tindak lanjut terkonfirmasi. | src/features/history/HistoryScreen.tsx, src/components/patient/follow-ups |

## Batas pemeriksaan

- Fixture dan mock terisolasi di pengujian tetap digunakan. Tidak ditemukan penanda mock, dummy, simulasi, sample, fixture, demo, seed atau fake pada pemindaian kode runtime. Pemindaian kata kunci tidak membuktikan seluruh perilaku saat dijalankan.
- Pilihan formulir, label antarmuka, teks bantuan, kontak layanan, aturan durasi permintaan awal dan batas validasi adalah konfigurasi atau konten produk. Kebenaran kontak dan kebijakan operasional perlu dikonfirmasi pemilik layanan.
- Nomor VA, nominal dan nomor invoice menggunakan menu berbagi perangkat. Tombol simpan QR yang tidak menyimpan gambar telah dihapus.
- Perlu verifikasi perangkat untuk respons produksi yang tidak sesuai kontrak, pembayaran instruksi tanpa ID awal, webhook tertunda, publikasi hasil dan sesi lanjutan. Belum ada bukti kelulusan alur menyeluruh.

## Koreksi setelah menelusuri alur data

- Triase tidak menyertakan skor atau indikator risiko yang dihitung aplikasi. Respons dengan ID kosong atau pasien berbeda ditolak sebelum penulisan cache untuk formulir pasien.
- Matching membandingkan tiket, triase, pasien, praktisi, konsultasi dan jenis tagihan sebelum navigasi. Posisi positif hanya ditampilkan untuk WAITING_ROOM.
- Kode lama di src/api/payment/channels.ts mengubah kanal mentah menjadi pilihan aktif terverifikasi dan mengarang biaya Rp1.050, Rp1.500 atau Rp4.000. Konversi tersebut dihapus. Checkout memakai /payments/methods untuk nominal terkait, pilihan pasien atau kanal terkunci, dan total dari preview atau tagihan. Katalog kosong atau gagal dapat dimuat ulang.
- Acuan Core lokal meliputi get-waiting-room-status.handler.ts, payment-methods.mapper.ts dan billing-order.service.ts. Pemeriksaan ini belum mengonfirmasi respons staging.

## Diagnosis dan rencana perawatan, 15 Desember 2026

ClinicalDecisionView memakai katalog server. Empat pilihan diagnosis bawaan dihapus. Isian manual tidak dikonversi menjadi kode berdasarkan bentuk teks. Respons diagnosis dan rencana perawatan diperiksa terhadap sesi. Judul tugas buatan dihapus. Verifikasi lokal menggunakan clinicalWrites.test.ts dan suite 28–29.

## Hasil pasien, 15 Desember 2026

Core patient-result.mapper.ts memberikan nama generik dan teks pengganti bila data kosong. Adapter hasil melepas dua nilai bawaan tersebut dan membatasi kolom rujukan serta hasil sebelum masuk cache. Riwayat memakai tanggal dan nama terbit berdasarkan ID yang sama. Pemilihan ID ganda melalui parameter layar ditolak. Uji memakai respons tiruan lokal.

## Rujukan pasien dan tindak lanjut, 15 Desember 2026

Batas visibilitas surat mengikuti patient-referral-read.handler.ts, hanya SENT, ACCEPTED dan COMPLETED. FollowUpResponseDto.from menghapus alasan klinis. Mobile tidak memasukkan alasan itu ke cache dan tidak mengarang isi penggantinya. Pilihan jadwal menggunakan masa berlaku, durasi dan zona waktu slot. Rentang hari kalender mengasumsikan wilayah WIB sampai WIT dan maksimal 60 hari sesuai batas Core. Belum diuji dengan perangkat di luar zona Indonesia.

## Identitas dan profil, 16 Desember 2026

Hapus nomor rekam medis acak, penggantian nomor BPJS dengan NIK, pilihan jenis kelamin bawaan pasien dan duplikasi nama belakang. Data identitas berasal dari GET /identity/verification/me. Formulir pasien mengirim kontak tanpa menulis ulang data identitas. Hapus tombol foto yang hanya menampilkan pemberitahuan. Tidak ada pemilih gambar native yang terpasang. Profil praktisi tidak lagi mengirim bio dan specialties ke DTO yang tidak menerima kedua field tersebut.
