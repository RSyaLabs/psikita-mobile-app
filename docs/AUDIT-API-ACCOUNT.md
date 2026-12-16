# Fase 0 • AUD-05 dan AUD-10 • API akun, profil dan transport

Pembacaan manual sembilan berkas pada branch tarisrizki, 14 Desember 2026. Total 2379 baris logis. Jalur relatif terhadap mobile, sidik 12 karakter pertama SHA-256. Perbandingan statis menggunakan staging-openapi.json lokal. Perilaku staging dan dampak di Expo belum diuji. Keputusan di bawah merupakan usulan.

| Berkas | Baris | Sidik | Keputusan | Fungsi |
|---|---:|---|---|---|
| src/api/auth.service.ts | 389 | 3d13e2a74223 | Perbaiki | Login, registrasi, identitas, sesi dan pemulihan akun |
| src/api/avatar.service.ts | 56 | 7769cc42828d | Perbaiki | Baca, unggah dan hapus avatar |
| src/api/identity-verification.service.ts | 110 | f08b23bd41ca | Perbaiki | Status identitas dan pembuatan sesi Didit |
| src/api/patient.service.ts | 241 | 4d0a923978d8 | Perbaiki | Profil pasien, konteks dan hasil konsultasi |
| src/api/practitioner.service.ts | 597 | a24d83d11aab | Perbaiki | Profil praktisi, direktori, kompetensi dan jadwal |
| src/api/community.service.ts | 117 | 0929d676bf61 | Perbaiki | Daftar, balasan dan perubahan posting |
| src/api/client.ts | 690 | 7b0e7f7017c9 | Perbaiki | HTTP, penyimpanan sesi, pembaruan sesi dan kegagalan jaringan |
| src/api/response.ts | 157 | 83fd3272c275 | Perbaiki | Validasi respons, koleksi, paginasi dan parameter |
| src/api/index.ts | 22 | 020f372b7bdc | Pertahankan | Ekspor modul API |

## Prioritas alur konsultasi

- **P0 • patient.service.ts 78–106, 197–221.** GET /patient/me/results mengubah wadah tak dikenal menjadi daftar kosong. Satu entri yang gagal diparsing bisa menggagalkan seluruh daftar. PatientConsultationResultDto mewajibkan patientFacingAdvice, tetapi adaptor mengizinkan string kosong sebagai pengganti. src/hooks/queries/patient.ts 77–88 memeriksa hasil tiap lima detik berdasarkan kecocokan ID. Akibatnya respons rusak bisa terlihat seperti menunggu hasil atau menghentikan pemeriksaan dengan saran kosong. GET /patient/me/results/{consultationId} memeriksa masukan tanpa mencocokkan ID balasan. Uji daftar kosong yang sah, bentuk salah, saran hilang dan ID berbeda secara terpisah.
- **P0 • practitioner.service.ts 229–275, 387–444.** app/(practitioner)/practitioner/profile.tsx 120 memanggil getMySchedules dengan ID profil. Cabang ini meminta GET /practitioner/{practitionerId}/schedules yang menghasilkan slot harian PractitionerAvailableSlotsResponseDto. Adaptor membentuk jadwal mingguan WAR_ROOM_DUTY dengan nilai pengganti Senin, zona Jakarta, tersedia dan pengecualian kosong. PUT /practitioner/me/schedules berisiko menyimpan jadwal hasil konversi yang keliru. Bandingkan pembacaan GET /practitioner/me/schedules dan GET /practitioner/{practitionerId}/schedule-overview dengan jadwal mingguan asli sebelum mengizinkan penyimpanan. Belum ada bukti kehilangan data aktual.
- **P0 • practitioner.service.ts 66–141, 339–344, 475–487.** GET /practitioner/me dan GET /practitioner/{practitionerId} melewati adaptor yang membaca psychiatristProfile.canPrescribe tanpa meneruskannya. Dokumen PractitionerResponseDto juga tidak diteruskan. Layar tidak dapat menentukan izin resep dari keluaran ini saja. Pertahankan keputusan server, uji nilai benar, salah dan tidak tersedia. POST /practitioner/{practitionerId}/documents belum memiliki fungsi unggah di berkas ini.
- **P1 • practitioner.service.ts 305–334.** hasPractitionerProfileForToken mengembalikan false juga ketika jaringan gagal. src/hooks/queries/auth.ts 38–51 berisiko mengarahkan akun tanpa peran eksplisit ke jalur pasien. Bedakan profil yang memang tidak ada dari kegagalan sementara.

## Akun dan verifikasi

