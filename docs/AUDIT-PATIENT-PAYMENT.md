# AUD-03 · Pembayaran dan dokumen pasien

14 Desember 2026, branch `tarisrizki`, basis `64cb002` beserta perubahan lokal. Seluruh 1.885 baris dalam empat file di `mobile/app/(patient)/patient/` dibaca manual. Referensi `src/` relatif terhadap mobile. Penilaian di bawah berdasarkan aliran data pada kode. Transaksi dan hak akses staging belum diuji dalam audit ini.

## Peta rute dan klasifikasi

| Berkas | Baris | Klasifikasi | Alur |
|---|---:|---|---|
| payment-regular.tsx | 993 | Perbaiki dan pecah | Checkout → instruksi VA, QRIS atau dompet elektronik → pemeriksaan status → gagal, kedaluwarsa atau invoice → chat, hasil atau riwayat tindak lanjut. Ulang transaksi menuju checkout. |
| payment-bpjs.tsx | 323 | Perbaiki | ID konsultasi → tagihan dan profil pasien → permintaan verifikasi kepesertaan → tombol lanjut ke chat. Kembali ke checkout. |
| prescription.tsx | 353 | Perbaiki | Daftar hasil pasien → kartu resep dan modal apotek. Kembali ke riwayat. |
| referral.tsx | 216 | Perbaiki | ID konsultasi → rujukan dan fasilitas → bagikan ringkasan atau buka modal pendampingan. Kembali ke profil. |

Penelusuran `ROUTES.PATIENT` dan literal rute di app serta src tidak menemukan pemanggil langsung menuju payment-bpjs, prescription atau referral selain deklarasi. Layar hasil belum mengaitkan kedua dokumen. Telusuri tautan dinamis dan notifikasi sebelum mengambil keputusan penghapusan. Rute yang terdaftar saja belum membuktikan pasien dapat menemukannya melalui menu.

## P0 · Kebenaran transaksi dan status dokumen

| ID | Lokasi | Bukti | Dampak dan uji yang diperlukan |
|---|---|---|---|
| PP-01 | payment-regular.tsx 278–297, 420–434 | Kegagalan apa pun saat memuat transaksi yang sudah memiliki paymentId mengembalikan false dan langsung diikuti handleCreatePayment. | Putus jaringan dapat memicu percobaan pembuatan pembayaran kedua. Belum ada bukti transaksi ganda di server. Simulasikan timeout lalu pulihkan transaksi lama. |
| PP-02 | payment-regular.tsx 125–134, 218–233, 325–341, 538–572, 896–944 | State layar diberi kunci ID konsultasi. Pemulihan konflik mengambil pembayaran dari tagihan terkini tanpa membandingkan ID dengan tagihan yang dibuka. Pemeriksaan menerima PAID pada latestOrder, sementara invoice dicari dengan paymentResult.id. | Bila pesanan berubah pada konsultasi sama, instruksi dan rincian invoice dapat berasal dari transaksi berbeda. Uji dua tagihan pada sesi sama dan respons lama yang datang terakhir. |
| PP-03 | payment-regular.tsx 401–413, 691–707, 896–944 | Jika penelusuran paymentId gagal pada tagihan lunas, error diabaikan. Layar tetap menuju invoice. Tanggal dapat menjadi Hari ini, nomor dapat menjadi ID pembayaran, total dapat berasal dari parameter navigasi. Batas waktu instruksi tanpa expiry memakai teks 24 jam dan penghitung 900 detik. | Bukti transaksi dan tenggat dapat bertentangan dengan server. Uji invoice terlambat, total kosong, instruksi tidak lengkap dan kedaluwarsa tanpa timestamp. |
| PP-04 | payment-regular.tsx 970–986 dan checkout.tsx 79–102, 376–415 | Ulang dari layar kedaluwarsa hanya meneruskan ID sesi dan nama. Parameter overtime, ID pesanan lanjutan dan batas penahanan slot tidak dipertahankan. Checkout tanpa overtime memilih INITIAL dan hanya mengenali FOLLOW_UP dari parameter atau tagihan yang masih tersedia. | Percobaan ulang perpanjangan berpotensi menjadi transaksi awal. Jika tagihan lanjutan tidak lagi dikembalikan, jenisnya juga bisa hilang. Uji kedua jenis saat tagihan lama hilang. |
| PP-05 | payment-bpjs.tsx 80–83, 116–125, 288–318 | Tombol menuju chat bergantung pada sukses mutasi. src/api/payment.service.ts 398–401 dan 899–909 menerima respons tanpa isi lalu mengembalikan accepted dengan eligibility UNKNOWN. | Pengguna diarahkan ke chat meskipun sesi belum terbukti ditanggung. Hal ini tidak membuktikan server mengizinkan join. Uji verifikasi diterima, status belum diketahui, dan penolakan akses. |
| PP-06 | prescription.tsx 65–67, 143–177, 190–201, 267–273 | Semua hasil berkode ditampilkan. Instruksi penebusan bergantung pada keberadaan kode tanpa memeriksa status atau masa berlaku. Kartu pertama disorot sekalipun tidak ada resep aktif. | Resep kedaluwarsa, dicabut atau terpakai dapat tetap menawarkan penebusan. Uji daftar tanpa resep aktif, status hilang dan kedaluwarsa dengan kode masih ada. |
| PP-07 | referral.tsx 49–63, 92–110, 140, 145–180 | Banner rekomendasi dan status integrasi selalu dirender. src/components/patient/referral/ReferralBannerAlert.tsx 10–14 menetapkan rekomendasi tetap dan ReferralSatuSehatCard.tsx 11–14 menetapkan status tersambung. Pembagian surat hanya memeriksa keberadaan objek. | Pasien dapat melihat rekomendasi tanpa rujukan dan membagikan ringkasan sebelum status penerbitan dipastikan. Uji tanpa ID, gagal memuat, menunggu validasi, ditolak dan terbit. |
| PP-08 | referral.tsx 52–63, 157–165 dan src/api/prescription.service.ts 69–96, 166–175, 199–212 | Adapter menyalin ID alasan menjadi kode ICD-10, memilih elemen pertama, dan tidak menyediakan nama fasilitas atau nomor surat. Layar memakai ID internal dalam teks yang dibagikan. Fungsi permintaan surat tersedia tetapi tidak dipanggil. | Kode alasan berisiko disalahartikan sebagai diagnosis dan ringkasan lokal tampak seperti surat resmi. Verifikasi definisi alasan, ID sesi, status dan kontrak dokumen pasien dengan BE. |

