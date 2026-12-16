# Fase 0 — AUD-05 layanan klinis dan publikasi hasil

Pembacaan manual pada tarisrizki mencakup 10 berkas dan 1.869 baris. Kontrak di bawah menunjukkan perilaku klien. Belum ada verifikasi staging atau pengujian Expo dalam audit ini. Nomor baris mengacu pada isi lokal dengan sidik SHA-256 berikut.

| Berkas | Baris | Sidik | Keputusan | Fungsi |
|---|---:|---|---|---|
| src/api/care-episode.service.ts | 100 | 253a7a23f64b | Perbaiki | Daftar, detail dan penutupan episode |
| src/api/careplan.service.ts | 131 | be48ef1165db | Perbaiki | Pemetaan dan pembuatan rencana perawatan |
| src/api/cdss.service.ts | 156 | aad08c9cb61c | Perbaiki | Evaluasi dan penanganan peringatan klinis |
| src/api/consultation.service.ts | 863 | 92f5eccbe20e | Perbaiki dan pisahkan | Sesi, pesan, asesmen, diagnosis dan hasil |
| src/api/diagnosis-codes.service.ts | 42 | 41819714db13 | Perbaiki | Pencarian kode diagnosis |
| src/api/notes.service.ts | 160 | 58e3ac7dd02a | Perbaiki | Catatan teks dan SOAP serta finalisasi |
| src/api/prescription.service.ts | 304 | 5eee8c79748b | Perbaiki dan pisahkan | Resep, rujukan, fasilitas dan saran obat |
| src/features/session-results/clinicalNote.ts | 62 | 232ce135ac95 | Perbaiki | Rekonsiliasi dan finalisasi SOAP |
| src/features/session-results/diagnosis.ts | 19 | 13d6b3c1cdef | Perbaiki | Pemilihan operasi simpan diagnosis |
| src/features/session-results/publication.ts | 32 | 7f7a848f8720 | Perbaiki | Validasi saran dan verifikasi publikasi |

## Episode dan rencana perawatan

- care-episode.service.ts 29–70. GET /care-episodes/me dan /care-episodes/practitioner/me memvalidasi data dan meta, tetapi hanya mengembalikan data tanpa parameter kursor. Episode pada halaman berikutnya bisa terlewat. Baris 73–99 memakai GET /care-episodes/{id} dan POST /care-episodes/{id}/close dengan reason. Keduanya menerima detail tanpa membandingkan ID respons dan ID permintaan.
- careplan.service.ts 32–100. GET /consultation/{id}/care-plan mengubah 404 menjadi null. Respons rusak dapat menjadi objek kosong ber-ID konsultasi dari parameter. ID berbeda juga diterima. Pemanggil dapat keliru menyimpulkan rencana sudah ada. Baris 44–65 memprioritaskan interventions lalu exercises lalu homework sehingga tugas terpisah bisa hilang.
- careplan.service.ts 103–129. POST ke jalur yang sama menggandakan setiap intervensi ke homework dan exercises, mengabaikan notes dan diagnosisSummary serta mengganti frekuensi dengan deskripsi jika keduanya terisi. Tanpa tenggat atau tujuan, klien membuat sendiri tenggat 30 hari dan tujuan pemantauan. Isi yang terkirim dapat berbeda dari keputusan praktisi.

## Peringatan dan kode diagnosis

