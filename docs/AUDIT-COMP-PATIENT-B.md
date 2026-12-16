# Fase 0 • AUD-04 dan AUD-10 • Komponen pasien dan komponen bersama

Peninjauan manual 14 Desember 2026, branch tarisrizki. Seluruh 45 berkas di tabel dibaca, total 5.363 baris (jumlah baris logis, termasuk baris terakhir DashboardConnectionState.tsx yang tidak diakhiri pemisah baris). Jalur relatif terhadap mobile. Kolom sidik memakai 12 karakter pertama SHA-256. Keputusan merupakan usulan untuk fase implementasi. Tidak ada berkas aplikasi yang dihapus dalam audit ini. Komponen chat, payment, history, follow-ups dan referral ditinjau terpisah.

| Berkas | Baris | Sidik | Keputusan | Fungsi |
|---|---:|---|---|---|
| src/components/auth/OtpDigitInput.tsx | 134 | d7c19cb0cb7f | Perbaiki | Enam kotak OTP, tempel dan perpindahan fokus |
| src/components/auth/index.ts | 1 | 771c9f141111 | Pertahankan | Ekspor input OTP |
| src/components/common/AppErrorBoundary.tsx | 104 | 2e7a9e47c0c0 | Perbaiki | Pemulihan dari kegagalan render |
| src/components/common/AppHeader.tsx | 101 | dd7ad7548191 | Pertahankan | Judul, subjudul, tombol kembali dan aksi tambahan |
| src/components/common/AppIcon.tsx | 51 | bcd367836e86 | Pertahankan | Ikon Lucide dengan warna eksplisit untuk Android |
| src/components/common/AsyncState.tsx | 208 | c9a5d344e976 | Pertahankan | Status memuat, kosong, gagal, ulangi dan belum tersedia |
| src/components/common/DashboardConnectionState.tsx | 42 | d4f5b53b3a63 | Pertahankan | Koneksi dashboard dan muat ulang |
| src/components/common/index.ts | 4 | 658e33b3d648 | Pertahankan | Ekspor header, status asinkron dan ikon |
| src/components/modals/ChangePhotoModal.tsx | 97 | d268fd946f19 | Perbaiki | Pilihan kamera atau galeri foto profil |
| src/components/modals/CrisisHelpModal.tsx | 183 | e7c1051f0a62 | Perbaiki | Bantuan segera, kontak dan navigasi kembali |
| src/components/modals/index.ts | 10 | c8cdbf3274ec | Pertahankan | Ekspor modal umum dan per peran |
| src/components/modals/patient/PatientPrivacyModal.tsx | 114 | 702f107124d2 | Perbaiki | Penjelasan privasi dan rekam medis pasien |
| src/components/modals/patient/PharmacyPartnerModal.tsx | 132 | 31b86e873bce | Hapus | Modal apotek dan stok statis |
| src/components/modals/practitioner/PractitionerNotifModal.tsx | 125 | 93958740c7fc | Perbaiki | Jumlah antrean praktisi dan pintasan ke War Room |
| src/components/modals/practitioner/UploadDocsModal.tsx | 104 | a225626c79a7 | Perbaiki | Pemilihan dokumen legalitas praktisi |
| src/components/navigation/PatientTabBar.tsx | 90 | a2a95aa0c319 | Pertahankan | Tab pasien ke beranda, riwayat, komunitas dan akun |
| src/components/navigation/PractitionerTabBar.tsx | 103 | 317da11cf606 | Pertahankan | Tab praktisi ke beranda, sesi, kasus, pendapatan dan akun |
| src/components/navigation/index.ts | 2 | 841c9a9a8146 | Pertahankan | Ekspor tab pasien dan praktisi |
| src/components/patient/account/ChangePasswordView.tsx | 183 | 92561bead749 | Perbaiki | Formulir perubahan kata sandi |
| src/components/patient/account/DeleteAccountView.tsx | 147 | df8342668548 | Perbaiki | Formulir konfirmasi penghapusan akun |
| src/components/patient/account/PersonalDataView.tsx | 167 | 781686ce6fa0 | Perbaiki | Edit identitas, kontak dan foto |
| src/components/patient/account/SecuritySettingsView.tsx | 146 | 1eb294079962 | Perbaiki | Metode masuk, perangkat dan penghapusan akun |
| src/components/patient/account/index.ts | 4 | 6b59d99f12d6 | Pertahankan | Ekspor formulir akun |
| src/components/patient/community/CommunityDetailView.tsx | 243 | 78ee02282c80 | Perbaiki | Artikel, balasan dan tindakan penulis |
| src/components/patient/community/CommunityEmptyView.tsx | 87 | 971c332aeffd | Perbaiki | Daftar kosong dan kegagalan pemuatan |
| src/components/patient/community/CommunityFeedView.tsx | 210 | 368c5a2f54b4 | Perbaiki | Daftar posting, filter dan pilihan topik |
| src/components/patient/community/CreatePostView.tsx | 242 | 696c1f7946a1 | Perbaiki | Kategori dan isi posting baru |
| src/components/patient/community/CrisisHelpView.tsx | 164 | 319fb7c72e6d | Perbaiki | Daftar bantuan segera dan jalur konsultasi |
| src/components/patient/community/EditPostView.tsx | 146 | 28aa438208cd | Perbaiki | Penyuntingan isi posting |
| src/components/patient/community/MyPostsView.tsx | 214 | 68c175f267a7 | Perbaiki | Posting milik pengguna dan konfirmasi penghapusan |
| src/components/patient/community/index.ts | 7 | a2f8aadf5130 | Pertahankan | Ekspor tampilan komunitas |
| src/components/patient/index.ts | 8 | 76faa7102273 | Pertahankan | Ekspor lintas modul pasien |
| src/components/patient/notifications/HelpCenterView.tsx | 205 | 74fd03b4c8ed | Perbaiki | Pencarian FAQ dan saluran bantuan |
| src/components/patient/notifications/NotificationListView.tsx | 106 | 0d234e9c8747 | Perbaiki | Daftar notifikasi per kelompok dan akses preferensi |
| src/components/patient/notifications/NotificationSettingsView.tsx | 160 | 27e0aee0bb63 | Perbaiki | Sakelar pengingat dan pilihan pemberitahuan |
| src/components/patient/notifications/index.ts | 3 | 2ad344f5986c | Pertahankan | Ekspor bantuan dan notifikasi |
| src/components/patient/screening/ScreeningCatalogView.tsx | 214 | b44bb299b055 | Perbaiki | Daftar instrumen skrining dan riwayat tes |
| src/components/patient/screening/ScreeningQuestionView.tsx | 275 | 65876da479f1 | Perbaiki | Pertanyaan, jawaban, progres dan pengiriman skrining |
| src/components/patient/screening/ScreeningResultView.tsx | 178 | 379142085437 | Perbaiki | Hasil skrining, diskusi, konsultasi dan bantuan |
| src/components/patient/screening/index.ts | 3 | d2c1b92492f0 | Pertahankan | Ekspor komponen skrining |
| src/components/patient/triage/TriageIntroStep.tsx | 174 | 112a346870cf | Perbaiki | Penjelasan awal konsultasi dan pilihan mulai atau batal |
| src/components/patient/triage/TriageQuestionStep.tsx | 213 | a9ce0644412e | Perbaiki | Pertanyaan triase, pilihan dan progres |
| src/components/patient/triage/TriageReviewStep.tsx | 138 | fc5af795594e | Perbaiki | Tinjauan, koreksi dan pengiriman jawaban |
| src/components/patient/triage/TriageSuccessStep.tsx | 117 | b454a778c5f6 | Perbaiki | Konfirmasi penerimaan jawaban dan pintasan ke matching |
| src/components/patient/triage/index.ts | 4 | 2fdf87c76db6 | Pertahankan | Ekspor empat tahap triase |

