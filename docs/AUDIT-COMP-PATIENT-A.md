# Fase 0 • AUD-04 dan AUD-10 • Komponen pasien A

Pembacaan manual lengkap di tarisrizki pada 14 Desember 2026. Cakupan 38 file dan 5.290 baris, termasuk lima index. Jalur relatif terhadap mobile. Sidik adalah 12 karakter pertama SHA-256. Keputusan merupakan rekomendasi. Bukti berasal dari kode lokal. Kondisi yang bergantung pada data atau pemanggil belum direproduksi melalui Expo.

| Berkas | Baris | Sidik | Keputusan | Fungsi |
|---|---:|---|---|---|
| src/components/patient/chat/ChatAssessmentPromptCard.tsx | 63 | 4f27423c6aa5 | Perbaiki | Undangan asesmen dan status pengisian |
| src/components/patient/chat/ChatHeaderBar.tsx | 111 | f358d19fb14e | Perbaiki | Identitas praktisi dan kontrol panggilan |
| src/components/patient/chat/ChatInputBar.tsx | 112 | a58219202943 | Perbaiki | Draf pesan dan tindakan kirim |
| src/components/patient/chat/ChatMessageBubble.tsx | 58 | 32bfdb734800 | Perbaiki | Isi pesan, pengirim dan status kirim |
| src/components/patient/chat/ConsultationResultView.tsx | 158 | cff18fb250c2 | Perbaiki | Saran hasil konsultasi dan akses tindak lanjut |
| src/components/patient/chat/InSessionAssessmentModal.tsx | 230 | 7610018c2eb4 | Perbaiki | Pertanyaan, jawaban dan pengiriman asesmen |
| src/components/patient/chat/SessionCompletedView.tsx | 137 | b327f4be899c | Perbaiki | Transisi dari akhir sesi ke hasil |
| src/components/patient/chat/SessionOvertimeSheet.tsx | 221 | af9ffcdd9795 | Perbaiki | Perpanjangan sesi dan pilihan keluar |
| src/components/patient/chat/index.ts | 8 | 7a0c027af9a1 | Pertahankan | Ekspor komponen chat |
| src/components/patient/follow-ups/FollowUpConfirmedView.tsx | 161 | baafdf0c2499 | Perbaiki | Ringkasan jadwal terkonfirmasi dan bagikan |
| src/components/patient/follow-ups/FollowUpRecommendationView.tsx | 187 | 15483a04cc25 | Perbaiki | Rekomendasi sesi lanjutan |
| src/components/patient/follow-ups/FollowUpSchedulePickerView.tsx | 319 | 30abe5979427 | Perbaiki | Pilihan hari dan slot sesi |
| src/components/patient/follow-ups/index.ts | 3 | 1c83148668be | Pertahankan | Ekspor komponen follow-ups |
| src/components/patient/history/RefundRequestView.tsx | 163 | 999de3bf3607 | Perbaiki | Alasan dan rincian pengajuan refund |
| src/components/patient/history/RefundStatusView.tsx | 169 | 3814a2d2d577 | Perbaiki | Ringkasan dan tahapan refund |
| src/components/patient/history/SessionDetailView.tsx | 210 | d8b21f7dc686 | Perbaiki | Detail, hasil dan tindakan per sesi |
| src/components/patient/history/SessionListView.tsx | 284 | 23256caf4263 | Perbaiki | Daftar dan filter riwayat |
| src/components/patient/history/UpcomingScheduleView.tsx | 204 | 631c2389374f | Perbaiki | Agenda dan pembayaran tertunda |
| src/components/patient/history/index.ts | 5 | faec9d174a27 | Pertahankan | Ekspor komponen history |
| src/components/patient/payment/PaymentCountdownTimer.tsx | 74 | 48a5428544e5 | Perbaiki | Hitung mundur pembayaran |
| src/components/patient/payment/PaymentExpiredView.tsx | 102 | 5495cef28153 | Perbaiki | Pilihan setelah pembayaran kedaluwarsa |
| src/components/patient/payment/PaymentFailedView.tsx | 116 | 7daef013df45 | Perbaiki | Pilihan setelah pembayaran gagal |
| src/components/patient/payment/PaymentInstructionEwallet.tsx | 196 | aeee4c41f6a0 | Perbaiki | Instruksi membuka dompet digital |
| src/components/patient/payment/PaymentInstructionEwalletSelect.tsx | 202 | 31527f93cd9f | Perbaiki | Pilihan penyedia dompet digital |
| src/components/patient/payment/PaymentInstructionQRIS.tsx | 296 | e15b23fd627b | Perbaiki | Tampilan QR dan aksi penyimpanan |
| src/components/patient/payment/PaymentInstructionVA.tsx | 320 | 0a408133c085 | Perbaiki | Nomor rekening virtual dan cara transfer |
| src/components/patient/payment/PaymentInvoiceView.tsx | 277 | 3b551d55070c | Perbaiki | Bukti transaksi dan akses sesi |
| src/components/patient/payment/PaymentMethodSelector.tsx | 180 | 3ef76f2e6242 | Perbaiki | Katalog metode dan penguncian kanal |
| src/components/patient/payment/PaymentOrderSummaryCard.tsx | 95 | 7940d39598e8 | Perbaiki | Rincian tagihan dan praktisi |
| src/components/patient/payment/PaymentPromoCodeInput.tsx | 90 | d06f97dd99a7 | Perbaiki | Penerapan dan penghapusan promo |
| src/components/patient/payment/PaymentStatusChecking.tsx | 165 | dc24bb39e2c2 | Perbaiki | Progres dan pemeriksaan status |
| src/components/patient/payment/index.ts | 12 | b996bef4809e | Pertahankan | Ekspor komponen payment |
| src/components/patient/referral/CareTeamModal.tsx | 91 | b81f73ace5b3 | Perbaiki | Informasi pendamping administrasi |
| src/components/patient/referral/ReferralBannerAlert.tsx | 29 | d19d0740ec8d | Perbaiki | Pemberitahuan rekomendasi rujukan |
| src/components/patient/referral/ReferralFaqAccordion.tsx | 91 | ab2c977e76d1 | Perbaiki | Panduan menggunakan rujukan |
| src/components/patient/referral/ReferralHospitalCard.tsx | 109 | 983977b2520c | Perbaiki | Tujuan, nomor dan masa berlaku surat |
| src/components/patient/referral/ReferralSatuSehatCard.tsx | 37 | ebede6c4b657 | Perbaiki | Status integrasi BPJS dan SatuSehat |
| src/components/patient/referral/index.ts | 5 | adb0a0e42388 | Pertahankan | Ekspor komponen referral |

