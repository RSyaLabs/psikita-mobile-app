# AUD-04 · Komponen praktisi

Fase 0 pada tarisrizki. Seluruh 39 berkas dibaca manual. Temuan berasal dari pembacaan statis. Dampak bersyarat perlu diuji melalui Expo. Referensi layar induk mengacu pada mobile/app/(practitioner)/practitioner. Tujuh index.ts hanya meneruskan ekspor dan dipertahankan hingga migrasi impor selesai.

| Path | Baris | SHA256 | Keputusan | Fungsi |
|---|---:|---|---|---|
| src/components/practitioner/dashboard/PractitionerDashboardView.tsx | 206 | 19d884f086f0 | Perbaiki | Beranda dan ketersediaan |
| src/components/practitioner/dashboard/index.ts | 1 | ba413514c65c | Pertahankan | Ekspor komponen dashboard |
| src/components/practitioner/diagnosis/CarePlanEditorView.tsx | 294 | 58ddf2262fbd | Perbaiki | Penyunting tugas perawatan |
| src/components/practitioner/diagnosis/ClinicalDecisionView.tsx | 234 | ee460b97dcf3 | Perbaiki | Pemilihan diagnosis dan keputusan klinis |
| src/components/practitioner/diagnosis/CompleteSessionResultView.tsx | 524 | ffd6a43f04b6 | Perbaiki | Pengisian dan publikasi hasil |
| src/components/practitioner/diagnosis/FollowUpRecommendationsView.tsx | 123 | 2c249dcb9f5f | Perbaiki | Daftar rekomendasi lanjutan |
| src/components/practitioner/diagnosis/index.ts | 4 | 906f2a55349b | Pertahankan | Ekspor komponen diagnosis |
| src/components/practitioner/payout/BankAccountFormView.tsx | 186 | 9939c577777d | Perbaiki | Penyunting rekening pencairan |
| src/components/practitioner/payout/PayoutDetailView.tsx | 182 | 3647d7e6217d | Perbaiki | Rincian potongan dan status pencairan |
| src/components/practitioner/payout/PayoutHistoryListView.tsx | 140 | 935d491b7a29 | Perbaiki | Riwayat pencairan |
| src/components/practitioner/payout/PractitionerEarningsView.tsx | 211 | 8bfe13b65092 | Perbaiki | Ringkasan pendapatan praktisi |
| src/components/practitioner/payout/TaxProfileAgreementView.tsx | 167 | 96b8f938dd48 | Perbaiki | Identitas pajak dan persetujuan |
| src/components/practitioner/payout/index.ts | 5 | f80e8049c0bd | Pertahankan | Ekspor komponen payout |
| src/components/practitioner/profile/DailyAvailabilityView.tsx | 146 | ad93ea64541c | Perbaiki | Pengaturan hari dan kanal konsultasi |
| src/components/practitioner/profile/EditScheduleHoursView.tsx | 106 | e1f15952724f | Perbaiki | Pengaturan jam per hari |
| src/components/practitioner/profile/PractitionerAccountHubView.tsx | 217 | 9f2e3d3e55b3 | Perbaiki | Ringkasan akun dan navigasi profil |
| src/components/practitioner/profile/PractitionerSettingsView.tsx | 147 | 3644ef37198e | Perbaiki | Preferensi notifikasi dan aplikasi |
| src/components/practitioner/profile/ProfessionalProfileView.tsx | 198 | 03313c4c3da0 | Perbaiki | Perubahan profil profesional |
| src/components/practitioner/profile/WeeklyScheduleView.tsx | 120 | 8b187045ec11 | Perbaiki | Tampilan agenda praktik |
| src/components/practitioner/profile/index.ts | 6 | 5b72af1bb4f5 | Pertahankan | Ekspor komponen profile |
| src/components/practitioner/register/RegisterStepLegal.tsx | 276 | 7a9876c04c11 | Perbaiki | Pengisian legalitas dan etika |
| src/components/practitioner/register/RegisterStepRole.tsx | 448 | bc71a932a42e | Perbaiki | Pemilihan profesi dan identitas |
| src/components/practitioner/register/index.ts | 2 | c4c19d5ad6c9 | Pertahankan | Ekspor komponen register |
| src/components/practitioner/session/AssessmentAnswersView.tsx | 160 | 1945892f185b | Perbaiki | Peninjauan jawaban asesmen |
| src/components/practitioner/session/EndSessionConfirmView.tsx | 114 | e149a7f13fc2 | Perbaiki | Konfirmasi akhir konsultasi |
| src/components/practitioner/session/PatientContextView.tsx | 174 | 77613411b7d3 | Perbaiki | Ringkasan kondisi pasien |
| src/components/practitioner/session/PractitionerLiveRoomView.tsx | 284 | b8efb440517e | Perbaiki | Percakapan langsung dan navigasi sesi |
| src/components/practitioner/session/PractitionerSessionLobbyView.tsx | 239 | 3a1c8e8c8f57 | Perbaiki | Daftar sesi dan pintu masuk ruang |
| src/components/practitioner/session/RequestAssessmentView.tsx | 140 | 6085928b09c8 | Perbaiki | Permintaan instrumen asesmen |
| src/components/practitioner/session/SessionDisconnectedView.tsx | 124 | 93ccffcea332 | Perbaiki | Tampilan saat sambungan terputus |
| src/components/practitioner/session/SessionNotesView.tsx | 98 | 6f361c916908 | Perbaiki | Penyunting catatan sesi |
| src/components/practitioner/session/index.ts | 8 | 1680835fa687 | Pertahankan | Ekspor komponen session |
| src/components/practitioner/war-room/CaseAcceptedView.tsx | 150 | ad65b739950f | Perbaiki | Status penugasan dan pemeriksaan akses |
| src/components/practitioner/war-room/CaseSummaryView.tsx | 127 | c4ea1e176e33 | Perbaiki | Ringkasan penawaran dan klaim |
| src/components/practitioner/war-room/CaseTakenView.tsx | 64 | 8bb4256d2fa8 | Perbaiki | Informasi kasus sudah diambil |
| src/components/practitioner/war-room/MyCasesListView.tsx | 149 | 3e260c6ecc8e | Perbaiki | Penyaringan dan tindakan kasus praktisi |
| src/components/practitioner/war-room/NewCaseListView.tsx | 122 | b5b757d9ca99 | Perbaiki | Daftar penawaran baru |
| src/components/practitioner/war-room/OfferExpiredView.tsx | 62 | d964aeb28eb6 | Perbaiki | Informasi batas waktu penawaran |
| src/components/practitioner/war-room/index.ts | 6 | 41c7bb2ec453 | Pertahankan | Ekspor komponen war-room |

