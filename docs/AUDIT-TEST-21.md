# Fase 0 — AUD-08 suite 21–26

Pembacaan manual pada tarisrizki mencakup 76 deklarasi it. Sebanyak 52 kasus suite 21–25 hanya membaca sumber atau memeriksa keberadaan berkas. Suite 26 memiliki 24 kasus, terdiri dari lima pemeriksaan statis atau keberadaan simbol, enam campuran dan 13 yang menjalankan fungsi tanpa membaca sumber. Tidak ada yang merender layar. Temuan ini berdasarkan kode lokal. Jest tidak dijalankan dalam audit ini.

| Berkas | Baris | Sidik | Keputusan | Fungsi |
|---|---:|---|---|---|
| __tests__/21-practitioner-war-room-and-matching-flow.test.ts | 198 | 1c7b05d00d19 | Tulis ulang | Beranda, War Room dan matching (17 kasus) |
| __tests__/22-practitioner-consultation-session-flow.test.ts | 195 | 915651c7aa66 | Tulis ulang | Ruang sesi dan catatan (11 kasus) |
| __tests__/23-practitioner-diagnosis-and-care-plan-flow.test.ts | 127 | 132714bc300d | Tulis ulang | Diagnosis dan rencana perawatan (7 kasus) |
| __tests__/24-practitioner-payout-and-tax-flow.test.ts | 151 | 22f2e6ceed5c | Tulis ulang | Pendapatan, pajak dan rekening (8 kasus) |
| __tests__/25-practitioner-profile-and-schedule-flow.test.ts | 204 | 0ebc2e6388fc | Tulis ulang | Profil dan jam praktik (9 kasus) |
| __tests__/26-linear-contracts-and-realtime-chat.test.ts | 1548 | d66486815e04 | Pecah dan perbaiki | Kontrak layanan, peran, pembayaran dan pesan (24 kasus) |

## Suite 21 — matching praktisi

- Baris 23–46 memeriksa keberadaan berkas, dua pola ukuran huruf dan teks. Klaim bebas kode mati tidak didukung pemeriksaan impor atau penggunaan. Pemeriksaan ukuran yang sama pada suite 22–25 juga tidak mengukur ukuran teks setelah render.
- Baris 52–116, 129–155 memaksa keterangan bahwa psikolog lain sudah mengambil kasus dan pesan teknis tentang server. NewCaseListView.tsx 50–68, 103–108 menampilkan keterangan tetap. Tes tidak dapat membedakan daftar kosong, gangguan jaringan, tiket kedaluwarsa dan klaim oleh orang lain.
- Baris 169–196 hanya memeriksa teks tab dan nama komponen. Uji ketukan penawaran, dua ketukan klaim, pemilihan sesi yang tepat, serta status belum bayar dan akses yang masih perlu diperiksa. CaseAcceptedView.tsx 105–129 membedakan izin masuk dari pemeriksaan akses, tetapi label aksesibilitas tetap sama.

## Suite 22 — sesi praktisi

- Baris 26–84 dan 152–194 mengunci struktur berkas, teks timer dan nama keadaan layar. Durasi salah seperti 1308:19 tetap dapat lolos. Uji dengan waktu terkendali, pergantian WAITING ke ACTIVE, akhir sesi tunggal dan pembatalan.
- Baris 87–123 mengharuskan dua instrumen contoh dan teks selesai. RequestAssessmentView.tsx 27–44 dan AssessmentAnswersView.tsx 32–40, 65–88 dapat menampilkan pilihan dan status tadi tanpa data yang sesuai. Uji daftar kosong, pengiriman kode dan versi aktual, serta jawaban belum lengkap.
- Baris 125–150 tidak memicu autosave atau penyambungan ulang. SessionDisconnectedView.tsx 26–31, 68–84 berisi contoh waktu dan pesan. Uji kembali saat penyimpanan tertunda, pemulihan setelah gagal, serta pengiriman ulang tanpa pesan ganda.

## Suite 23 — hasil, diagnosis dan rencana

- Baris 22–70 dan 117–125 hanya memeriksa berkas, label dan nama cabang. Tidak ada pengetikan, perpindahan layar, mutasi atau pemulihan draf. Ulangi skenario video dengan mengetik saran, memilih tindak lanjut, membuka keputusan klinis dan rencana lalu kembali. Periksa nilai persis sebelum dan sesudah, pembatasan peran, respons 500 dan status baca-saja setelah publikasi.
- Baris 72–102 mewajibkan janji bahwa pasien melihat tugas dan tiga label tindak lanjut. CarePlanEditorView.tsx 130–132 memuat janji tersebut. FollowUpRecommendationsView.tsx 17–34 menerima daftar kosong. Tes dapat lolos ketika tidak ada satu pun rekomendasi tampil. Uji data aktual, pemisahan BOOKED dari CONFIRMED, serta visibilitas tugas sesuai kontrak.