## Bukti dan dampak

Nama komponen merujuk berkas TSX di tabel. Nama layar merujuk app/(patient)/patient. P0 menandai risiko prioritas uji alur utama. Temuan lain masuk P1.

### Chat

- ChatAssessmentPromptCard 15–25, 39–44 menampilkan tersimpan berdasarkan isCompleted, peran psikolog dan estimasi dua menit tetap. chat-room 449–468 dapat menandai selesai tanpa ID. Pengisian lokal berisiko dianggap tersimpan.
- ChatHeaderBar 59–76, 82–106 mengasumsikan sesi berjalan saat status kosong dan menampilkan dua kontrol panggilan. chat-room 275–315 mengarahkan keduanya ke VIDEO_CALL. Pengguna tidak mendapat dua fungsi yang dijanjikan.
- **P0** ChatInputBar 7, 24–36, 46–53 menyimpan teks pada Map tingkat modul tanpa pembersihan saat keluar akun. Kunci pasien berbasis ruang. Nilai awal hanya dibaca saat komponen dipasang. Jika ruang berubah tanpa pemasangan ulang, teks lama dapat terkirim ke ruang baru. Uji pergantian ruang dan akun sebelum pengiriman.
- ChatMessageBubble 19–34, 53–54 memakai label Terkirim tanpa status eksplisit. Pengguna bisa mengira pesan sudah diterima server.
- ConsultationResultView 16–38, 88–133 mengaktifkan tindak lanjut secara bawaan dengan fungsi tombol opsional. session-summary membatasi tampilan dengan matchingFollowUp. Belum ada tindakan membuka resep atau rujukan dari sini.
- **P0** InSessionAssessmentModal 33–58, 62–94 memakai tiga pertanyaan contoh saat pertanyaan belum tersedia, membaca elemen yang tidak ada jika daftar kosong dan hanya mengatur ulang indeks. Jawaban asesmen sebelumnya bisa terbawa. Hasil kirim selain false dianggap sukses, termasuk undefined. Uji pemuatan lambat, daftar kosong dan dua asesmen berurutan.
- SessionCompletedView 31–33, 58–92 membedakan hasil siap dan tertunda, tetapi menjanjikan notifikasi dan rencana perawatan. Pasien bisa menunggu fitur yang belum tersedia.
- SessionOvertimeSheet 33–50, 170–202 memakai waktu awal 05:00 dan biaya kosong bila data tidak masuk. Persetujuan tidak menjadi syarat tombol di komponen. Aksi mengakhiri sesi membuka dialog keluar di chat-room 489–504 sehingga pasien dapat salah memahami kewenangannya.

