# Fase 0 • AUD-05 • Pembayaran, matching dan asesmen

Pembacaan manual lengkap pada branch tarisrizki. Jalur relatif terhadap mobile. Sidik memuat 12 karakter pertama SHA-256. Kontrak di bawah menggambarkan permintaan dan respons menurut mobile. Belum diuji melalui Expo atau dicocokkan dengan respons staging. Semua keputusan masih usulan.

| Berkas | Baris | Sidik | Keputusan | Fungsi |
|---|---:|---|---|---|
| src/api/followup.service.ts | 61 | 65fdf5dde38e | Perbaiki | Rekomendasi, slot, pemesanan dan pelepasan |
| src/api/matching.service.ts | 359 | fdc2229aa26a | Perbaiki | Antrean, penawaran, klaim dan konteks sesi |
| src/api/payment.service.ts | 1043 | c0509aa7c934 | Perbaiki dan pisahkan | Katalog, tagihan, transaksi, BPJS, invoice dan rating |
| src/api/payout.service.ts | 219 | 45f952fcad12 | Perbaiki | Rekening, pajak, pendapatan dan laporan praktisi |
| src/api/psychometrics.service.ts | 332 | 3b09b6a5c014 | Perbaiki | Instrumen, penilaian dan asesmen personal |
| src/api/refund.service.ts | 181 | 051d7d9040dc | Perbaiki | Pengajuan, tujuan dan status refund |
| src/api/triage.service.ts | 178 | e9aef58adccb | Perbaiki | Pengiriman triase, antrean dan riwayat |
| src/features/follow-up/contracts.ts | 69 | b24648ea0638 | Perbaiki | Validasi rekomendasi, booking dan konversi zona waktu |

## Bukti dan dampak

Nomor baris merujuk versi pada tabel. Rujukan layar berada di app/(patient)/patient. P0 menandai risiko prioritas uji alur utama, bukan hasil reproduksi di staging.

### payment.service.ts

- **P0 • 21–31, 61–121, 128–190, 193–235, 687–698, 1001–1006.** GET /payments/methods?amount&currency memvalidasi biaya, ketersediaan dan verifikasi penyedia. Jika grup belum ada atau kosong, checkout.tsx 149–163 memakai GET /payments/channels. Konversi menetapkan semua kanal tersedia dan terverifikasi, biaya 1.050, 1.500 atau 4.000 rupiah, selalu dibayar pasien. Katalog kosong dapat membuka pilihan yang belum dikonfirmasi. Uji ketika katalog lambat, kosong dan gagal.
- **P0 • 237–303, 650–681, 704–751, 786–809.** GET /consultations/{id}/billing-orders/current dan POST /consultations/{id}/billing-orders membentuk konteks dari respons tanpa membandingkan consultationId dengan ID permintaan. Respons B atas permintaan A masuk cache A. Periksa juga orderType pada pembuatan. Kedua jalur baca sudah membatasi umur cache lima detik dan respons kosong atau 404 menghapus entri. Uji respons lama yang tiba setelah refresh.
- 403–443, 757–780, 796–802. Kunci pembuatan tagihan mencakup sesi, jenis, durasi, pembayar, praktisi, level, promo dan kanal. Pemanggil memasok kunci di badan permintaan. POST /consultations/{id}/billing-orders/preview menerima INITIAL, EXTENSION atau FOLLOW_UP. Respons selain objek menjadi objek kosong sehingga data biaya yang hilang bisa tampak sebagai preview berhasil.
- **P0 • 326–376, 476–535, 539–595.** POST /payments menerima respons penuh atau instruksi VA, QRIS atau dompet. Jika instruksi tidak menyertakan ID transaksi, parser menggunakan ID tagihan dan jika jumlah hilang memakai nol. payment-regular.tsx 538 dan 572 mendahulukan ID tersebut dibanding ID dari tagihan terbaru. Pemeriksaan berikutnya dapat meminta transaksi yang salah. Pisahkan instruksi dari data transaksi dan pulihkan ID resmi sebelum memeriksa status. Tautan saat ini cukup berupa teks tak kosong di adapter.
- **P0 • 386–396, 486–514, 627–648, 814–853.** GET /payments/{id} dan POST /payments/{id}/sync memakai parser yang sama. contextId berbeda ditolak bila ada, tetapi jika kosong karena kolom tidak dikirim, nilai permintaan disalin. ID respons tidak dicocokkan dengan ID transaksi yang diminta. isPaymentSettled dapat menerima respons SUCCESS dari transaksi lain tanpa contextId karena SETTLEMENT diturunkan dari SUCCESS dan jumlah cukup bernilai hingga. Uji dua transaksi pada sesi yang sama.
- **P0 • 858–879.** POST /payments mewajibkan konteks dari adapter serta mengirim metode, kanal, konteks dan metadata opsional. Tidak terlihat kunci idempotensi transaksi pada fungsi ini. Kunci billing order terpisah. Pastikan perilaku server saat respons hilang sebelum mengulang transaksi. Belum ada bukti transaksi ganda.
- 398–401, 885–953. POST /billing-orders/{id}/bpjs/eligibility mengembalikan accepted dan UNKNOWN setelah respons tanpa isi. Pertahankan pemisahan ini dari status lunas. POST /bpjs/bridging/eligibility, GET /bpjs/bridging/referrals/{nomor} dan POST /billing-orders/{id}/bpjs/submit melewatkan hasil mentah. Pemanggil tidak mendapat jaminan bentuk status.
- 597–625, 958–979. POST /consultations/{id}/feedback memeriksa kesamaan ID sesi dan rentang bintang 1–5, masih menerima pecahan. Pertahankan pemeriksaan ID saat memisahkan rating. Konfirmasi format bintang dengan kontrak.
- 982–998, 1009–1042. GET /pricing/public mengubah respons nonlarik menjadi daftar kosong. GET /payments/{id}/invoice melewatkan hasil dengan as any tanpa pemeriksaan paymentId. Bukti transaksi dapat tertukar jika respons tidak sesuai. POST /payments/{id}/cancel mengirim reason dan mengembalikan data mentah sehingga pembatalan harus diperiksa ulang.

