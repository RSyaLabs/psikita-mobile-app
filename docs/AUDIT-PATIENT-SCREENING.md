# Fase 0 • Skrining, triase dan panggilan pasien

AUD-03, AUD-09, AUD-10 dan AUD-11. Dibaca manual pada 14 Desember 2026 di branch `tarisrizki`. Jumlah 1.285 baris. Jalur relatif terhadap `mobile/app/(patient)/patient`. Bukti berasal dari pembacaan kode, tanpa mengirim data ke staging. Sidik berkas memakai 12 digit pertama SHA-256.

## Klasifikasi dan peta navigasi

| Berkas | Baris | Sidik | Keputusan | Jalur |
|---|---:|---|---|---|
| self-screening.tsx | 1–286 | e9c56ee69c33 | Perbaiki | Katalog → pertanyaan → hasil atau riwayat → hasil. Kembali ke katalog lalu layar sebelumnya atau dashboard. Hasil membuka komunitas atau triase atas pilihan pasien. Bantuan krisis membuka komunitas dengan step crisis. |
| triage.tsx | 1–694 | 8208855a4262 | Perbaiki dan pisahkan | Pengantar → pertanyaan → tinjau dan edit → kirim → sukses → matching. Cabang assessment menuju assessment-result setelah pengiriman. Pengguna dapat membuka bantuan, pembatalan, verifikasi Didit atau onboarding. |
| video-call.tsx | 1–305 | f061fbc5f1d4 | Hapus dari alur pengguna saat implementasi SES-19 | Kontrol suara dan video di chat menuju layar yang sama. Kembali dan tombol chat menuju riwayat navigasi atau chat-room. Konfirmasi akhir menuju rating bila sesi FINISHED, selebihnya kembali ke chat. Evaluasi penghapusan berkas dan dependensi bersama saat seluruh pemanggil ditinjau. |

## Temuan skrining

| ID | Baris | Bukti dan dampak |
|---|---|---|
| S01 P0 | 77–86, 119–127, 193–198, 231–244 | Jika katalog kosong atau pengambilan formulir gagal, layar dapat menampilkan instrumen pertama dan pertanyaan contoh. Kode terpilih tetap dikirim dengan versi instrumen yang ditampilkan atau angka 1. Formulir dan instrumen yang dinilai bisa berbeda. Komponen ScreeningCatalogView baris 63 dan ScreeningQuestionView baris 102 juga memiliki data pengganti. |
| S02 P0 | 45, 104–106, 170–190, 200–216 | Parameter guest langsung mengaktifkan kategori lokal untuk berbagai instrumen. Pada jalur akun biasa, jumlah jawaban dipakai jika skor server tidak ada. Skor maksimal diasumsikan tiga kali banyak pertanyaan. Riwayat tanpa skor menjadi nol. Pengguna dapat melihat angka yang belum dikonfirmasi. Pembatasan layout pasien tetap berlaku. |
| S03 P0 | 31–35, 48–56, 65–75, 245–252 | Parameter step=result langsung memilih tampilan hasil dengan nilai awal 0, 0 dan tanda hubung. Layar belum mengharuskan ID atau hasil asesmen yang valid. |
| S04 P1 | 134–167 | Pilihan riwayat mengganti kode instrumen sebelum menunggu detail. Respons lambat dari pilihan pertama bisa mengganti hasil pilihan kedua, sementara judul masih milik pilihan kedua. Tidak ada pemeriksaan ID respons yang masih aktif. |
| S05 P1 | 193–226, 239–244 | Layar tidak mengirim status pengiriman ke formulir. ScreeningQuestionView baris 138 dan 260 hanya memeriksa jawaban. Di src/api/psychometrics.service.ts baris 307–330, setiap pengiriman memulai POST /patient/me/assessments lalu POST /patient/me/assessments/{id}/answers. Jika langkah kedua gagal, percobaan ulang memulai asesmen baru. |
| S06 P1 | 257–264, 276–281 | Tindakan konsultasi secara eksplisit membuka triase. Jalur pengiriman skrining memakai asesmen pribadi. Pertahankan pemisahan ini dan uji bahwa pengiriman mandiri tidak menciptakan matching. |

## Temuan triase

