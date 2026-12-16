# Fase 0 • AUD-06 • Utilitas mobile

Pembacaan manual lengkap pada branch tarisrizki mencakup 22 berkas. Jalur relatif terhadap mobile. Sidik memuat 12 karakter pertama SHA-256. Keputusan adalah rekomendasi untuk fase berikutnya. Analisis bersifat statis, tanpa pengujian Expo.

| Berkas | Baris | Sidik | Keputusan | Fungsi |
|---|---:|---|---|---|
| src/utils/action-error-message.ts | 13 | 9c45213e2711 | Pertahankan | Pesan kegagalan aksi yang ramah pengguna |
| src/utils/base64.ts | 119 | 1010fc375f0a | Perbaiki | Dekode base64url dan UTF-8 lintas platform |
| src/utils/diagnosis-draft.ts | 131 | c732a9777c35 | Perbaiki | Antrean simpan, pemulihan dan pembersihan draf klinis |
| src/utils/format.ts | 54 | beb39dfcf379 | Perbaiki | Rupiah, inisial dan waktu pesan |
| src/utils/haptics.ts | 43 | 40b75f95458f | Pertahankan | Umpan balik getar perangkat |
| src/utils/index.ts | 3 | a2427d67c6df | Pertahankan | Ekspor getaran, navigasi dan format |
| src/utils/jwt.ts | 53 | ead238ebc43b | Perbaiki | Pembacaan klaim akun dan waktu kedaluwarsa |
| src/utils/matching-allocation.ts | 27 | 69e673e392eb | Perbaiki | Resolusi sesi pasien dan praktisi dari tiket |
| src/utils/money-input.ts | 37 | a51c57494c3a | Perbaiki | Pembacaan input nominal dan batas nilai |
| src/utils/navigation.ts | 16 | 19b783f423a7 | Perbaiki | Kembali dari rute langsung atau riwayat |
| src/utils/payment-errors.ts | 12 | e6e0eff5ba3e | Perbaiki | Deteksi tagihan kedaluwarsa dari pesan |
| src/utils/payment-route.ts | 42 | 10d2569697aa | Perbaiki | Pemetaan parameter layar pembayaran |
| src/utils/payment-simulation.ts | 237 | 5bef4357c4f3 | Pindahkan | Katalog, instruksi dan hasil transaksi simulasi |
| src/utils/payment-url.ts | 28 | 26423dabb294 | Pertahankan | Penyaringan tautan checkout Duitku |
| src/utils/platformAlert.ts | 41 | a653a1db548c | Perbaiki | Dialog dan aksi lintas platform |
| src/utils/practitioner-session.ts | 234 | 5d5f1092ecde | Perbaiki | Status hasil, durasi, daftar sesi dan keputusan klinis |
| src/utils/profile-name.ts | 73 | 8d2e9008aafd | Perbaiki | Nama profil sementara dan status verifikasi |
| src/utils/qr-code.ts | 76 | be641b9c59e1 | Perbaiki | Deteksi URI dan matriks SVG QR |
| src/utils/server-value.ts | 21 | f61fb978d102 | Pertahankan | Representasi nilai kosong dari server |
| src/utils/storage.native.ts | 50 | 807fa47efa3a | Pertahankan | Penyimpanan native melalui Expo SecureStore |
| src/utils/storage.ts | 20 | f6d92c438ab2 | Perbaiki | Penyimpanan sementara web dan pengujian |
| src/utils/validation.ts | 36 | 9dbbb5716728 | Perbaiki | Validasi formulir akun dan registrasi praktisi |

## Temuan prioritas P0

### Pemulihan isian dan hasil praktisi