## P1 · Pemulihan dan kejelasan tampilan

| ID | Lokasi | Bukti dan dampak |
|---|---|---|
| PP-09 | payment-regular.tsx 98–110, 154–195, 398–400, 684–707 | Kanal tak dikenal ditampilkan sebagai BCA. Mode URL diterima melalui cast dan nilai tanpa tampilan dapat menyebabkan layar kosong. Konteks tagihan yang tidak ditemukan dapat membiarkan instruksi terus memuat. |
| PP-10 | payment-regular.tsx 640–643, 663–674, 719–744, 880–892 | Polling aktif hanya dalam mode checking. Bila mode invoice belum memenuhi canShowInvoice, tampilan pemeriksaan muncul tanpa polling tersebut. Pembukaan tautan dompet hanya mensyaratkan string terisi. Uji tautan tidak valid dan kepulangan dari aplikasi pembayaran. |
| PP-11 | payment-bpjs.tsx 128–139, 183–187, 266–280 | Pesan permintaan telah dikirim tampil bahkan sebelum tombol diperiksa. Ketika tagihan belum tersedia, UI juga dapat meminta nomor kartu yang sudah diisi. |
| PP-12 | prescription.tsx 183–201, 240–265, 286–350 | Tidak ada parameter sesi untuk memusatkan dokumen. Layar kosong menjanjikan penerbitan otomatis. Gagal memuat tanpa tombol ulang, simpan nonaktif, progres kepatuhan nol tanpa data, dan aksi peta hanya menutup modal. |
| PP-13 | referral.tsx 49–55, 92–110, 121–134 | Pemuatan dan kegagalan tidak memiliki presentasi tersendiri. Pencarian fasilitas berjalan walau ID sesi kosong. Jarak nol atau tidak tersedia diterjemahkan menjadi Dalam kota. |

## Catatan batas bukti

Simulasi pembayaran masih berada di payment-regular.tsx 384–396 dan 453–516. Kondisinya berasal dari `isGuestPaymentPreview` yang juga memerlukan status tidak terautentikasi. Layout pasien mengarahkan pengguna tersebut ke login. Belum ada bukti jalur simulasi dapat dicapai pada akun pasien normal. Skrip pengujian maupun kode aplikasi tidak diubah oleh audit.