### Tindak lanjut

- FollowUpConfirmedView 29–33, 60–101, 121–125 menggunakan tanda kosong dalam batas penjadwalan ulang dan biaya. follow-ups 213–244 tidak memasok seluruh nilai itu. Pasien tidak tahu tenggat perubahan jadwal.
- FollowUpRecommendationView 29–35, 74, 104, 150 menyediakan durasi 50 menit, media dan alasan klinis bawaan. Layar saat ini mengganti sejumlah nilai tetapi label psikolog tetap. Data yang hilang berisiko digantikan rekomendasi yang tidak berasal dari praktisi.
- **P0** FollowUpSchedulePickerView 46–89 membuat lima hari secara lokal dan menampilkan jam WIB terpisah dari tanggal. follow-ups 67–70 memakai hari awal UTC. Uji sebelum pukul 07.00 WIB dan slot lintas tengah malam. Baris 94–115, 240–245, 271–299 memilih opsi pertama otomatis dan memakai label jam sebagai identitas. Dua slot berlabel sama sulit dibedakan. Instruksi bayar juga tampil saat menjadwalkan ulang.

### Riwayat dan refund

- RefundRequestView 13–30, 114–145 memilih alasan pertama dan menerima rincian kosong di komponen. Tanpa ringkasan transaksi, pengguna sulit memeriksa pilihan sebelum mengajukan.
- RefundStatusView 6–22, 60–66, 87–126 selalu menampilkan peninjauan dan waktu 1x24 jam. refunds 139–154 mengirim nomor, tanggal dan nominal tanpa status. Perubahan keputusan tidak tercermin di tampilan.
- SessionDetailView 108–114 mengelompokkan pembatalan sebagai menunggu. Baris 149–155, 162–205 menampilkan aksi hasil, jadwal dan refund tanpa menyesuaikan seluruh syarat, serta teks internal tentang tombol cari ulang. Pasien dapat memilih tindakan yang tidak tersedia.
- **P0** SessionListView 253 menyimpulkan hasil tersedia saat followUpAvailable bernilai salah tanpa memeriksa publikasi. Uji sesi selesai dengan hasil tertunda dan tanpa tindak lanjut. Baris 148–157, 175–184, 206–213 juga memakai keberadaan nama untuk membedakan pencarian dan pembayaran sehingga label dapat keliru ketika profil belum dimuat.
- **P0** UpcomingScheduleView 39–40 mengambil elemen pertama dari masing-masing kelompok. Jika ada beberapa tagihan, penahanan slot dengan tenggat terdekat bisa tersembunyi. Baris 80, 94–116, 142 menawarkan perubahan jadwal termasuk saat aktif dan memakai kebijakan tetap.

### Pembayaran

