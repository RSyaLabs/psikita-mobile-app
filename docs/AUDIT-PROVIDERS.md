# Fase 0 — AUD-05 dan AUD-06

| Berkas | Baris | Sidik | Keputusan | Fungsi |
|---|---:|---|---|---|
| src/clinical/activeConsultation.ts | 150 | e496771de2f0 | Perbaiki | Validasi konteks sesi dan klasifikasi riwayat |
| src/clinical/assessment.ts | 33 | de9867f50091 | Perbaiki | Validasi struktur hasil triase |
| src/features/payment/hooks/usePaymentPolling.ts | 33 | 075b48c02f23 | Perbaiki | Pemeriksaan status pembayaran dengan jeda bertahap |
| src/providers/AuthProvider.tsx | 404 | ebf88c36f77a | Perbaiki | Pemulihan sesi dan pembersihan akun |
| src/providers/QueryProvider.tsx | 122 | d3680729fa63 | Perbaiki | Koneksi, fokus, cache dan kebijakan percobaan ulang |
| src/hooks/useAuth.ts | 133 | 06f86df07ed2 | Perbaiki | Pemetaan pengguna dan peran ke beranda |
| src/hooks/useDebounce.ts | 24 | 4db097b9c6eb | Pertahankan | Menunda penerapan nilai dan membersihkan timer |
| src/hooks/useApiQueries.ts | 26 | 379fceea47e2 | Migrasikan impor bertahap | Ekspor ulang hook domain |
| src/hooks/index.ts | 3 | ee73670e08df | Migrasikan impor bertahap | Ekspor gabungan query dan debounce |

## Temuan dan skenario verifikasi

Semua jalur relatif terhadap mobile/src. Bukti berasal dari pembacaan kode.

| Lokasi | Dampak | Skenario yang harus diuji |
|---|---|---|
| clinical/activeConsultation.ts 75–83, 100–121 | Konteks memerlukan asal tepercaya dan struktur lengkap. Label WAITING dan ACTIVE sama. Sesi selesai juga masih bisa menunggu hasil. | Bedakan label ruang tunggu dari sesi aktif. Pastikan penghentian polling sesi tidak mematikan pembaruan hasil pasien. |
| clinical/assessment.ts 3–19 | Pesan menyebut server dan assessment. Timestamp hanya diperiksa sebagai teks tidak kosong. | Periksa hasil tanpa tanggal valid dan pesan yang tampil ketika validasi gagal. |
| providers/AuthProvider.tsx 284–355 | Pemeriksaan versi sesi terjadi sebelum pembaruan token dan setelah pemuatan profil praktisi. Pada cabang yang melewati pemuatan profil tidak ada pemeriksaan ulang setelah operasi asinkron terakhir. | Tunda pemulihan, ganti akun lalu selesaikan operasi lama. Pastikan status terbaru tidak tertimpa. |
| providers/AuthProvider.tsx 128–141, 185–210, 215–261 | Pembersihan socket, tagihan dan draf berbeda antara penghapusan sesi, penerimaan sesi dan pergantian peran. Logout menunggu server sebelum memutus socket melalui clearLocalSession. | Uji logout lambat disusul login kedua dan pergantian peran saat chat aktif. Periksa bahwa draf dan listener lama tidak muncul lagi. |
| hooks/useAuth.ts 106–113 | Peran respons dicocokkan dengan klaim. Jika ada ID di objek user, ID tersebut dipakai tanpa pemeriksaan kesamaan dengan sub. | Cocokkan definisi ID akun dan pemilik draf dengan kontrak, lalu uji dua identitas sintetis yang berbeda. |
| providers/QueryProvider.tsx 13–48, 73–113 | Fokus native mengikuti AppState. Listener konektivitas khusus hanya dipasang di web. Refetch saat fokus dinonaktifkan dan log dev memuat hash query yang dapat mencakup ID. | Uji koneksi hilang dan pulih di Android. Hindari penyertaan pengenal pengguna dalam laporan log. |
| features/payment/hooks/usePaymentPolling.ts 13–30 | Generasi menghentikan penjadwalan lama, namun tidak membatalkan request berjalan. Bila callback melempar, timer berikut tidak dibuat. Pemanggil payment-regular.tsx 492–642 menangkap sebagian kegagalan. | Uji fokus kembali sebelum request selesai serta kegagalan callback. Pastikan pemeriksaan manual dan otomatis tidak menduplikasi request. |
| hooks/useDebounce.ts 10–24 | Cleanup membatalkan timeout ketika nilai berubah atau komponen dilepas. | Verifikasi dengan timer palsu dalam Fase 1. |
| hooks/index.ts 1–3 dan hooks/useApiQueries.ts 6–26 | Ekspor gabungan masih menghubungkan beragam domain melalui satu pintu. | Petakan impor langsung sebelum menghapus perantara. |