### matching.service.ts

- 13–38, 263–273. GET /matching-requests/waiting-room/me mengubah menit antrean menjadi detik. Data memuat matchingRequestId tanpa triageId. Ruang tunggu sendiri tidak membuktikan tiket berasal dari triase baru.
- **P0 • 46–61, 100–181, 184–232, 276–308, 344–358.** GET /matching-requests/{id} dan POST dengan akhiran /claim atau /cancel memeriksa ID tiket dan konflik ID konsultasi. Jika pasien atau praktisi pada konsultasi bertentangan, konteks aktif tidak dibentuk tetapi consultationId tingkat atas tetap diteruskan. Saat practitionerId dan assignedPractitionerId berbeda, pemeriksaan memprioritaskan yang pertama sedangkan DTO memakai yang kedua. roomId luar tidak dibandingkan dengan roomId di dalam. Uji konflik ini sebelum memakai ID untuk navigasi. Satu ID mentah tidak cukup sebagai konfirmasi alokasi.
- 234–260, 311–341. GET /matching-requests/offers/me menganggap respons selain larik sebagai antrean kosong. GET /matching-requests/{id}/brief mengganti data yang hilang dengan objek kosong dan label ANONYMIZED. Praktisi sulit membedakan kegagalan pemuatan dari tidak adanya kasus.

### followup.service.ts dan src/features/follow-up/contracts.ts

- Layanan 15–18 dan kontrak 6–34. GET /follow-ups/me menerima larik langsung atau di data. ID asal dan ID lanjutan dipisahkan. Tujuh status termasuk BOOKED dan CONFIRMED tetap berbeda. canSchedule memerlukan ISSUED, tanpa peninjauan admin, sejak validFrom hingga sebelum validUntil. Skema masih menerima BOOKED tanpa consultationId maupun holdExpiresAt sehingga pemulihan pembayaran perlu menangani data tak lengkap.
- Layanan 20–32 dan kontrak 36–69. GET /follow-ups/{id}/slots atau /practitioner/{id}/schedules memakai date. Hari bawaan berasal dari UTC sehingga bisa tertinggal sehari di WIB. Parser memeriksa tanggal, memakai zona server, menyaring slot tersedia dan membuat ID dari waktu mulai UTC. Waktu akhir memakai tanggal sama tanpa pemeriksaan urutan. Slot 23.30–00.30 menghasilkan waktu akhir lebih awal. Pastikan kedua endpoint memberi struktur identik sebelum berbagi parser.
- Layanan 34–60 dan kontrak 23–27. POST /follow-ups/{id}/book mengirim slotStart dengan zona dan kunci berbasis waktu absolut. Wajib ada consultationId, billingOrderId dan holdExpiresAt. POST /follow-ups/{id}/release memakai kunci berisi ID rekomendasi dan sesi serta mengabaikan badan respons. Kunci pelepasan sudah ada. Refresh diperlukan untuk melihat perubahan status. Uji booking yang tenggatnya sudah lewat saat respons tiba.

### triage.service.ts

