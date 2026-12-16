# Fase 0 • AUD-08 • Suite 01–10

Pembacaan manual pada branch tarisrizki, 14 Desember 2026. Total 2308 baris logis dan 123 kasus berdasarkan deklarasi, termasuk delapan variasi it.each pada suite 04. Jalur relatif terhadap mobile. Sidik adalah 12 karakter pertama SHA-256. Audit statis ini tidak menjalankan Jest atau mengubah tes. Keputusan berlaku untuk fase berikutnya.

| Berkas | Baris | Sidik | Keputusan | Fungsi |
|---|---:|---|---|---|
| __tests__/01-seraphany-api-contracts.test.ts | 623 | cc1e30d749a4 | Perbaiki | Kontrak HTTP, sesi, profil, triase, komunitas dan booking (28 kasus) |
| __tests__/02-didit-kyc-sdk.test.ts | 227 | fbd496e34e2c | Perbaiki | Didit native dan browser (8 kasus) |
| __tests__/03-seraphany-routes-parity.test.ts | 92 | 7f46676979d5 | Pertahankan | Integritas daftar rute dan layout (5 kasus) |
| __tests__/04-seraphany-clinical-domain.test.ts | 171 | 2e722e0b6def | Perbaiki | Kapabilitas, riwayat, status dan asesmen (16 kasus) |
| __tests__/05-seraphany-brand-typography.test.ts | 134 | 48e4285ed4fd | Perbaiki | Warna, manifest dan pemeriksaan teks (9 kasus) |
| __tests__/06-seraphany-utils.test.ts | 151 | 3265b50665a1 | Perbaiki | Rupiah, nama, waktu dan pemformatan data sesi (17 kasus) |
| __tests__/07-ssl-spki-pinning.test.ts | 168 | 654195493739 | Perbaiki | Konfigurasi jaringan dan penanganan pesan (12 kasus) |
| __tests__/08-duitku-checkout-and-billing.test.ts | 295 | 5b708f2d2d6d | Perbaiki | Metode Duitku, tagihan dan checkout (9 kasus) |
| __tests__/09-refund-case-lifecycle.test.ts | 246 | d08916f96ff1 | Perbaiki | Tujuan, pengajuan dan pelacakan refund (9 kasus) |
| __tests__/10-practitioner-payout-bank.test.ts | 201 | eefabfd30ea6 | Perbaiki | Rekening pencairan praktisi dan validasi (10 kasus) |

## Temuan dan cakupan yang perlu ditambahkan

**01 • Kontrak API.** Baris 13–61 menguji sesi dalam memori dengan penyimpanan yang selalu berhasil. Pemulihan setelah aplikasi ditutup dan kegagalan simpan belum teruji. Baris 26–29 dan 89–99 mengunci alamat staging. Pisahkan konfigurasi lingkungan dari validasi header. Baris 141–260 menguji respons kesehatan termasuk 204 yang dianggap sehat, sejalan dengan src/api/response.ts 79–91 tetapi perlu diselaraskan dengan status wajib pada HealthLiveResponse. Baris 263–439 dan 532–589 mempertahankan pemeriksaan permintaan KYC, profil dan komunitas. Tambah respons rusak dan nama satu kata. Baris 442–512 memeriksa keluaran triase tanpa memastikan tes mandiri tidak masuk antrean. Baris 591–621 hanya memeriksa awalan kunci booking dan dua ID. src/api/followup.service.ts 34–60 menghitung kunci dari waktu slot dan memiliki operasi pelepasan. Uji pengulangan slot yang sama, slot berbeda, masa tahan tak valid dan pelepasan agar booking sementara tidak dianggap terkonfirmasi.

**02 • Didit.** Baris 41–126 memeriksa persetujuan, penundaan, penolakan dan pembatalan. Baris 128–225 memeriksa pengalihan tetapi Linking selalu berhasil pada 5–10. src/services/didit-kyc.ts 81–93 dan 170–231 memiliki batas 35 detik dan beberapa jalur pembukaan ulang. Uji SDK belum selesai, hasil terlambat, modul tidak tersedia dan browser gagal. Pastikan hanya satu pengalihan serta pesan pengguna yang sesuai. Baris 216–224 mengunci istilah teknis dalam pesan.

**03 • Rute.** Baris 24–42 memeriksa kesetaraan dua arah dengan berkas layar dan melarang dua jalur pemesanan manual. Baris 44–91 menguji lokasi per kelompok dan layout. Pertahankan sebagai pemeriksaan statis. Masih diperlukan interaksi dari hasil asesmen menuju matching serta tombol kembali agar kesalahan tujuan dan parameter terlihat.