- diagnosis-draft.ts 11–30, 48–74. Model mencakup saran, diagnosis, keputusan dokumen, tugas dan batas waktu. Nilai tindak lanjut bawaan adalah benar, termasuk ketika data tersimpan tidak valid. Tugas tanpa judul dibuang meski frekuensinya sudah diisi. Uji pemulihan draf parsial tanpa mengubah keputusan praktisi.
- diagnosis-draft.ts 77–103. Penulisan sudah diurutkan per kunci. Autosave lama yang dilewati menghasilkan true seperti penulisan berhasil. Kegagalan menjadi false dan salinan dalam memori tetap ada. app/(practitioner)/practitioner/diagnosis.tsx 126–131 memisahkan kunci berdasarkan praktisi dan konsultasi, tetapi 257–266 mengabaikan hasil autosave. Isian terlihat pulih selama aplikasi masih hidup walau gagal disimpan ke perangkat.
- diagnosis-draft.ts 105–120. Pembacaan penyimpanan hanya memeriksa cache sebelum menunggu. Respons lama dapat masuk kembali ke Map setelah perubahan atau penghapusan. Kesalahan baca dan JSON rusak sama-sama menjadi null. diagnosis.tsx 152–174 melindungi state dari respons setelah layar ditutup, namun Map sudah diubah di utilitas. Uji baca tertunda, ubah isian, tutup lalu buka lagi.
- diagnosis-draft.ts 122–131. Penghapusan membuang hasil boolean antrean dan hanya mencakup kunci yang dimuat dalam memori. src/providers/AuthProvider.tsx 133, 246 memulai pembersihan tanpa menunggu. Setelah aplikasi dimulai ulang, draf perangkat yang belum dimuat bisa tertinggal saat logout. Uji pemulihan per pemilik dan penghapusan gagal sebelum menyatakan draf telah dibersihkan.
- storage.native.ts 14–50 membedakan kegagalan baca, tulis dan hapus dari keadaan kosong. Pertahankan implementasi native dan teruskan kegagalan sampai UI. storage.ts 6–20 memakai satu Map untuk web, termasuk draf melalui diagnosis-draft.ts 1, 101, 111. Muat ulang halaman menghapus semua salinan. Pisahkan kebijakan draf dan sesi web, hindari penyimpanan teks klinis polos, dan jelaskan bila draf hanya berlaku selama halaman terbuka.
- practitioner-session.ts 31–52. FINISHED dengan status hasil eksplisit ditangani, namun jika status hilang atau tak dikenal, note atau patientFacingAdvice cukup untuk menyimpulkan hasil terkirim. Catatan yang disimpan sebelum publikasi dapat memicu mode baca-saja dan menghentikan autosave di diagnosis.tsx 123–124, 257, 545. Uji FINISHED dengan catatan tersimpan tetapi publikasi belum terkonfirmasi, termasuk setelah respons hilang.
- practitioner-session.ts 54–117. Durasi di atas satu jam sudah ditampilkan dalam jam dan menit. WAITING yang memiliki startedAt masih dapat menampilkan Waktu habis karena perhitungan mendahului pemeriksaan WAITING. Durasi kosong diasumsikan 60 menit. Ulangi skenario video dengan status menunggu, sesi aktif lama dan overtime.
- practitioner-session.ts 124–183, 185–234. Waktu daftar memakai startedAt atau createdAt. Jika jadwal lanjutan berbeda dari waktu pembuatan, sesi dapat dikelompokkan ke hari yang salah. Ketika dua penanda dokumen benar, resep selalu didahulukan. Tanggal tinjau kosong atau tidak terbaca diganti 30 hari dari sekarang. Uji keputusan ambigu dan tanggal lokal yang dipulihkan agar pilihan klinis tidak dibuat otomatis.

### Matching

- matching-allocation.ts 8–26. Kedua peran sudah memakai fungsi yang sama di app/(patient)/patient/matching.tsx 170 dan app/(practitioner)/practitioner/war-room.tsx 228. Jalur alternatif membandingkan waktu dan menolak lebih dari satu kandidat. Akan tetapi sesi tanpa patientId lolos saat tiket memiliki identitas pasien. Dua sesi yang menyebut tiket sama dipilih dengan find sehingga urutan larik menentukan hasil. Uji kedua urutan, pasien tidak diketahui, tiket lama dan dua kandidat dengan waktu berdekatan. Tunda navigasi jika relasi tidak pasti.

### Pembayaran dan validitas tes

- payment-simulation.ts 6–11, 40–70, 76–188, 202–237. Status tamu dan parameter guest cukup untuk mengaktifkan preview di helper. Katalog, QR, nomor VA dan status SUCCESS dapat dibuat lokal. app/(patient)/patient/payment-regular.tsx 125, 150 menetapkan mode simulasi dari helper ini. checkout.tsx 71, chat-room.tsx 65 dan video-call.tsx 28 juga memakainya. Pindahkan data yang dibutuhkan ke fixture tes setelah memigrasikan pemanggil. Akses dari navigasi publik belum diuji.
- payment-route.ts 24–42. success dan invoice dipetakan ke checking dalam helper. Penjaga simulasi berbasis build diuji di __tests__/13-payment-and-invoice-flow.test.ts 26–27. Pencarian di app dan src tidak menemukan penggunaan helper rute ini dalam layar pembayaran. Tes itu tidak membuktikan perilaku rute tamu.
- payment-url.ts 3–28 memeriksa protokol, domain dan port untuk checkout Duitku. __tests__/13-payment-and-invoice-flow.test.ts 32–43 menguji fungsi secara terpisah. Tidak ditemukan pemanggil di app atau src. Verifikasi jalur pembukaan tautan dari komponen, lalu gunakan satu aturan konsisten dengan kanal resmi.
- payment-errors.ts 1–12 hanya mengenali susunan kata bahasa Inggris tertentu pada pesan error. Referensi ditemukan di __tests__/27-staging-qa-fixes.test.ts 104–110, tanpa pemanggil aplikasi yang ditemukan. Tes belum menjamin tagihan kedaluwarsa memicu pemulihan pada layar.
- qr-code.ts 21–40, 43–75 menganggap seluruh tautan HTTP atau HTTPS sebagai gambar dan tidak membuat matriks untuk tautan tersebut. Jika data berupa halaman checkout, gambar berisiko gagal dimuat. Uji terpisah untuk URL gambar, tautan checkout, data QR mentah serta kegagalan pengodean.