- 9–63, 83–101. POST /triage membatasi instrumen ke PHQ_9 dan memvalidasi konteks, namun answers menerima objek kosong atau nilai sembarang. Kunci acak dibuat ulang jika pemanggil tidak mengirim kunci. triage.tsx 336 sudah meneruskan kunci percobaan. Pertahankan kunci yang sama saat mencoba lagi setelah gangguan.
- 65–80, 104–137. GET /triage/me/latest, /triage/me/history, /triage/{id} dan /triage/queue memvalidasi hasil. Hanya detail membandingkan ID yang diminta. Hasil terbaru tidak boleh langsung menggantikan tiket yang sedang dibuka.
- **P0 • 140–178.** GET /consultations/{id}/triage-history hanya memproyeksikan ringkasan. Skor hilang menjadi nol dan Boolean mengubah teks false menjadi benar, sementara kolom hilang menjadi salah. Ringkasan dapat memberi sinyal klinis keliru saat bentuk respons berubah.

### psychometrics.service.ts

- 49–97, 206–259. GET /psychometrics/types dan /psychometrics/types/{kode}/form menormalkan alias instrumen. Saat data tidak lengkap muncul versi 1, jumlah bawaan, ID pertanyaan berdasarkan urutan dan nilai opsi nol. Formulir bisa mengirim kunci jawaban yang tidak dikenal server. Pertahankan kode dan versi dari formulir resmi.
- **P0 • 110–184.** Ketika severity memiliki beberapa dimensi, kode mengambil depresi terlebih dahulu lalu kecemasan atau stres. Label umum dapat berasal dari nilai lain. Ringkasan tunggal berisiko menyembunyikan perbedaan antardimensi. hasRedFlags juga dikonversi melalui Boolean tanpa memeriksa tipe.
- 186–203, 261–305. POST /psychometrics/score/dry-run hanya melakukan cast. GET /patient/me/assessments dan detail /{id} memetakan status tak dikenal ke DRAFT dan menerima ID kosong. Detail tidak memeriksa ID respons. Pengguna berisiko ditawarkan melanjutkan asesmen yang statusnya belum diketahui.
- 307–332. POST /patient/me/assessments lalu POST /patient/me/assessments/{id}/answers tidak memanggil triase. Pertahankan pemisahan ini. Jika tahap kedua gagal, memanggil ulang fungsi membuat permintaan mulai baru tanpa melanjutkan ID pertama. Uji pemulihan tanpa draf ganda dan verifikasi status selesai sebelum menampilkan hasil.

### refund.service.ts

- 11–85, 162–180. GET /refunds dan /refunds/{id} memakai schemaVersion 1. Quote yang belum ada dipetakan ke nol IDR dan status menerima string bebas. Detail tidak mencocokkan ID respons. refunds.tsx 139–154 tidak meneruskan status ke komponen. Jumlah belum diketahui, nilai nol dan keputusan final perlu dibedakan.
- 87–115, 134–144. GET /refunds/destinations ditandai khusus admin dalam komentar layanan. Transformasi bentuk kedua tidak membawa maximum. Jangan jadikan daftar ini ketergantungan layar pasien tanpa konfirmasi kontrak.
- 117–124, 149–157. POST /refunds hanya mengirim paymentId sepanjang 26 karakter dan idempotencyKey. Alasan dan rincian bukan bagian dari permintaan ini. refunds.tsx 97–101 membuat kunci baru setiap percobaan. Uji koneksi hilang setelah penerimaan sebelum menyimpulkan pengajuan gagal.
- 126–132. Penyembunyian nomor identik dengan payout.service.ts 99–105. Gunakan satu fungsi bersama setelah tes nilai kosong dan empat digit tersedia.

### payout.service.ts

- 9–32, 112–133. GET dan PUT /payout/bank-account/me memvalidasi enam status. Nomor, nama dan bank bersifat opsional untuk semua status. Pastikan tampilan VERIFIED tidak mengarang rincian rekening saat kolom hilang.
- 34–81, 138–183. PUT /payout/tax-profile/me menghapus seluruh karakter nondigit lalu menambah nol untuk 15 digit. Entri bercampur huruf dapat berubah tanpa peringatan. GET profil pajak memberi status verifikasi. POST /payout/agreements/accept tidak membawa versi dan GET /payout/earnings/me mengasumsikan IDR bila mata uang utama hilang. Konfirmasi asumsi ini sebelum menampilkan ringkasan.
- 83–97, 189–218. GET /statements/me memvalidasi metadata laporan. GET /statements/me/{id}/download memeriksa ID masukan namun meneruskan hasil unknown. Format dokumen dan penanganan unduhan gagal masih perlu dibuktikan melalui UI.