## Bukti dan dampak

- **PractitionerDashboardView.tsx** baris 34–44, 77–120. Status siap bernilai benar jika prop hilang. Sakelar tetap dapat ditekan selama verifikasi dan penyimpanan sehingga permintaan perubahan bisa bertumpuk. Baris 135–143 memakai label aksesibilitas penyelesaian hasil meski tindakan bisa membuka sesi aktif.
- **CarePlanEditorView.tsx** baris 37–58, 66–85, 111–114. Simpan menyertakan tugas yang belum ditambahkan, tetapi frekuensi kosong menjadi setiap hari. Kembali melewati penyimpanan state lokal sehingga perubahan berisiko hilang. Baris 130–132 menjanjikan daftar tugas kepada pasien sebelum akses baca dipastikan. Baris 242–283 menerima tenggat berupa teks bebas.
- **ClinicalDecisionView.tsx** baris 21–33, 168–202. Resep dan rujukan ditawarkan tanpa pembatasan peran atau formulir dokumen. Baris 42–53, 85 membuang perubahan lokal saat batal dan menawarkan kode diagnosis lokal saat daftar server kosong.
- **CompleteSessionResultView.tsx** baris 91–117, 281–302. Progres menghitung dua bagian secara otomatis dan kelengkapan hanya memeriksa catatan, diagnosis serta saran. Dokumen bisa terlihat lengkap tanpa dibuat. Baris 153–169 hanya menampilkan peringatan pertama tanpa tindakan pengakuan. Baris 323–330 tidak menjelaskan panjang saran. Baris 345–400 memakai 60 menit dan 14 hari tetap. Baris 452–463 mengaitkan label tersimpan dengan keberadaan rencana lokal. Baris 235–237, 324–327, 484–517 mengunci tombol saat kirim namun isian masih bisa berubah setelah data dikirim.
- **FollowUpRecommendationsView.tsx** baris 17–34, 62–106. Daftar bawaan kosong dan diagnosis.tsx 612–625 tidak mengirim items. Praktisi melihat kotak kosong tanpa penjelasan atau pemulihan.
- **BankAccountFormView.tsx** baris 32–50. Empat bank statis dengan pilihan awal BCA dan data awal hanya disalin sekali dapat menghasilkan bank yang tidak sesuai ketika respons terlambat. Baris 74–84 menyamakan seluruh kondisi belum terverifikasi dengan menunggu. Baris 137–168 tetap mengizinkan perubahan pemilik meski tertulis terkunci.
- **PayoutDetailView.tsx** baris 30–39, 75–96. Potongan default nol dan history.tsx 263–277 tidak memasok rinciannya sehingga nominal bisa berbeda dari daftar. Baris 110–156 tetap menyebut menunggu bank pada status akhir.
- **PayoutHistoryListView.tsx** baris 31–37, 55–68. Daftar kosong tidak membedakan gagal dan memuat. Seluruh entri dirender sekaligus. Baris 101–122 menjanjikan percobaan ulang dan menampilkan keterangan teknis tentang tombol.
- **PractitionerEarningsView.tsx** baris 28–36, 56–64, 120–130. Data tak tersedia menjadi nol dan nilai paidOut diulang sehingga pengguna sulit membedakan saldo aktual dari kegagalan pemuatan.
- **TaxProfileAgreementView.tsx** baris 32–43. Persetujuan awal bernilai benar jika tidak dipasok. history.tsx 73–77 mengaitkannya dengan verifikasi NPWP sehingga persetujuan dapat terlihat sudah diberikan. Baris 67–76 menandai input berisi sebagai lengkap dan 123–132 mengarahkan pembaca ketentuan ke bantuan.
- **DailyAvailabilityView.tsx** baris 25–31, 45–60. Daftar kosong menghasilkan lima hari aktif pukul 09.00–17.00. Baris 108–130 mengubah kanal chat dan video lokal yang tidak diteruskan oleh profile.tsx 330–352 sehingga pilihan bisa kembali semula.
- **EditScheduleHoursView.tsx** baris 31–38, 52–86. Pilih terapkan ke semua lalu nonaktifkan hari. Opsi massal menghilang tetapi nilainya tetap dikirim. profile.tsx 390–400 berpotensi menonaktifkan semua hari. Jam bebas tanpa validasi urutan juga dapat dikirim.
- **PractitionerAccountHubView.tsx** baris 25–32, 69–103. Status yang belum tersedia dianggap VERIFIED sehingga profil dapat terlihat disetujui saat data masih dimuat di profile.tsx 535.
- **PractitionerSettingsView.tsx** baris 27–44, 60–81. Lima sakelar memakai state lokal dengan nilai awal aktif tanpa penyimpanan sehingga preferensi hilang ketika layar dibuat ulang. Baris 89–113 hanya meneruskan pilihan bahasa dan suara ke pemberitahuan induk.
- **ProfessionalProfileView.tsx** baris 34–50. Efek menyetel ulang isian ketika daftar spesialisasi berubah referensi. profile.tsx 419–425 membentuk array saat render sehingga pengetikan berisiko tertimpa. Baris 52–74 tidak menyertakan spesialisasi yang belum ditambahkan saat simpan.
- **WeeklyScheduleView.tsx** baris 30, 44–56, 69. Pemilih minggu atau bulan hanya mengubah tampilan tombol. Daftar janji tetap sama sehingga periode yang ditampilkan tidak terjamin.
- **RegisterStepLegal.tsx** baris 60–72, 240–254. Syarat tombol melewatkan persetujuan etika yang diwajibkan register.tsx 254–268. Baris 138–183 menganggap nama berkas sebagai bukti terverifikasi sehingga status tidak membuktikan keberhasilan unggah.
- **RegisterStepRole.tsx** baris 57–63, 394–426. Kedua peran memakai pilihan keahlian yang sama. Baris 80, 92, 182–207, 227–278 menjelaskan identitas terverifikasi tetapi nama tetap dapat disunting dan NIK kosong terkunci. Bila NIK belum tersedia, pengguna dapat terhenti.
- **AssessmentAnswersView.tsx** baris 32–40, 65–88, 140–148. Label selesai dan tindakan transfer tersedia meski jawaban kosong. chat.tsx 554–588 tidak memasok array jawaban sehingga praktisi dapat salah menganggap asesmen sudah lengkap.
- **EndSessionConfirmView.tsx** baris 93–108. Tidak ada status sibuk pada tombol. Meskipun chat.tsx 632–650 memiliki pengunci, pengguna masih dapat memilih melanjutkan ketika penyelesaian sedang diproses.
- **PatientContextView.tsx** baris 27–35, 76–112. Jawaban opsional tidak diberikan oleh chat.tsx 439–492. Tipe dan skor instrumen dipakai sebagai keluhan serta disposisi sebagai dampak fungsional sehingga makna klinis label tidak sesuai.
- **PractitionerLiveRoomView.tsx** baris 67–100, 250–267. Saat menunggu pengiriman, pesan berikutnya dapat diketik lalu terhapus ketika pengiriman sebelumnya selesai. Tanpa callback terdapat jalur pesan lokal. Baris 134–143 menampilkan video tanpa media dua arah. Baris 185–209 menggulir otomatis dan menyatakan sesi dimulai tanpa memeriksa WAITING. Baris 227–245 perlu membedakan pembatalan dari sesi selesai sebelum menawarkan pengiriman hasil.
- **PractitionerSessionLobbyView.tsx** baris 42–60, 137–141, 177–188, 204–224. Tidak ada status gagal atau memuat. Jalur dipilih berdasarkan teks Menunggu sehingga perubahan terjemahan dapat mengubah tindakan. chat.tsx 351–353 saat ini memasok handler sama.
- **RequestAssessmentView.tsx** baris 27–44, 120–127. Daftar kosong digantikan dua contoh dengan pilihan awal dan tombol kirim aktif. chat.tsx 498–523 juga memiliki versi cadangan 1 sehingga permintaan instrumen yang belum dikonfirmasi dapat dikirim.
- **SessionDisconnectedView.tsx** baris 26–31, 49–50, 68–84. Durasi 28:40 dan percakapan contoh dapat disalahartikan sebagai data sesi jika tampilan dibuka. chat.tsx 620–625 hanya mengganti tampilan tanpa memasok waktu atau pesan.
- **SessionNotesView.tsx** baris 19–23, 35, 85–93. initialNotes yang datang terlambat dapat menimpa perubahan. Tombol kembali dengan onBack melewati penyimpanan dan tombol simpan tidak menunjukkan proses berjalan.
- **CaseAcceptedView.tsx** baris 80, 105–129. Status pembayaran dan izin memeriksa akses sudah dipisah. Ketika hanya canCheckAccess benar, tombol aktif memakai teks putih di latar sangat terang dan label pembaca layar tetap Masuk Sesi. Tindakan pemeriksaan sulit terlihat.
- **CaseSummaryView.tsx** baris 21–27, 101–113. Urgensi tanpa data berubah menjadi Terjadwal. Hanya isClaiming menonaktifkan tombol sehingga tampilan sendiri masih mengizinkan percobaan klaim saat data hilang atau waktu habis. Getaran sukses terjadi sebelum hasil klaim.
- **CaseTakenView.tsx** baris 28–33. Profesi pengambil selalu disebut psikolog tanpa informasi peran dan pesan menyebut server. Pengguna menerima alasan teknis serta atribusi yang belum terbukti.
- **MyCasesListView.tsx** baris 11, 28–31, 110–117. Kategori kosong dianggap aktif. Tipe follow-up diterima antarmuka tetapi tidak memiliki cabang tindakan sehingga jika dikirim, ketukan hanya menghasilkan getaran.
- **NewCaseListView.tsx** baris 18–28, 50–68, 103–108. Label Siap dan keterangan kasus diambil psikolog lain selalu muncul tanpa status pendukung. Kegagalan memuat dapat terlihat sebagai daftar kosong.
- **OfferExpiredView.tsx** baris 5–13, 26–31. Tampilan menyatakan kasus telah diteruskan ke psikolog lain tanpa menerima data alokasi sehingga pengguna mendapat kepastian yang belum terbukti.