## AUD-11 • Bukti dan dampak

Sumber bukti berupa kode lokal. Nama pendek merujuk berkas TSX di tabel. Skenario kegagalan dan tampilan Android masih perlu dibuktikan saat fase pengujian. Audit ini tidak menguji nomor bantuan, klaim privasi atau keberhasilan pengiriman notifikasi.

### Prioritas P0

- **B01 • PharmacyPartnerModal 31–41, 75–99, 112–124.** Nama, alamat, jam serta stok obat berasal dari teks tetap. Di app/(patient)/patient/prescription.tsx 286–309 kartu yang menyatakan data belum tersedia tetap bisa membuka modal. Di 344–350 tombol peta hanya menutupnya. Pengguna dapat mengambil keputusan berdasarkan stok fiktif. Hapus modal statis dan pemanggilnya saat implementasi. Pertahankan tampilan resep dari server.
- **B02 • ScreeningCatalogView 27–63, 99–125 dan ScreeningQuestionView 25–102, 199–205.** Daftar kosong memunculkan tiga instrumen lokal. Enam pertanyaan contoh dan skala tetap dapat dipakai terlepas dari instrumen yang dipilih. Saat opsi berupa daftar kosong, tidak ada pilihan sehingga pasien macet. Uji formulir kosong, opsi kosong serta kegagalan jaringan.
- **B03 • ScreeningQuestionView 103–111, 131–142, 258–267.** Perubahan daftar pertanyaan hanya membatasi indeks. Jawaban lama tetap berada di state. Tombol akhir memeriksa jawaban saat ini saja dan tidak mengunci selama pengiriman. Periksa penggantian formulir dan ketuk ganda sebelum hasil diterima.
- **B04 • ScreeningResultView 21–36, 65–80.** Jika penjelasan kosong, teks tetap menyimpulkan kondisi pengguna. Tanggal default berupa tanda hubung. Layar self-screening.tsx 65–75 dan 245–252 memungkinkan nilai awal kosong sampai ke komponen. Informasi yang belum dinilai berisiko dibaca sebagai hasil nyata.
- **B05 • TriageReviewStep 70–71, 86–99, 115–129.** Tinjauan mengakui jawaban kosong namun tombol hanya mengikuti isSubmitting. Layar triage.tsx 310–318 mengubah jawaban kosong menjadi angka nol. Kelengkapan harus diverifikasi sebelum pengiriman. Saat menunggu, pengguna juga masih bisa membuka editor.
- **B06 • TriageSuccessStep 18–26, 34–64, 69–83.** Dua callback menjadi satu-satunya masukan. Orientasi, prioritas standar dan pencarian berlangsung ditampilkan seragam tanpa bukti status tiket. Pasien bisa melihat prioritas yang berbeda dari hasil server.
- **B07 • CrisisHelpView 28–54, 99–128 dan CrisisHelpModal 69–99.** Dua sumber kontak statis menyajikan petunjuk berbeda. Halaman komunitas menampilkan instruksi internal untuk tim dan membuang kegagalan membuka telepon. Satukan sumber setelah verifikasi resmi dan tampilkan bantuan pemulihan saat telepon tidak bisa dibuka.
- **B08 • UploadDocsModal 23–32, 61–87.** Prop onSelectDocs dinyatakan wajib tetapi tidak diterima oleh fungsi. Satu-satunya pemilih berkas dinonaktifkan. Pendaftaran praktisi pada register.tsx 508–512 menunggu callback itu. Pengunggahan tidak dapat dilakukan melalui komponen ini.
- **B09 • DeleteAccountView 24–37, 60–93.** Formulir mewajibkan kata sandi konfirmasi. Di security.tsx 153–165 masukan tersebut diabaikan dan halaman langsung meminta penjadwalan penghapusan. Penjelasan konfirmasi kepada pengguna tidak sesuai dengan alur permintaan aktual. Verifikasi kebijakan dengan tim sebelum menyelaraskan UI. Jangan menjalankan penghapusan akun pada audit.