## Suite 24 — pendapatan

- Baris 30–84 menguji label dan penjelasan teknis tanpa memeriksa nominal. PayoutDetailView.tsx 30–39, 75–96 menggunakan potongan bawaan nol dan 110–156 menampilkan linimasa tetap. Gunakan transaksi dengan potongan bukan nol, bandingkan jumlah bersih di daftar dan detail, lalu uji kondisi gagal, diproses dan dibayar.
- Baris 86–124 dan 140–149 mengunci teks persetujuan, tanda HTML dan cabang navigasi. TaxProfileAgreementView.tsx 32–43 dan BankAccountFormView.tsx 137–168 menunjukkan risiko persetujuan awal dan pemilik rekening yang masih dapat diedit. Uji persetujuan eksplisit, penguncian input, simpan gagal dan pembacaan ulang.

## Suite 25 — profil dan jadwal

- Baris 31–95 memeriksa nama hari, format layanan dan filter. WeeklyScheduleView.tsx 30, 44–69 belum menyaring janji. EditScheduleHoursView.tsx 31–38, 52–86 menyembunyikan opsi massal tanpa membersihkan nilainya. Uji pilih semua hari, nonaktifkan satu hari, simpan dan verifikasi hari lain tidak berubah. Bandingkan daftar janji minggu dan bulan dengan data berbeda.
- Baris 97–185 memeriksa label disetujui, kredensial, preferensi dan nama hook. PractitionerAccountHubView.tsx 25–32 dapat menampilkan status disetujui sebelum data tiba. PractitionerSettingsView.tsx 27–44 menyimpan sakelar lokal. Uji profil belum tersedia, perubahan formulir saat data diperbarui dan preferensi setelah membuka ulang.

## Suite 26 — pisahkan per domain

- Pertahankan pemeriksaan perilaku finish dan penolakan status ACTIVE (41–84), pengiriman melalui klien socket tiruan (98–131), validasi input (537–565), profil publik minimal (898–928), tautan VA (1071–1091), pemetaan peran (1255–1335), serta percobaan ulang pembacaan status (1337–1398). Uji tambahan perlu membedakan konfigurasi timeout dari percobaan ulang yang benar-benar terjadi.
- Lima kasus pada 86–94, 135–147, 149–157, 161–186 dan 1211–1253 hanya memeriksa sumber atau keberadaan simbol. Uji tindakan keluar pasien tanpa finish, pemisahan data klinis, pemulihan preferensi dan perilaku verifikasi. Pemeriksaan adapter berbasis pola dapat melewatkan generik bertingkat dan menerima adapter yang meneruskan semua data. Pindahkan aturan struktur ke audit statis dan uji penolakan respons rusak pada layanan.
- Baris 188–275, 277–443 dan 445–535 menggabungkan banyak layanan melalui antrean respons tiruan. Pisahkan per permintaan dan periksa metode, jalur, parameter, isi dan respons. Klaim menghasilkan cons-99 sedangkan pembayaran memakai cons-10. Ini tidak membuktikan kesinambungan sesi. Baris 506–510 juga menerima satu intervensi meski ada homework dan exercises sehingga kehilangan tugas bisa lolos.
- Enam kasus campuran mulai 567, 591, 662, 730, 930 dan 1093. Pertahankan pemanggilan fungsi dan pemeriksaan payload, termasuk kunci idempotensi pada 960–974 dan penyaringan kolom pada 1106–1166. Ganti pemeriksaan sumber atau simbol pada 575–589, 647–660, 686–728, 882–896, 1040–1068 dan 1168–1208 dengan interaksi layar. Uji tagihan lama lalu respons kosong pada ID sama karena 615–645 dan 733–741 memakai ID berbeda. Tambahkan pengujian pergantian akun, heartbeat gagal, leave setelah join terlambat dan pemulihan hasil saat respons hilang.
- Baris 1400–1439 mencocokkan kanal dan biaya tetap yang tidak diberikan lewat masukan. Pisahkan normalisasi kode dari nominal resmi tagihan. Baris 1441–1506 menguji ekstraksi QR dan bentuk matriks. Baris 1508–1546 mengunci simulasi, tanpa pembacaan ulang QR oleh pemindai. Setelah jalur simulasi dikeluarkan dari checkout.tsx 37, payment-regular.tsx 29, chat-room.tsx 2 dan video-call.tsx 1, pertahankan hanya data contoh yang dibutuhkan pengujian di fixture.