## Temuan pendukung P1

- action-error-message.ts 3–13 menangani 429, timeout dan gangguan koneksi tanpa mengeluarkan pesan server mentah. Pesan lain berasal dari pemanggil. Tinjau pesan cadangan pada aksi yang mungkin sudah tersimpan sebelum menyarankan mencoba lagi.
- base64.ts 52–77, 84–119 dapat berjalan tanpa Buffer. Jalur gagal menghasilkan null atau teks kosong, sedangkan String.fromCodePoint bisa melempar kesalahan. jwt.ts 31–45 sudah menangkap kesalahan dekode. Samakan hasil gagal sebelum memperluas penggunaan.
- jwt.ts 21–27, 47–53. Waktu kedaluwarsa opsional. Tanpa exp, utilitas tidak mengetahui batas waktu tetapi mengembalikan false. src/providers/AuthProvider.tsx 304, 309 memeriksa klaim kosong secara terpisah. Konfirmasi siklus pemulihan sesi saat waktu tidak tersedia.
- format.ts 5–26, 36–43, 49–54. Nilai uang kosong atau tak valid menjadi Rp 0. Teks 150.000 dibaca sebagai 150 oleh parseFloat. Nama berisi spasi dapat menghasilkan inisial kosong. Waktu pesan mengikuti zona perangkat. Pisahkan angka API, teks masukan lokal dan nilai yang belum dimuat.
- money-input.ts 8–36 menghapus semua pemisah sebelum memeriksa angka, sehingga 1,5 menjadi 15. __tests__/06-seraphany-utils.test.ts 67–77 mencakup pemisah ribuan dan karakter terlarang. Tidak ditemukan pemanggil di app atau src. Pastikan kebutuhan parser sebelum migrasi atau penghapusan.
- server-value.ts 13–21 mempertahankan nol dan false. Teks kosong atau spasi menjadi tanda kosong, berbeda dari komentar baris 4–7 untuk teks kosong. Selaraskan dokumentasi dan gunakan aturan konsisten untuk saldo.
- profile-name.ts 3–46, 49–73. Karakter surel tertentu diganti garis bawah dalam kunci. Dua alamat berbeda bisa mengarah ke kunci sama. Cache nama sementara tidak memiliki fungsi pembersihan di modul ini. Nama profil diutamakan di atas nama terverifikasi. Uji pergantian akun dan pembaruan profil.
- validation.ts 4–25, 27–35. Validasi sandi menjelaskan batas panjang dan karakter. Nama, STR, SIPP dan spesialisasi hanya diuji panjang minimum tanpa trim di skema. Teks spasi bisa lolos dan baru ditolak setelah pengiriman jika pemanggil tidak membersihkannya.
- navigation.ts 9–16 menangani rute langsung tanpa riwayat, tetapi fallbackRoute memakai as any sehingga rute yang dipindahkan tidak terdeteksi oleh pemeriksaan tipe. Uji kembali dari tautan langsung untuk kedua peran.
- platformAlert.ts 12–40. Dialog native menerima semua tombol. Versi web menyisakan satu aksi utama dan batal, memprioritaskan aksi destruktif serta menjalankan aksi tunggal setelah alert ditutup. Pilihan ketiga tidak dapat dijangkau. Hasil QA web perlu dibedakan dari Android.
- haptics.ts 9–43 melewati getaran pada web dan mengisolasi kegagalan native agar tindakan utama tetap berjalan. Pertahankan umpan balik visual untuk tindakan berhasil maupun gagal.
- index.ts 1–3 hanya mengekspor ulang haptics, navigation dan format. Pertahankan sampai pemanggil beralih ke impor langsung.
