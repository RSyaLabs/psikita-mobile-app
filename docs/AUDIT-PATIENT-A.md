# AUD-03 · Layar pasien A

Tanggal 14 Desember 2026, branch `tarisrizki`, basis `64cb002` dengan perubahan lokal. Sebanyak 13 file dan 5.497 baris dibaca manual hingga akhir. Semua nama layar relatif terhadap `mobile/app/(patient)/patient/`. Referensi pendukung `src/` relatif terhadap `mobile/`. Pemeriksaan ini statis. Dampak bersyarat perlu dibuktikan lewat tes perilaku dan Expo. Tidak ada perubahan kode aplikasi dalam audit ini.

## Peta rute dan keputusan per file

| Berkas | Baris | Jalur yang ditemukan | Keputusan |
|---|---:|---|---|
| assessment-result.tsx | 456 | triageId → hasil → verifikasi identitas atau login → matching. Kembali ke dashboard | Perbaiki dan gabungkan alur verifikasi |
| chat-room.tsx | 530 | consultationId → join → percakapan, asesmen, video-call atau checkout perpanjangan. Keluar menuju riwayat atau kembali ke dashboard | Pecah dan perbaiki |
| checkout.tsx | 597 | consultationId dan parameter tagihan → pembayaran reguler. Jika lunas, buka chat, hasil atau riwayat tindak lanjut | Pecah dan perbaiki |
| community-detail.tsx | 144 | id → detail, balasan, edit atau hapus → komunitas. Konsultasi → triase | Perbaiki |
| community.tsx | 203 | daftar → buat, postingan sendiri, detail, edit atau bantuan krisis → triase | Perbaiki |
| dashboard.tsx | 1.074 | profil dan verifikasi → onboarding, triase, matching, checkout atau chat. Akses tes mandiri, komunitas, notifikasi dan bantuan | Pecah dan perbaiki |
| edit-profile.tsx | 210 | edit data dan foto → profil atau onboarding bila belum ada profil pasien | Perbaiki |
| follow-ups.tsx | 280 | sesi asal → rekomendasi → pilih slot → checkout sesi anak. Ubah jadwal melalui ID anak → konfirmasi → riwayat atau dashboard. Kembali ke hasil | Perbaiki |
| help.tsx | 36 | pusat bantuan → komunitas dengan tab krisis. Kembali ke profil | Pertahankan dan bersihkan parameter |
| history.tsx | 463 | daftar → detail atau mendatang → hasil, chat, checkout, tindak lanjut, refund atau bantuan | Pecah dan perbaiki |
| matching.tsx | 797 | ruang tunggu → verifikasi, ulang triase, batal, checkout atau chat. Kembali ke dashboard | Pecah dan perbaiki |
| notifications.tsx | 57 | daftar → pengaturan atau tujuan item. Kembali ke dashboard | Perbaiki |
| onboarding.tsx | 650 | verifikasi dan pembuatan profil → dashboard. Keluar akun → login | Pecah dan perbaiki |

## Bukti dan dampak

### P0 · Risiko terhadap sesi, data dan pembayaran