- cdss.service.ts 37–57. GET /cdss/alerts dan /cdss/patients/{id}/alerts menerima array atau data tanpa memeriksa item. Format lain menjadi daftar kosong. Kegagalan membaca peringatan dapat tampak seperti tidak ada peringatan.
- cdss.service.ts 17–23, 59–131. POST /cdss/evaluate mengirim metrics, subjectRef dan contextRef opsional tetapi melewatkan observedSymptoms. Respons nonobjek diberi LOW tanpa peringatan. ID dapat dibuat dari indeks. Baris 109–115 memprioritaskan tingkat dari daftar meski evaluatedSeverity lebih tinggi. Contohnya satu peringatan HIGH dapat menurunkan ringkasan CRITICAL menjadi HIGH.
- cdss.service.ts 135–154. POST /cdss/alerts/{id}/acknowledge dan /resolve memasok resolutionNote otomatis dan mengubah respons nonobjek menjadi success bernilai benar. Praktisi perlu memberi alasan sendiri dan memperoleh bukti perubahan status.
- diagnosis-codes.service.ts 13–41. GET /diagnosis-codes menerima search, system, page dan limit. Konversi tipe tanpa pemeriksaan tidak memastikan struktur kode. Hilangnya data menjadi daftar kosong dan metadata halaman dibuang sehingga kegagalan bisa terlihat sebagai kode yang tidak ditemukan.

## Konsultasi dan pesan

- consultation.service.ts 31–59, 101–166, 253–299, 736–775. GET /consultations/{id} memeriksa ID dan memisahkan note dari patientFacingAdvice. GET /patient/me/consultations memilih pemetaan berdasarkan keberadaan participants. Ringkasan menaruh patientFacingAdvice di note, mengisi patientId kosong dan durasi bawaan 60. Nama bidang sama dapat bermakna berbeda. Durasi ringkasan 15–180 juga lebih luas daripada detail 30–60. Perlu uji dua bentuk respons pada sesi yang sama. Ini belum membuktikan isi catatan pribadi tampil kepada pasien.
- Baris 61–99, 160–165. Konteks ruang dapat dibentuk dari ID konsultasi ketika roomId kosong dan juga pada status akhir. Keberadaan konteks saja tidak membuktikan ruangan aktif atau pembayaran sukses. Pertahankan pemeriksaan akses dan status terpisah.
- Baris 229–251, 301–325, 689–734, 835–861. POST /consultations memvalidasi patientId opsional lalu mengabaikannya. Respons dicocokkan dengan praktisi tanpa pencocokan tiket. GET /consultations menerima filter dan mengurutkan data, tetapi respons tak dikenal menjadi daftar kosong. selectLatestActiveConsultation memilih ACTIVE sebelum WAITING tanpa memeriksa tiket. Fungsi ini sendiri tidak cukup untuk menentukan hasil matching baru.
- Baris 327–409, 515–531. POST /consultations/{id}/join, /leave, /reschedule dan /finish memeriksa ID, dengan syarat tambahan FINISHED untuk finish. POST /heartbeat mengirim clientTimestamp dan memvalidasi status namun menerima ID berbeda, mengganti waktu hilang dengan jam perangkat serta sisa waktu dengan nol. Boolean pada teks false menghasilkan benar. Informasi kehadiran dan waktu dapat salah meski status valid.
- Baris 411–513. GET /consultations/{id}/assessments/instruments dan /assessments menerima daftar tanpa validasi item atau mengembalikan daftar kosong. POST /assessments mengirim typeCode dan version, lalu menerima hasil tanpa validasi. POST /assessments/{assessmentId}/answers dan /decline menerima objek kosong jika bentuk respons salah. Status penugasan atau pengisian belum terjamin.
- Baris 169–227, 654–687, 777–832. GET /rooms/{id}/messages memeriksa ruang dan mengurutkan pesan. Pengiriman melalui /messaging memakai clientMessageId baru bila tidak diberikan. Pemetaan membuang clientMessageId, deliveryStatus dan readStatus sehingga pencocokan setelah kirim ulang tidak bisa mengandalkan proyeksi ini saja. GET /rooms/{id}/ice-servers tidak memvalidasi struktur jawaban.

## Catatan dan pengiriman hasil