- PaymentCountdownTimer 13, 25–44 mengurangi detik per interval. Setelah aplikasi tertidur waktu tersisa dapat lebih panjang dari masa berlaku sebenarnya.
- PaymentExpiredView 43–52, 57–95 membahas QR dan dompet tanpa VA serta menawarkan pembayaran baru. Pastikan status transaksi lama diperiksa sebelum pengguna membayar lagi.
- **P0** PaymentFailedView 48–63 menyatakan saldo tidak terpotong. Gangguan koneksi pada payment-regular 323–349 tidak membuktikan itu. Pengguna dapat membayar ulang. Baris 82–96 juga menyediakan aksi simulasi bersyarat yang perlu dilepas bersama pemanggilnya.
- PaymentInstructionEwallet 32–37, 100–110, 150, 166 memakai nominal bawaan 151500 dan menyatakan pembayaran sudah dibuat meski instruksi belum siap. Tombol yang dinonaktifkan tidak mengoreksi pesan tersebut.
- PaymentInstructionEwalletSelect 25–52 menetapkan ShopeePay, DANA dan nominal 151500. Jika dipakai tanpa data aktual, pilihan bisa berbeda dari katalog.
- PaymentInstructionQRIS 35 memakai nominal bawaan 151050. Baris 69–80, 178–198, 244 memberi konfirmasi simpan setelah memanggil berbagi teks atau tautan. Membatalkan berbagi pun bisa terlihat sukses. Baris 250 menjanjikan pembaruan otomatis sementara payment-regular 640–643 membatasi pemeriksaan berkala pada mode pemeriksaan.
- PaymentInstructionVA 60–73, 116–141, 155–176 memanggil Share.share untuk dua aksi salin lalu langsung memberi konfirmasi. Nomor atau jumlah belum tentu ada di papan klip.
- PaymentInvoiceView 24, 57–69, 221–241 juga memakai berbagi untuk salin. EXPIRED yang disebut di tipe tidak cocok dengan EXPIRE sehingga tampil Menunggu bila diteruskan apa adanya.
- PaymentMethodSelector 107–125 dapat membandingkan dua nilai kosong sebagai cocok bila kode kanal dan pilihan tidak ada. Dua callback dipanggil saat keduanya diberikan, satu memakai as any. Pilihan dapat terlihat aktif sebelum dipilih atau diproses dua kali.
- PaymentOrderSummaryCard 16–25, 85–88 mengasumsikan psikolog terverifikasi dan menghitung total pengganti jika nilai hilang. Nilai nol ditampilkan sama dengan data kosong. Pasien sulit memeriksa tagihan gratis.
- PaymentPromoCodeInput 31–35, 49–63 membiarkan Hapus aktif saat disabled atau tanpa callback. Promo yang dikendalikan induk bisa tetap tampil setelah ditekan.
- PaymentStatusChecking 33–44, 81–126, 138–143 menjalankan animasi dan tahapan statis meski isChecking salah. Tahap terakhir selalu sesi siap dimulai, tidak menjelaskan konfirmasi jadwal lanjutan.

### Rujukan

- CareTeamModal 49–54, 60–84 hanya menampilkan alamat email sebagai teks dan tombol tutup. Ikon telepon tidak menyediakan cara menghubungi bantuan langsung.
- **P0** ReferralBannerAlert 10–13 mengatribusikan rekomendasi ke praktisi secara bawaan. referral 92–105 menampilkan pemberitahuan juga saat ID konsultasi tidak ada. Pengguna dapat mengira telah menerima rekomendasi.
- ReferralFaqAccordion 42–43, 62–64, 83–84 memberikan instruksi psikiatri, BPJS dan pendampingan tanpa data fasilitas atau jenis pembiayaan. referral 142 selalu menampilkannya, termasuk saat surat belum tersedia.
- **P0** ReferralHospitalCard 13–29, 40–51 selalu memberi label Aktif. referral 105–110 tetap merender kartu tanpa status atau masa berlaku. Uji tanpa ID, saat menunggu validasi dan setelah kedaluwarsa agar surat yang belum sah tidak tampak siap digunakan.
- ReferralSatuSehatCard 11–14, 23–33 mengklaim koneksi P-Care / V-Claim secara bawaan dan menampilkan ikon QR statis. referral 140 tidak mengirim status. Koneksi tidak dapat dibuktikan dari data layar.

### Ekspor

chat/index.ts 1–8, follow-ups/index.ts 1–3, history/index.ts 1–5, payment/index.ts 1–12 dan referral/index.ts 1–5 hanya mengekspor ulang komponen. Pertahankan selama pemanggil masih bergantung pada jalur folder. Audit ulang setelah migrasi impor langsung untuk menghindari putusnya resolusi modul.