| ID | Lokasi | Bukti pada kode | Dampak dan pemeriksaan berikutnya |
|---|---|---|---|
| PA-01 | assessment-result.tsx 66–90, 249–379 | Parameter guest mengosongkan permintaan triase dan menampilkan skor 10/20, interpretasi serta anjuran tetap. | Pasien terautentikasi yang menerima tautan dengan parameter tersebut bisa melihat hasil simulasi. Uji dengan dan tanpa ID valid. |
| PA-02 | chat-room.tsx 88–100, 394–399, 436–469 | Modal dapat dibuka lewat mode assessment. Pertanyaan kosong dikirim sebagai undefined sehingga komponen memakai DEFAULT_QUESTIONS di src/components/patient/chat/InSessionAssessmentModal.tsx 33–58. Kondisi pengiriman dapat dilewati tetapi baris 465–468 tetap menandai selesai. | Pasien dapat melihat pertanyaan yang berbeda dari instrumen sesi, atau konfirmasi tanpa jawaban terkirim. Uji pemuatan lambat, instrumen gagal, ID kosong dan asesmen kedua. |
| PA-03 | checkout.tsx 79–89, 143–150, 231–239, 509–518, 564–570 | Durasi awal ditetapkan 60. Harga cadangan 25.000, 45.000 atau 150.000. Biaya tambahan menggunakan angka tetap bila biaya kanal kosong. Ringkasan tetap muncul ketika data dimuat atau gagal. | Total lokal dapat berbeda dari tagihan dan nominal yang dipakai untuk meminta daftar metode. Bandingkan biaya, diskon dan total server pada ketiga jenis tagihan. |
| PA-04 | checkout.tsx 94–108, 350–365, 415–416, 458–471 | Saat melewati batas waktu, sinkronisasi gagal diabaikan. Hasil muat ulang dianggap lunas berdasarkan status saja tanpa membandingkan ulang ID dan jenis pesanan. Setelah pembuatan, hanya ID konsultasi baru yang disalin. | Pergantian pesanan di konsultasi yang sama dapat mengarahkan ke tahap salah. Uji pesanan awal dan perpanjangan bergantian, termasuk webhook terlambat. |
| PA-05 | dashboard.tsx 139–184, 198–211, 552–588, 617–637 | Sesi aktif dipilih dari seluruh riwayat secara terpisah dari tiket. Nama dapat berasal dari ruang tunggu. ACTIVE dianggap lunas dan UI menyatakan pembayaran terkonfirmasi. Kegagalan memuat tagihan tidak dibedakan dari menunggu pembayaran. | Nama, pembayaran, dan sesi yang dibuka bisa tidak selaras. Bandingkan tiket baru, transaksi lama dan jadwal lanjutan yang belum mulai. |
| PA-06 | dashboard.tsx 103–110, 206–207, 500–511, 780–790 dan matching.tsx 68–73, 404–415, 454–463 | Matching menangani 404 sebagai belum ada antrean. Dashboard menuntut data ruang tunggu dan menghalangi triase bila query gagal. Hook src/hooks/queries/triage.ts 27–37 meneruskan kegagalan. | Bila staging mengembalikan 404 untuk pasien baru, pasien dapat terhenti sebelum triase. Verifikasi perilaku aktual 404 dan respons sukses tanpa tiket. |
| PA-07 | history.tsx 56–69, 93–124, 139–150, 181–190, 249–279 | Jika ID yang diminta berubah dan tidak ditemukan, snapshot lama tetap dipakai. Checkout memilih ID praktisi dari sesi aktif terbaru, meskipun konsultasinya berasal dari item lain. Refund dapat menerima ID literal detail-session. | Detail, aksi hasil atau pengembalian dana berisiko memakai konteks berbeda. Uji perpindahan A → B saat data B terlambat atau kosong. |
| PA-08 | matching.tsx 75–85, 214–232, 276–282 | Pemeriksaan kesamaan triageId hanya untuk tombol lanjut. Batal dan ulang mengambil ID dari ruang tunggu tanpa memeriksa triase yang sedang dibuka. | Tampilan usang berpotensi membatalkan pencarian baru. Uji membuka tiket A ketika ruang tunggu sudah mengembalikan B. |
| PA-09 | matching.tsx 161–188, 212, 480–504, 625, 722–751 | Cabang tiket kedaluwarsa hanya ada dalam tampilan sudah cocok. Jika status kedaluwarsa tanpa praktisi atau sesi, syarat tampilan mencari masih terpenuhi. Status batal juga tidak memiliki cabang akhir sendiri. | Pengguna dapat terus menunggu tiket yang telah berakhir. Uji setiap status akhir dengan dan tanpa alokasi, lalu periksa penghentian polling. |
| PA-10 | onboarding.tsx 83, 240–265, 601–615 | Jenis kelamin awal otomatis dipilih. Nomor rekam medis dibentuk acak dengan ruang empat digit per tahun. NIK menjadi ID asuransi jika BPJS kosong. src/api/patient.service.ts 123–135 meneruskan payload. Skema staging CreatePatientDto mewajibkan nomor rekam medis dan ID asuransi serta hanya memuat BPJS. | Ada risiko data tak sesuai atau nomor bertabrakan. Konfirmasikan sumber nomor dan aturan ID asuransi dengan tim BE. Jangan menghapus kolom wajib tanpa kontrak yang mendukung. |

### P1 · Navigasi, pemulihan dan efisiensi