| ID | Baris | Bukti dan dampak |
|---|---|---|
| T01 P0 | 119–130, 176–185, 307–363 | Mode assessment dan guest masih memanggil useSubmitTriage sebelum memilih tujuan. Jalur guest dengan review bahkan mengisi jawaban contoh dan tetap membuka hasil saat pengiriman gagal. src/hooks/queries/triage.ts baris 80–91 meneruskan ke src/api/triage.service.ts baris 84–101 yang mengirim POST /triage. Pada checkout Core API, berkas src/modules/triage/application/commands/submit-triage/submit-triage.handler.ts versi HEAD baris 117–128 mencatat WarRoomCaseRequestedEvent. Ada risiko antrean tanpa niat berkonsultasi. Tombol dashboard baris 797 saat ini memakai mode consultation. |
| T02 P0 | 160–174, 193–200, 307–318, 489–515 | Parameter step dapat langsung memilih review atau langkah sukses. Nilai yang tidak dijawab berubah menjadi 0 sebelum dikirim. TriageReviewStep baris 119–121 hanya menonaktifkan pengiriman saat permintaan berlangsung. Langkah sukses dapat membuka matching tanpa triageId. |
| T03 P1 | 51–114, 132–156, 212–222, 460–486 | Saat pengambilan soal gagal, pertanyaan lokal dapat muncul tanpa penanda. Skala pertama dipakai untuk seluruh soal dan pilihan yang tidak cocok menjadi 0. Perlu konfirmasi konsistensi versi serta pilihan tiap pertanyaan sebelum mengirim. |
| T04 P1 | 224–251, 265–285, 364–384 | Verifikasi ditampilkan berhasil sebelum refetchKyc selesai. Saat respons 403, status lama yang positif dapat mengalahkan penolakan baru karena operator OR. Percabangan pencarian frasa bahasa Inggris juga tidak akan cocok dengan keluaran actionErrorMessage yang hanya mengembalikan pesan lokal atau fallback Indonesia. |
| T05 P1 | 310–336 | Perhitungan lokal score dan hasRedFlags masuk objek layar, namun parseRequest pada src/api/triage.service.ts baris 34–55 hanya menyalin bidang kontrak termasuk jawaban. Jangan menganggap kedua nilai tersebut dikirim ke server. Pertahankan kunci idempotensi per isi pengiriman saat memisahkan logika. |
| T06 P1 | 176–185, 531–574, 607–617, 655–661 | Jawaban disimpan di state layar. Rute onboarding tidak menerima tujuan kembali atau penanda draf. Risiko kehilangan isian perlu diuji setelah proses ditutup. Modal menampilkan enum VERIFIED dan perkiraan tiga menit yang tidak diambil dari respons. |

## Temuan panggilan

| ID | Baris | Bukti dan dampak |
|---|---|---|
| V01 P0 | 33–77, 136–175, 181–236 | Layar meminta konfigurasi ICE dan berlangganan sinyal, tetapi tampilan lokal dan jarak jauh berisi ikon. Kontrol audio, video dan pergantian kamera hanya mengubah state. Layar menjanjikan panggilan tanpa media dua arah. Kedua pemanggil berada di chat-room.tsx baris 276–315 dan ChatHeaderBar.tsx baris 87–99. |
| V02 P1 | 50–77, 113–146 | Kegagalan join dibuang. State sinyal tidak dibaca. Saat konteks belum tersedia, judul utama dapat menyatakan ruang siap. Pengguna bisa menunggu tanpa penjelasan. |
| V03 P1 | 79–95, 238–245 | Tujuan cadangan chat-room tidak menyertakan consultationId. Jika tidak ada layar sebelumnya, identitas sesi berisiko hilang. Cabang rating membawa ID sesi yang benar. |

## Skenario verifikasi berikutnya

- Uji katalog kosong, formulir gagal, skor tidak tersedia dan dua respons riwayat yang datang terbalik. Pastikan hasil contoh tidak muncul.
- Uji jalur lama assessment dan guest pada akun QA. Pastikan skrining mandiri tidak mengirim triase. Gunakan mock lokal sebelum alur Expo.
- Uji review kosong, jawaban sebagian, status verifikasi baru yang berbeda dari cache serta kelanjutan setelah onboarding.
- Periksa apakah kedua tombol panggilan dan rute langsung sudah disembunyikan saat fitur belum tersedia.

Tidak ada perubahan kode atau penghapusan berkas dalam audit ini.
