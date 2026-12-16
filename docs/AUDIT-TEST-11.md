# Fase 0 • AUD-08 • Suite 11–20

Pembacaan manual lengkap pada tarisrizki. Jalur relatif terhadap mobile. Sidik memakai 12 karakter pertama SHA-256. Jumlah kasus dihitung dari deklarasi it dan tiga variasi it.each di suite 19. Jest tidak dijalankan ulang. Keputusan adalah usulan migrasi, tanpa penghapusan tes.

| Berkas | Baris | Sidik | Keputusan | Fungsi |
|---|---:|---|---|---|
| __tests__/11-auth-flow-and-password-reset.test.ts | 293 | 0f1f6d489b6f | Tulis ulang | OTP, pendaftaran, sandi dan navigasi (22 kasus) |
| __tests__/12-triage-intake-and-review-flow.test.ts | 228 | 136492d0266d | Tulis ulang | Triase, tinjauan dan jalur bantuan (8 kasus) |
| __tests__/13-payment-and-invoice-flow.test.ts | 203 | 25193b7bc11d | Tulis ulang | Metode bayar, instruksi dan invoice (13 kasus) |
| __tests__/14-consultation-chat-and-in-session-assessment.test.ts | 217 | 5416047c9995 | Tulis ulang | Chat, asesmen, overtime dan hasil (13 kasus) |
| __tests__/15-follow-up-care-plan-and-schedule.test.ts | 149 | 18a36f83275e | Tulis ulang | Pemilihan jadwal dan rekomendasi (11 kasus) |
| __tests__/16-session-history-schedule-and-refund-flow.test.ts | 228 | 34dc823869ec | Tulis ulang | Riwayat, penjadwalan ulang dan refund (28 kasus) |
| __tests__/17-community-feed-and-interactive-discussion-flow.test.ts | 294 | f26835e10d4f | Tulis ulang | Feed, posting, balasan dan bantuan (36 kasus) |
| __tests__/18-self-screening-and-mood-tracking-flow.test.ts | 144 | 44ed5309bfa6 | Tulis ulang | Katalog, pengisian dan hasil skrining (16 kasus) |
| __tests__/19-notifications-and-help-center-flow.test.ts | 141 | 35c71f94a2d9 | Tulis ulang | Notifikasi, preferensi dan pusat bantuan (12 kasus) |
| __tests__/20-patient-account-and-security-flow.test.ts | 220 | 21516653b503 | Tulis ulang | Profil, verifikasi identitas dan pengaturan akun (18 kasus) |

## Penilaian 177 kasus

Delapan suite 13–20 membaca kode sumber. Tidak satu pun dari sepuluh suite merender layar. Pada suite 13, dua kasus menjalankan utilitas produksi secara langsung. Suite 11 dan 12 sebagian besar memeriksa logika yang didefinisikan sendiri oleh tes. Pemeriksaan nama rute atau keberadaan berkas berguna jika dipisahkan sebagai pemeriksaan struktur. Pencarian text-xs dan size=xs tidak mengukur ukuran teks yang dirender. Usulan pengganti di bawah perlu diuji dengan komponen asli, data tiruan sesuai kontrak dan transport lokal terisolasi.

Nomor baris tanpa nama berkas menunjuk suite terkait. Nama layar pasien mengacu pada app/(patient)/patient dan nama komponen pasien mengacu pada src/components/patient.

### 11 • Autentikasi

Baris 5–10 hanya memeriksa keberadaan empat fungsi. Baris 12–156 mendefinisikan ulang OTP, tempel, fokus, surel dan nama pengguna. Baris 158–208 menerima sandi berisi delapan angka, sedangkan app/(auth)/reset-password.tsx 181 dan register.tsx 70 menggunakan src/utils/validation.ts 7–25 dengan syarat tambahan. Baris 210–291 membuat objek navigasi sendiri. Kesalahan validasi, tombol persetujuan atau arah setelah login dapat lolos. Pertahankan pemeriksaan konstanta rute terpisah. Uji input OTP asli, perpindahan fokus, penolakan formulir, permintaan reset, kesalahan server dan tujuan pascalogin per peran.

### 12 • Triase

Baris 4–74 dan 110–169 menguji lima pertanyaan dan aturan tingkat risiko lokal buatan tes. Baris 76–107 serta 172–228 memeriksa daftar, perpindahan, payload dan kontak yang dibuat di tes. triage.tsx 125–129, 307–336 memuat formulir PHQ9 untuk akun masuk dan mengirim jawaban numerik. src/api/triage.service.ts 34–55 menyusun ulang permintaan tanpa skor dan tanda risiko buatan klien. Tes bisa lulus saat jawaban hilang atau tiket salah. Uji ubah jawaban, pengiriman satu kali, pemakaian kembali kunci saat gagal, bantuan berdasarkan hasil server dan navigasi memakai ID triase yang sama. Bedakan tes mandiri dari permintaan konsultasi.

### 13 • Pembayaran

Baris 20–46 memanggil helper rute dan URL nyata. Pertahankan kasus relevan setelah memastikan layar memanggil helper tersebut. payment-regular.tsx 125, 150 memakai status tamu untuk simulasi, sehingga pemeriksaan mode pengembangan tidak membuktikan alur layar. Baris 48–178 mencari label. Misalnya cek Salin Nomor Invoice tetap dapat lolos saat payment/PaymentInvoiceView.tsx 57–64 membuka dialog berbagi. Baris 180–201 hanya memeriksa kelas. Uji katalog kosong, klik ganda, batal berbagi, status tertunda saat kembali dari Duitku, respons hilang, nominal dan kecocokan ID invoice sebelum masuk sesi.