### Prioritas P1

- **B10 • OtpDigitInput 31–49, 63–69.** Penyatuan digit dengan join menggeser sisa angka setelah penghapusan di tengah. Menempel potongan kode ke kotak tengah mengganti seluruh nilai. Uji koreksi digit, paste parsial dan pengisian otomatis Android.
- **B11 • AppErrorBoundary 21–47.** Tombol ulang hanya mereset state komponen. Pesan menjamin keselamatan data meski tidak ada pemeriksaan penyimpanan draf. Pengguna dapat kehilangan perubahan yang masih ada di memori.
- **B12 • ChangePhotoModal 56–80.** Kamera dan galeri selalu ditawarkan. Di edit-profile.tsx 192–207 dan profil praktisi 493–508 callback hanya menampilkan pemberitahuan. Pengguna tidak dapat memilih gambar.
- **B13 • CrisisHelpModal 145–178.** Kedua tombol navigasi berujung pada onClose bila callback opsional kosong. session-summary.tsx 147–150 hanya memberi onClose. Kembali ke beranda dan lanjut mencari praktisi justru menutup modal di halaman yang sama.
- **B14 • PatientPrivacyModal 72–98 dan HelpCenterView 13–34.** Pernyataan tentang akses, enkripsi, kebijakan dan waktu pembayaran tertulis tetap. Kesesuaian pernyataan ini membutuhkan bukti dari pemilik kebijakan dan layanan terkait sebelum tampil ke pengguna.
- **B15 • PractitionerNotifModal 75–97, 101–116.** Dashboard praktisi 221–225 mengirim nol saat data belum ada sehingga modal dapat memberi kesan antrean kosong. Kartu sinkronisasi menampilkan tanda centang meski detail tidak tersedia.
- **B16 • ChangePasswordView 23–48, 126–144.** Opsi keluar perangkat lain dicentang sejak awal. security.tsx 121–150 tidak memproses opsi itu. src/api/auth.service.ts 341–351 hanya mengirim kata sandi baru. UI belum menjamin perilaku yang dijanjikan.
- **B17 • PersonalDataView 26–36, 93–106, 121–146.** Pembaruan satu properti awal dapat menimpa semua bidang yang sedang diedit. Label email terverifikasi selalu muncul. Uji pemuatan profil terlambat sambil mengubah nomor telepon.
- **B18 • SecuritySettingsView 30–34, 92–123, 139–143.** Klaim opsi Google tidak tercermin di halaman login yang ditinjau. Keluar semua perangkat tidak mengikuti isRevoking. Penjelasan antarmuka tentang halaman penuh dan modal adalah catatan teknis.
- **B19 • CommunityDetailView 31–46, 105–144.** Balasan dikosongkan langsung setelah callback. community-detail.tsx 46–62 menampilkan peringatan ketika gagal tanpa memulihkan isi. Identitas contoh current-user juga masih ikut menentukan tampilan kontrol penulis.
- **B20 • CommunityEmptyView 40–67.** Saat daftar kosong dan permintaan sukses, kotak gangguan tetap terlihat. Bila gagal, ajakan menulis posting pertama tetap ada. Pengguna menerima dua status yang tidak selaras.
- **B21 • CommunityFeedView 7–27, 124–140, 173–186.** ID contoh dan pencarian kata kunci mengubah tujuan seluruh kartu menjadi bantuan. Teks lihat balasan tetap terlihat meski detail posting tidak terbuka. Properti isLoading tidak dipakai.
- **B22 • CreatePostView 32–44, 181–205 dan EditPostView 31–41, 90–103.** Draf baru berada di state lokal. community.tsx 147 dan 167–169 mengganti tampilan ke bantuan dan kembali ke feed, sehingga tulisan bisa hilang. Editor lama hanya menginisialisasi isi sekali dan memotong saat menyimpan. Uji perubahan ID posting dan isi lama yang melebihi batas.
- **B23 • MyPostsView 17–40, 69–82, 188–193.** isLoading diabaikan. Daftar kosong saat pemuatan dapat dibaca sebagai belum ada posting. Instruksi desain penanganan data kosong ikut ditampilkan. Konfirmasi penghapusan menutup sebelum hasil diterima.
- **B24 • HelpCenterView 71–94 dan help.tsx 30–33.** Bantuan menjanjikan balasan dalam aplikasi namun menggunakan aplikasi eksternal. Gagal membuka saluran tidak memberi petunjuk.
- **B25 • NotificationListView 52–86, 95–103 dan notifications.tsx 42–54.** Rute selalu mengirim daftar kosong. Tombol preferensi dibatasi ke parameter guest. Daftar server dan status dibaca belum dapat dinilai dari UI ini.
- **B26 • NotificationSettingsView 8, 32–52, 60–103, 153–156.** Kunci lokal yang sama dipakai semua akun, pembacaan terlambat dapat menimpa perubahan baru, dan kegagalan penyimpanan diabaikan. Klaim jadwal serta isi layar kunci perlu dicocokkan dengan layanan.
- **B27 • ScreeningQuestionView 103–111, 238–243 dan TriageQuestionStep 169–175.** Pesan menyatakan penyimpanan di perangkat. State skrining bersifat lokal dan jawaban triase berada di state layar triage.tsx 176–185. Belum terlihat pemulihan saat aplikasi ditutup.
- **B28 • TriageIntroStep 79–84, 111–116.** Penjelasan mengizinkan menutup aplikasi dan menawarkan video. Pengembalian tiket perlu diuji dan audit video-call.tsx belum menemukan media dua arah. Lihat AUDIT-PATIENT-SCREENING.md.
- **B29 • TriageQuestionStep 27–34, 89–102, 159–165 dan TriageReviewStep 43.** Label dipakai sebagai identitas opsi. Bila dua label sama, pilihan menjadi ambigu. Label aksesibilitas tombol kembali menyebut pertanyaan kelima meski rute memakai jumlah soal aktual.
- **B30 • CommunityFeedView 30–35, 124–188, CommunityDetailView 68–73, 153–170, MyPostsView 63–80, NotificationListView 33–37, 60–86.** Seluruh daftar dirender memakai map di dalam ScrollView. Ukur beban pada akun dengan banyak data sebelum memutuskan virtualisasi.

### Komponen yang dipertahankan

AppHeader 29–35 dan 63–91 menjaga navigasi kembali serta perbedaan platform. AppIcon 33–49 menentukan warna ikon secara eksplisit. AsyncState 37–64 dan 136–182 memisahkan pemberitahuan status dari aksi ulang. DashboardConnectionState 17–41 membedakan data lama dari pemuatan pertama. PatientTabBar 52–64 dan PractitionerTabBar 63–75 tidak mengganti rute ketika tab aktif disentuh. Berkas index mengekspor komponen yang disebut dalam tabel. Tinjau ulang ekspor setelah migrasi pemanggil, terutama modals/index.ts baris 6 untuk B01.
