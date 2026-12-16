# Fase 0 — Definisi tipe dan dua komponen di luar src/components

| Berkas | Baris | Sidik | Keputusan | Fungsi |
|---|---:|---|---|---|
| src/types/api.ts | 721 | 9a1c302680e4 | Perbaiki dan pisahkan | DTO dan proyeksi lokal berbagai domain |
| src/types/index.ts | 2 | 3d4a455e6634 | Migrasikan impor bertahap | Ekspor tipe API dan navigasi |
| src/types/navigation.ts | 9 | 5609124deb49 | Pertahankan | Nama tab pasien dan praktisi |
| src/features/consultation/JoiningRoom.tsx | 19 | a2ab9e0d30e5 | Pertahankan | Tampilan pemeriksaan akses, ulang dan kembali |
| src/features/follow-up/HoldCountdown.tsx | 27 | e1fc72922dbf | Perbaiki | Sisa waktu pemesanan berdasarkan batas absolut |

## Perbandingan dengan staging-openapi.json

Perbedaan antara DTO dan tampilan yang sudah diadaptasi perlu diverifikasi pada batas layanan. Perbedaan tipe saja belum membuktikan kegagalan jaringan.

| Lokasi relatif terhadap src | Bukti | Dampak dan pemeriksaan |
|---|---|---|
| types/api.ts 101–116 dan 624–659 | CreatePatientDto dan CreatePractitionerDto mengizinkan beberapa kolom wajib server tidak diisi, termasuk nama, tanggal lahir, serta riwayat pendidikan praktisi. | Telusuri validasi sebelum pengiriman. Data hilang tidak boleh dilengkapi memakai riwayat contoh. |
| types/api.ts 249–275 | roomId dan participants opsional, sementara ConsultationResponseDto di kontrak detail mewajibkannya. resultStatus bertipe string. | Pisahkan ringkasan dan detail. Uji data parsial sebelum mengaktifkan chat dan akses hasil. |
| types/api.ts 319–349 | NoteResponseDto menandai versi, status, contentType dan updatedAt sebagai opsional. Kontrak mewajibkan keempatnya. | Pastikan alur finalisasi selalu menolak versi hilang. Telusuri adapter saat audit catatan. |
| types/api.ts 363–398 | PrescriptionResponseDto di kontrak memuat status dan items. Tipe lokal memakai medications dan tidak memuat status. ReferralResponseDto lokal membuat currentStatus opsional dan tidak menyatakan requiresPsychiatristValidation. | Verifikasi pemetaan sebelum pasien dapat melihat atau memakai dokumen. Jangan anggap setiap dokumen yang ditemukan aktif. |
| types/api.ts 457–469, 497–521 | Beberapa gabungan literal juga mengizinkan string apa pun. | Periksa perilaku metode dan status refund yang belum dikenali, terutama tindakan pembayaran ulang. |
| types/api.ts 615–618 dan app/(patient)/patient/payment-bpjs.tsx 80–83, 116–126 | accepted hanya disertai eligibility UNKNOWN. Layar membolehkan navigasi ke chat saat mutasi sukses. | Belum ada bukti hak akses dari status ini. Uji izin masuk melalui join resmi. |
| features/follow-up/HoldCountdown.tsx 6–18 | Interval dibersihkan saat fokus berubah dan saat habis. Tidak ada observasi AppState langsung. | Uji apakah interval berhenti saat Android masuk latar belakang meskipun halaman tetap fokus. |
| features/consultation/JoiningRoom.tsx 5–18 | Membedakan loading dan gagal serta menyediakan kembali dan coba lagi. | Periksa pemanggil dan hasil join ketika AUD-06. |