### 14 • Chat dan hasil pasien

Baris 22–98 mengunci nama berkas serta keberadaan panggilan meski tindakan itu direncanakan disembunyikan. Baris 101–150 mengharuskan opsi tetap dan waktu 05:00 tanpa menjalankan timer atau pengiriman. Baris 152–196 mencari dua status, nama hook dan ekspresi pencocokan sesi. Baris 198–216 memeriksa gaya. chat/InSessionAssessmentModal.tsx 33–94 memiliki pertanyaan bawaan dan status pengiriman yang tidak diuji. Uji join gagal, retry, izin kirim, sesi selesai, keluar tanpa finish, dua asesmen berurutan, transisi menunggu ke hasil dan dua sesi dengan saran berbeda. Pastikan catatan pribadi tidak muncul pada hasil yang dirender.

### 15 • Jadwal lanjutan

Baris 14–94 mencari label dan nama callback. Tes kalender 64–70 memeriksa teks Bagikan jadwal. Baris 96–148 hanya memeriksa isi rute, layout dan gaya. Tidak ada pemesanan. src/features/follow-up/contracts.ts 6–34 membedakan BOOKED dan CONFIRMED serta mensyaratkan ID konsultasi baru, ID tagihan dan tenggat. Uji pilihan slot lintas tanggal, rekomendasi di luar masa berlaku, konflik, booking sementara, pembayaran tagihan lanjutan, pelepasan dan konfirmasi dari server. Pastikan ID asal tidak dipakai membayar sesi baru.

### 16 • Riwayat dan refund

Baris 10–80 mewajibkan label Hasil tersedia, rencana perawatan dan teks internal. history/SessionListView.tsx 253 dapat menampilkan label itu saat tindak lanjut tidak tersedia meskipun publikasi belum dikonfirmasi. Baris 82–118 mengunci kebijakan waktu statis. Baris 120–205 memeriksa alasan dan tahapan refund tanpa mengirim formulir. refunds.tsx 97–101 hanya mengirim ID pembayaran dan kunci percobaan. Baris 207–227 sebatas gaya. Uji filter, sesi dibatalkan, hasil tertunda, dua tagihan, perubahan jadwal, pengajuan ganda, status akhir dan jumlah nol dibanding jumlah belum tersedia.

### 17 • Komunitas

Baris 24–115 mencari gaya, teks kepemilikan dan batas balasan. Baris 117–221 memeriksa label kesalahan, ubah dan hapus. Baris 223–281 mengunci teks bantuan termasuk arahan internal verifikasi. Baris 283–293 sebatas typeof fungsi. community.tsx 68–70 menggunakan query dan mutasi yang tidak dijalankan suite ini. Postingan gagal dapat kehilangan isian tanpa membuat tes gagal. Uji dua penulis, pembatasan aksi, validasi input, simpan gagal dan coba lagi, pembatalan hapus, balasan, daftar kosong, serta akses bantuan tanpa menghubungi layanan eksternal.

### 18 • Skrining mandiri

Baris 21–107 mencari gaya, nama instrumen, pilihan tetap dan klaim autosave tanpa menguji pemulihan. Baris 109–143 memeriksa teks hasil serta tiga fungsi termasuk dryRunScore. self-screening.tsx 80–81, 170–210 menggunakan mutasi asesmen personal serta skor lokal untuk tamu atau hasil tidak lengkap. Tes dapat lolos ketika skor lokal menggantikan data server. Uji instrumen dan opsi dinamis, akses tamu, pemulihan setelah kirim gagal, hasil tanpa skor, riwayat dan tidak adanya permintaan triase pada tes mandiri.

### 19 • Notifikasi dan bantuan

Baris 16–79 memeriksa ekspor, teks dan baris kode pengunci sakelar. notifications.tsx 42–47 menandai daftar tidak tersedia di luar mode tamu dan menyediakan akses pengaturan hanya untuk tamu. Seluruh pemeriksaan itu bisa lolos ketika pasien masuk tidak dapat mengatur preferensi. Baris 81–140 memeriksa FAQ, gaya dan file rute. Pertahankan keberadaan rute dalam audit navigasi. Uji status masuk, jumlah belum dibaca, tandai dibaca, preferensi wajib, pemulihan saat simpan gagal, pencarian bantuan dan tujuan tombol kontak.

### 20 • Profil dan akun

Baris 27–70 menguji fragmen editable. Baris 72–186 mengunci teks keamanan, perubahan sandi dan penghapusan. existsSync pada 33–35, 78–80, 116–118 dan 154–156 tidak membuktikan ketiadaan kode mati. Baris 188–219 hanya memeriksa rute dan referensi. security.tsx 121–163 menjalankan pembaruan sandi dan menerima parameter konfirmasi penghapusan yang tidak diteruskan ke layanan. Cocokkan alur konfirmasi dengan kontrak. Uji profil terverifikasi, penyimpanan gagal, sandi tidak cocok, batal dan penolakan penghapusan melalui mock lokal, lalu pembersihan data ketika akun berganti. Pisahkan pemeriksaan struktur navigasi.