- notes.service.ts 6–115, 133–145. POST /consultation/{id}/note atau /soap dan GET /consultation/{id}/notes memeriksa relasi konsultasi. SOAP mewajibkan empat bagian tetapi jalur teks masih menerima teks kosong setelah trim. Status dan versi opsional pada respons perlu diperiksa sebelum operasi berikutnya.
- notes.service.ts 118–159. PATCH /consultation/note/{id} mengirim versi beserta empat bagian SOAP tetapi tidak memeriksa ID catatan hasil. POST /consultation/note/{id}/finalize menerima versi opsional dan memakai ID konsultasi dari respons sebagai pembandingnya sendiri. Pemanggil langsung belum dijamin menerima catatan yang diminta.
- clinicalNote.ts 12–62. Rekonsiliasi memeriksa ID konsultasi, ID catatan, versi dan status sebelum menerima finalisasi. Pembaruan dibatasi ke draf yang diketahui. Pertahankan penjagaan ini. Pencocokan hanya memakai empat bagian SOAP, tanpa messageIds dan tanpa normalisasi spasi yang dipakai notes.service.ts 70–86. Jika pemanggil mengirim spasi tepi, respons yang dinormalisasi dapat ditolak sebelum remember dan pengulangan berpotensi membuat catatan baru.
- consultation.service.ts 533–628 dan diagnosis.ts 6–19. GET /consultations/{id}/diagnosis mengubah 404 maupun respons nonobjek menjadi null. Objek parsial mendapat ID dari parameter dan nilai bawaan. saveDiagnosis memakai null untuk POST, menyamakan seluruh bidang sebelum melewati simpan dan memakai PUT untuk perubahan. Perilaku ini menghindari pembaruan buta pada konflik, namun respons rusak dapat memicu pembuatan ulang. POST dan PUT menerima objek kosong sebagai hasil tanpa mengecek data tersimpan.
- consultation.service.ts 630–652 dan publication.ts 3–32. POST /consultations/{id}/result/submit mengirim followUp dan patientFacingAdvice. validAdvice menerima 5–4.000 karakter setelah trim. submitAndVerify hanya menerima ID yang sama dengan FINISHED dan RESULT_SUBMITTED, termasuk saat memuat ulang setelah respons hilang. Semua kegagalan kirim ditangkap tanpa mempertahankan penyebab. Jika hasil masih tertunda, penolakan validasi dan kegagalan server menjadi pesan yang sama. Pertahankan pemeriksaan ulang dan bedakan tindakan pemulihan. Status tersebut belum membuktikan pasien dapat membaca hasil.

## Resep dan rujukan

- prescription.service.ts 12–54, 136–161. GET /prescriptions mendukung filter pasien, praktisi dan konsultasi serta paginasi. Skema mewajibkan items tetapi pemetaan membuang ID item dan obat. Hasil tidak dibandingkan lagi dengan filter konsultasi sehingga konsumennya perlu memverifikasi kecocokan.
- Baris 56–95, 166–176. GET /consultation/{id}/referral mengambil entri pertama tanpa memeriksa konsultasi atau status dan membuang riwayat. reason.id diproyeksikan sebagai icd10Code meski skema hanya menjamin string. Jika ada beberapa rujukan, surat bisa dipilih dari entri yang salah.
- Baris 181–245. GET /referral/nearest-facilities menerima daftar tanpa memeriksa identitas fasilitas. GET dan POST /consultation/referral/{id}/letter menduplikasi pemetaan, mengisi ID yang hilang dan menerima respons tanpa tautan. Keberhasilan permintaan belum membuktikan surat tersedia.
- Baris 247–304. GET /medications/suggestions menggunakan diagnosisCode dan patientId opsional. Item tanpa identitas dapat tampil sebagai Obat. Seluruh layanan 136–304 hanya menyediakan POST untuk pembuatan surat. Pembuatan resep dan pengajuan rujukan belum tersedia di modul ini. Perlu konfirmasi DTO dan izin sebelum menambahkan operasi.

## Batas kesimpulan

Kegagalan finalisasi, keluar sesi dan publikasi perlu dicocokkan dengan waktu serta respons staging yang disamarkan. Kode ini saja tidak menetapkan penyebab error 500. Skenario prioritas meliputi respons hilang sesudah penyimpanan, penolakan validasi dengan draf utuh, ID konsultasi berbeda, serta pembacaan hasil oleh pasien yang sesuai.