**04 • Domain klinis.** Baris 17–57 menggandakan peta src/config/capabilities.ts 15–24. chatWrite berstatus tidak tersedia, sedangkan src/services/chat-socket.ts 250–315 memiliki jalur kirim sendiri. Kelulusan pengujian ini tidak membuktikan akses kirim pada sesi aktif. Baris 60–110 menguji label dan filter. Tambahkan kombinasi sesi selesai dengan hasil tertunda atau terkirim. Baris 141–159 hanya mengubah level dan NaN meski judul juga menjanjikan disposition salah dan skor hilang. Uji tiap bidang secara terpisah.

**05 • Identitas visual.** Baris 7–46 layak dipisahkan sebagai regresi palet dan manifest. Baris 49–132 mencari dua pola teks di seluruh sumber. Komentar dapat memicu kegagalan sementara ukuran langsung melalui gaya dapat lolos. Jadikan aturan sumber terpisah dan periksa ukuran efektif, skala huruf serta keterbacaan melalui render dan Expo.

**06 • Utilitas.** Baris 13–51 dan 65–85 menguji konversi dan nama. Tambah nilai tepat di batas nominal. Baris 54–58 menerima string apa pun selain satu pesan cadangan. Kesalahan zona waktu atau string kosong bisa lolos. Bekukan waktu dan periksa jam serta menit. Baris 88–99 memakai dua contoh ASCII sehingga belum menguji teks multibita. Baris 131–149 perlu kasus tepat saat kedaluwarsa.

**07 • Konfigurasi jaringan.** Baris 11–61 dan 71–141 menguji katalog serta keluaran plugin secara lokal. Baris 63–68 membandingkan nilai tetap meski judul menyebut server aktif. Ganti nama agar hasil tidak disalahartikan sebagai validasi langsung. Baris 143–167 mempertahankan pemeriksaan penyamaran namun mewajibkan nama host dan istilah teknis sesuai src/config/security.ts 150–155. Pisahkan diagnostik internal dari tampilan pengguna.

**08 • Pembayaran.** Baris 88–126 memeriksa katalog dan skema. Baris 129–185 meminta INITIAL tetapi contoh respons mengirim INITIAL_ASSESSMENT. src/api/payment.service.ts 243 menerima string umum. Tes tidak memeriksa jenis hasil atau konteks yang dijanjikan judul. Baris 187–258 membuat konteks sendiri sehingga hubungan tagihan keluaran dengan checkout bisa rusak tanpa terdeteksi. Gunakan konteks dari layanan, uji ketidaksesuaian sesi serta INITIAL, EXTENSION dan FOLLOW_UP. Baris 261–279 hanya membandingkan dua masukan identik. Tambah perubahan sesi dan percobaan berulang. Ganti pembacaan sumber 282–294 dengan render pemilih metode, pilihan nonaktif dan klik ganda.

**09 • Refund.** Baris 24–66 menguji tujuan sebagai sukses meskipun src/api/refund.service.ts 137–140 menandai layanan khusus admin. Pisahkan dari alur pasien dan uji bahwa layar pasien tidak memanggilnya. Baris 88–131 memeriksa isi permintaan dan panjang ID sesuai validasi 117–124. Baris 133–153 menerima semua ApiError sehingga kegagalan selain konflik dapat lolos. Tegaskan 409, pesan pemulihan dan tidak ada pengajuan kedua. Baris 156–233 menguji daftar dan detail dengan mock yang mengabaikan URL. Verifikasi ID pada permintaan dan keterkaitan pembayaran. Pertahankan pemeriksaan penyamaran 236–244.

**10 • Pencairan.** Baris 35–149 menguji status, isi simpan dan validasi rekening tetapi tidak memeriksa metode dan URL dari src/api/payout.service.ts 113–128. Pisahkan kasus nama kosong dari kode bank kosong. Baris 151–183 merupakan pemeriksaan statis tiga potongan teks. Lengkapi dengan pemeriksaan permintaan aktual dari interaksi layar. Pertahankan penyamaran 185–193. Baris 195–200 hanya memeriksa tipe ekspor. Render hook dengan QueryClient terisolasi, uji enabled, pemuatan ulang setelah simpan, dan penghentian retry pada 403 atau 404 sesuai src/hooks/queries/payout.ts 15–29.

## Urutan fase pengujian

Awali dengan pemblokiran jaringan nyata secara global dan respons tak terduga yang langsung menggagalkan tes. Prioritaskan triase, booking, akses chat dan hubungan tagihan dengan transaksi pada 01, 04 dan 08. Pisahkan pemeriksaan konfigurasi pada 03, 05, 07 dan 10 dari regresi perilaku. Pertahankan kasus lama yang valid hingga penggantinya terbukti menangkap kegagalan.