| ID | Lokasi | Bukti dan dampak |
|---|---|---|
| PA-11 | assessment-result.tsx 99–119, 163–184, 220–258, 382–394 | Setelah persetujuan Didit, navigasi berjalan sebelum pemeriksaan status selesai. Tombol matching tetap tampil jika triageId kosong. Jenis, tingkat, disposisi dan notes dirender langsung. Konfirmasi lingkup data yang boleh tampil dan bedakan memuat, kosong serta gagal. |
| PA-12 | chat-room.tsx 118–127, 238–251, 275–315, 425–431 | Interval setiap detik memperbarui layar penuh tanpa periksa fokus. Waktu mulai masa depan dapat membuat sisa melebihi durasi. Suara dan video menuju rute sama, lampiran hanya memicu pemberitahuan. Uji jam perangkat, status selesai dan aksi yang tersedia. |
| PA-13 | checkout.tsx 116, 165–176, 184–194, 217–229, 392–414 | Metode dapat kembali ke VA_BCA meski tidak ada metode tersedia. Profil yang belum dimuat dapat dianggap psikolog terverifikasi dan dikirim sebagai PSYCHOLOGIST. Periksa akun psikiater saat data profil terlambat. |
| PA-14 | community-detail.tsx 26–44, 98–125 | Error detail tampak seperti posting hilang dan balasan gagal tampak kosong. step edit langsung membuka editor tanpa pemeriksaan kepemilikan di layar. Uji hak tampilan dan pemulihan jaringan secara terpisah. |
| PA-15 | community.tsx 54–90, 108–113, 158–164, 194–196 | guest dapat menandai pembuatan dan penghapusan berhasil tanpa mutasi. Detail mengabaikan parameter yang sama. Muat lagi hanya melakukan refetch, tanpa kursor atau halaman berikutnya pada src/hooks/queries/community.ts 12–18. |
| PA-16 | dashboard.tsx 89, 139–147, 205, 325–332, 534–539, 815–852, 956–969 | Pilihan suasana hati dimulai dari Tenang dan hanya disimpan lokal. Cabang kedaluwarsa di dalam kondisi antrean aktif tidak terjangkau. Panggilan bantuan menelan kegagalan pembukaan dialer dan label ekstensi tidak disertai langkah tambahan. Verifikasi materi bantuan secara terpisah. |
| PA-17 | edit-profile.tsx 34–40, 45–51, 82–127, 189–206 | Format tanggal tanpa validasi kalender, guest mengembalikan sukses tanpa penyimpanan. Profil yang masih dimuat dapat dianggap belum aktif. Kamera dan galeri hanya memunculkan dialog. |
| PA-18 | follow-ups.tsx 62–76, 93–100, 129–146, 198–207, 216–235 | Rekomendasi diambil dengan find pertama tanpa filter masa berlaku. Tanggal awal besok dikonversi ke UTC, sementara pemilih menyusun tanggal lokal di src/components/patient/follow-ups/FollowUpSchedulePickerView.tsx 45–64. Kegagalan query tampak seperti slot kosong. Aksi kalender membuka lembar berbagi. |
| PA-19 | help.tsx 10–25 dan community.tsx 33–39, 167–174 | Tab krisis cocok dengan resolver komunitas. Parameter guest ikut diteruskan. Setelah kembali ke daftar, aksi komunitas berpotensi tetap masuk jalur simulasi. |
| PA-20 | history.tsx 34–54, 111–124, 152–157, 225–236, 343–376 | Query gagal atau memuat menjadi daftar kosong. Status kosong dianggap FINISHED dan sesi batal tidak ikut daftar selesai. Status publikasi dapat mengaktifkan hasil saat rincian pasien belum tersedia. Uji status daftar dan detail pada sesi yang sama. |
| PA-21 | matching.tsx 197–210, 249–274, 301–332, 502–519, 552–570, 672–676 | Direktori, profil dan riwayat dibaca bersamaan. Durasi dapat berasal dari sesi terdahulu. Posisi, perkiraan tunggu serta kredensial memakai nilai atau klaim tetap. Kesalahan pembacaan tagihan mengarahkan ke checkout. |
| PA-22 | notifications.tsx 19–53 | Daftar selalu memakai array kosong. Tanpa guest, daftar ditandai unavailable dan tombol pengaturan hilang, termasuk bila view=settings. Cocokkan daftar, jumlah belum dibaca dan preferensi dengan kontrak. |
| PA-23 | onboarding.tsx 79–108, 193–226, 281–289, 456–510 | Formulir memakai state komponen. Pesan menyatakan tersimpan tanpa bukti pemulihan setelah layar dibuat ulang. Data identitas yang hadir dapat mengalahkan isian bahkan saat field masih dapat diedit. Validasi tanggal hanya memeriksa awalan. |

## Catatan untuk audit lanjutan

- `chat-room.tsx` 65–69 dan `checkout.tsx` 71–72 memanggil `src/utils/payment-simulation.ts` 6–11 yang mensyaratkan akun tidak terautentikasi. Layout pasien juga memeriksa sesi. Keberadaan kode simulasi tersebut belum membuktikan bahwa pengguna login dapat mengaktifkannya. Kondisi berbeda ditemukan pada assessment-result, matching, edit-profile dan community yang membaca parameter secara langsung.
- `follow-ups.tsx` 148–179 sudah memisahkan ID sesi anak ketika mengubah jadwal, mengirim ID pesanan dari booking ke checkout, dan memeriksa jadwal hasil perubahan. Ini bukti kode, sementara konfirmasi transaksi dan pemulihan koneksi membutuhkan Expo.
- Keluhan durasi di rekaman praktisi belum dapat dinyatakan berasal dari penghitung pasien. PA-12 hanya menerangkan risiko pada layar pasien.