- **auth.service.ts 27–60, 116–195.** Skema login membuang expiresIn dan isNewUser yang diwajibkan TokenResponseDto. Pemanggil tidak bisa memakai durasi dan status pengguna baru dari kontrak. Uji login sandi, verifikasi OTP dan Google dengan respons yang sama. Login sandi dan Google mengaktifkan pengulangan setelah batas waktu. Pastikan dampak pengulangan sebelum mempertahankannya.
- **auth.service.ts 200–267, 298–303.** Ada dua implementasi DELETE /user/me dengan validasi berbeda. Satukan setelah memetakan pemanggil. GET /user/identities dapat menyamarkan bentuk tidak valid sebagai daftar kosong sehingga identitas terhubung terlihat hilang.
- **auth.service.ts 272–293, 308–352.** Pemulihan memakai POST /auth/password/forgot dan /auth/password/reset. GET /auth/sessions membaca sesi pribadi, sedangkan DELETE /user/{userId}/sessions merupakan operasi admin. Jangan mengandalkannya sebagai fungsi keluar perangkat lain. PUT /user/password hanya mengirim password sesuai SetOrUpdatePasswordDto meskipun tipe menerima oldPassword. Cocokkan janji UI security.tsx 121–150 dengan operasi nyata. Pembaruan sesi 329–336 juga memiliki implementasi terpisah di client.ts 191–253.
- **avatar.service.ts 11–55.** GET /avatar/me dan /avatar/{userId} mengizinkan url bernilai null. POST /avatar/me membutuhkan key dan url. Adaptor bersama mengembalikan string kosong jika url hilang dan tidak mewajibkan key. Unggahan dengan respons rusak sulit dibedakan dari akun tanpa avatar. Pisahkan validasi baca dan unggah.
- **identity-verification.service.ts 5–10, 24–45, 71–89.** GET /identity/verification/me menerima objek termasuk array tanpa menjalankan skema status. Nilai hilang atau 404 dapat menjadi NOT_STARTED. Pengguna berisiko mengulang verifikasi. Uji NOT_STARTED, PENDING, VERIFIED dan respons rusak. Pastikan arti 404 dengan BE.
- **identity-verification.service.ts 52–65, 95–109.** POST /identity/verification/didit/session dan /practitioner/{practitionerId}/verify-identity mengulang permintaan saat batas waktu terlampaui. Konfirmasi idempotensi dan tangani sessionToken wajib yang hilang sebelum membuka halaman verifikasi.

## Profil dan komunitas

- **patient.service.ts 15–49, 113–174, 179–192, 223–240.** Adaptor profil membuang bagian nama, alasan verifikasi dan waktu pembaruan. Saat POST /patient atau PUT /patient/{patientId}, pemecahan nama lengkap dapat menggandakan nama tunggal. Filter fullName GET /patient tidak tercantum dalam spesifikasi lokal. GET dan PUT /patient/me/context-profile memakai objek tanpa validasi lengkap, sehingga respons rusak dapat terlihat sebagai profil kosong.
- **practitioner.service.ts 143–215, 349–385, 449–470.** Direktori mengisi VERIFIED dan userId dari ID praktisi meski PractitionerDirectoryItemDto tidak menjamin keduanya. Filter verificationStatus tidak terdokumentasi di GET /practitioner. Hapus ketergantungan pemesanan manual setelah menelusuri pemanggil. POST /practitioner juga memecah nama. PUT profil memakai Partial<CreatePractitionerDto> yang belum menjamin kesesuaian dengan UpdatePractitionerDto.
- **practitioner.service.ts 492–596.** Pisahkan aksi ketersediaan dari persetujuan dan penolakan admin. GET dan PUT /practitioners/{id}/competency-profile memakai tipe longgar sehingga perubahan bentuk respons bisa lolos. Pertahankan pengelolaan pengecualian jadwal di /practitioner/me/schedules/exceptions saat memisahkan fungsi jadwal.
- **community.service.ts 43–69.** GET /posts dan /posts/{id}/replies tidak mengirim limit dan offset. Bentuk tidak sesuai dapat menjadi daftar kosong. PostResponseDto tidak menjamin judul atau kategori yang diharapkan klien. Filter meloloskan entri tanpa kategori. Uji halaman kedua dan data tanpa kategori.
- **community.service.ts 71–116.** POST /posts memotong isi menjadi 280 karakter dan tidak mengirim isAnonymous yang tidak ada di CreatePostDto. Jangan menjanjikan anonimitas tanpa dukungan server. Beri tahu pengguna sebelum teks dipotong. Validasi balasan PATCH dan DELETE sesuai kontrak.

## Infrastruktur

- **client.ts 18–24, 51–57, 82–103.** Konfigurasi kosong memakai staging. Pastikan konfigurasi produksi eksplisit. Antrean penyimpanan menyerap kegagalan sehingga pemanggil setAuthTokens dapat menganggap sesi tersimpan padahal pemulihan berikutnya bisa gagal.
- **client.ts 191–253, 419–489, 519–537, 571–588.** Pembaruan sesi bersama memakai fetch tanpa batas waktu seperti yang dipasang pada permintaan biasa. Jika tertahan, permintaan lain dapat terus menunggu. Satukan penanganan 401 dan uji beberapa permintaan bersamaan. Pertahankan perlakuan FormData 451–457 untuk unggahan.
- **client.ts 354–401, 491–501, 631–648.** Pemrosesan kesalahan menggabungkan pesan mentah dan tidak membaca code secara langsung. Pemanggil berisiko kehilangan alasan penolakan klinis atau menampilkan teks teknis berbahasa Inggris. Pertahankan kode terstruktur untuk keputusan UI dan petakan pesan pengguna secara terpisah.
- **response.ts 3–42, 79–91 dan client.ts 519–546, 590–607, 674–690.** Kesalahan validasi menjadi INVALID_RESPONSE tanpa jalur bidang. Tambahkan lokasi bidang tanpa isi data untuk diagnosis internal. healthAdapter menerima undefined sebagai sukses meski HealthLiveResponse memerlukan status. Uji GET /health/live dengan body kosong dan bedakan dari operasi tanpa konten.
- **response.ts 93–106, 129–157 dan index.ts 1–22.** Pertahankan adaptor koleksi, paginasi dan parameter untuk layanan yang sesuai kontraknya. Ekspor terpusat masih menghubungkan banyak layanan. Migrasikan pemanggil ke impor langsung sebelum menghapus ekspor.
