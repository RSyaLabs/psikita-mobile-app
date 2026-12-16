# Seraphany Android · Serah terima audit Gemini · 16 Desember 2026

**Tunda rilis publik.** Lanjutkan dari working tree mobile tarisrizki (HEAD 64cb002). Pertahankan perubahan lokal. Kerjakan FE saja, tanpa mengubah Core, DevOps, commit, push atau deploy. Didit ditunda. Matching ditentukan triase. Gunakan UI staging dan Duitku Sandbox untuk E2E.

## Bukti dan batas audit

- [Inventaris](GEMINI-AUDIT-FILES.csv) memuat seluruh 440 path mobile yang berbeda dari Git, termasuk 210 modifikasi, 26 penghapusan dan 204 file belum terlacak. Kolom kosong berarti tidak terukur. Jangan serahkan git diff saja karena file baru akan tertinggal. Tidak ada baseline Git khusus sebelum Gemini untuk menentukan pembuat setiap perubahan.
- Pemeriksaan otomatis seluruh cakupan dan tinjauan manual alur kritis. Bukan verifikasi manual setiap baris. Jest 698/698, 68 suite. Baris 3344/9016 (37,08%), cabang 34,47%, target master plan 70% baris dan 85% logika kritis. referral.tsx, self-screening.tsx, usePatientChat.tsx dan useCheckout.tsx masing-masing 0% baris. scheduling.ts 100% tetap melewatkan kasus berantai.
- TypeScript dengan kedua flag unused, git diff --check dan npm run audit lulus (151 panggilan, 149 operasi, 400 path, 38 rute). Knip --exclude types keluar 0 dengan petunjuk expo-router/entry. Belum ada script lint di package.json. Audit kontrak tidak membuktikan respons live atau kesesuaian versi deploy.
- APK android/app/build/outputs/apk/release/app-release.apk, SHA256 b3cb73d6b9cc1d84b6b6c631a6c3d361efedcd52328de1919b168a1387b4b904. Hanya x86_64, sertifikat Android Debug. Instal ulang dengan data dipertahankan di g1_android12, buka Mulai Konsultasi, Q5, force-stop, buka ulang, masuk kembali ke triase, Q5/9 (56%) pulih. Tidak mengirim triase baru. Bukti E2E dua perangkat milik Gemini mendahului build 16.52 kecuali screenshot 37b. Belum ada pengulangan dua perangkat pada hash final atau HP ARM64.
- Jalankan dari mobile untuk reproduksi coverage
  `node_modules/.bin/jest --runInBand --coverage --collectCoverageFrom='src/**/*.{ts,tsx}' --collectCoverageFrom='app/**/*.{ts,tsx}' --coverageReporters=text-summary`

## Urutan perbaikan FE

Referensi relatif dari mobile. Tulis tes yang gagal sebelum perbaikan, lalu catat hasil sesudahnya.

1. **P0 · Isolasi skrining.** app/(patient)/patient/self-screening.tsx:55–93,166–168 menyimpan berdasarkan kode instrumen saja. src/providers/AuthProvider.tsx:80–89 tidak menghapus kunci ini. Risiko privasi dari pembacaan kode, belum direproduksi antar akun di Android. Gunakan ID akun, instrumen dan versi. Abaikan dan hapus kunci lama tanpa pemilik. Pastikan penulisan tertunda akun A tidak terbaca B. Uji A mengisi sebagian, keluar, B membuka instrumen sama, semua kosong. Uji A force-stop sebelum logout, draf A pulih.
2. **P0 · Rujukan yang benar.** src/features/session-results/PatientDocuments.tsx:33–48 hanya mengirim consultationId. src/hooks/queries/engagement.ts:71–83 dan src/api/prescription.service.ts:76–88 memilih rujukan terlihat pertama. Sertakan referralId pada rute, cache, dan seleksi exact dalam konsultasi yang sama. Perbarui __tests__/unit/patientPrescription.test.tsx:92–96 yang sekarang mengharapkan hanya consultationId. Uji klik kartu kedua, ID tidak dikenal dan akses ditolak. Jangan tampilkan dokumen lain sebagai pengganti.
3. **P0 · Informasi klinis.** app/(patient)/patient/referral.tsx:66–75,104–117,154–189 menampilkan alasan sebagai diagnosis, banner saat data belum tersedia dan membagikan teks lokal sebagai surat. src/components/patient/referral/ReferralSatuSehatCard.tsx:11–14 memberi status tersambung bawaan. Pisahkan alasan dari ICD, tampilkan status integrasi hanya bila dikonfirmasi, sediakan surat resmi hanya jika tersedia. Uji loading, kosong, gagal, retry, URL kosong, surat resmi dan rujukan majemuk.
4. **P0 · Rekomendasi berantai terkonfirmasi.** src/features/follow-up/scheduling.ts:48–53 dipakai session-summary.tsx:56 dan follow-ups.tsx:59. Reproduksi fungsi dengan A→B COMPLETED dan B→C BOOKED. Untuk B hasilnya undefined sedangkan dengan B→C saja BOOKED. Bedakan pencarian berdasarkan originConsultationId untuk hasil dan consultationId untuk booking. Uji urutan terbalik, dua kandidat ambigu, slot habis dan requiresAdminReview. Belum terbukti sebagai penyebab kasus Sari.
5. **P1 · Navigasi pembayaran.** src/features/payment/useCheckout.tsx:89–92,282, usePaymentInstructions.tsx:48 dan src/features/consultation/patient/usePatientChat.tsx:121–162. Risiko Back fisik melewati handler saat modal tertutup dan checkout masih di stack. Uji Back fisik dua kali dan header dari chat/invoice setelah bayar. Jangan kembali ke tagihan lunas. Kembali sebelum bayar harus tetap memungkinkan melanjutkan slot aktif dari Jadwal.
6. **P1 · Pemulihan transaksi dan editor.** src/features/triage/useTriageForm.tsx:42,114–135,249–266. Uji Back saat submit dan force-stop setelah server menerima sebelum respons. Rekonsiliasi tiket sebelum retry, simpan kunci percobaan yang sama. Uji ClinicalDecisionView.tsx:47–55 dan CarePlanEditorView.tsx:67–75 saat keyboard aktif, Back dan force-stop sebelum Simpan. State lokal editor belum membuktikan draf induk ikut berubah. Ulangi dua video termasuk durasi, saran, frekuensi, deadline dan hasil lama baca-saja. Samakan Back skrining perangkat dan header.

## Bukti untuk BE dari Grafana

[Dashboard](https://muammarzaki.grafana.net/public-dashboards/e2ae72109983418280e4624c73751181), 16 Des 2026 WIB, jendela 16.00–16.55. Rute disamarkan. Korelasi waktu tidak membuktikan identitas akun atau percobaan yang sama.

| Waktu | Bukti | Permintaan |
|---|---|---|
| 16.08.56 | /consultations/:consultationId/join 500 dan Deadlock Exception, join 200 pada 16.09.36 | Telusuri transaksi join bersamaan dan idempotensi |
| 16.15.39 dan 16.42.36 | /consultation/note/:noteId/finalize 500 dan Deadlock Exception dua kali. Finalize 201 pada 16.16.08 dan 16.42.46, submit hasil 200 satu detik kemudian | P0 cek urutan lock. FE wajib memuat ulang status final sebelum retry, uji tepat satu catatan dan satu hasil |
| 16.14.03 | nearest-facilities 403, log akses ditolak | Periksa policy dan pemuatan resource untuk psikolog yang menangani sesi |
| 16.40.36 | /prescriptions 422 validasi | Bandingkan DTO staging dengan ID sesi. HEAD Core cc76fe0d memakai IsUUID di create-prescription.dto.ts:78, diff lokal menerima ULID. Penyebab field belum terbukti dari log |
| Setelah hasil | /follow-ups/me 200, total 17 catatan waktu unik selama jendela | Status tidak menunjukkan isi respons. Cocokkan ID asal, keputusan required, event, handler dan data sebelum serta sesudah filter FE |
| 16.12.31 dan 16.38.03 | heartbeat 400 | Korelasikan dengan waktu selesai sesi dan penghentian timer FE |

**Koreksi laporan Gemini.** Core HEAD src/infrastructures/outbox/outbox.publisher.ts:115–122 masih punya jalur EventBus, outbox.registry.ts:38 dan handler issue-follow-up-on-result-submitted.handler.ts:9,17–19. Ketiadaan consumer durable khusus belum membuktikan event tidak diproses. Periksa versi deploy. Konflik billing pada kode book-follow-up.handler.ts:186–198 dan billing-order.service.ts:88–93,477–483 perlu diuji setelah rekomendasi tersedia. Tidak ada bukti transaksi follow-up gagal 400 di jendela ini. Jangan menyimpulkan patch lokal telah terpasang.

## Syarat serah terima berikutnya

- Uji dua perangkat pada satu kandidat yang bisa dipasang di kedua perangkat. Catat hash, waktu WIB dan screenshot tersamarkan per tahap. Uji psikolog dan psikiater sesuai matching, tanpa memaksa keputusan klinis atau membuat transaksi lewat API.
- Mulai dari instalasi bersih hingga chat dua arah, putus sambung, draf, hasil pasien setelah login ulang, rujukan dan resep sesuai izin. Uji booking, batal, kedaluwarsa, booking ulang dengan tagihan baru, bayar, konfirmasi. Pastikan tagihan lama tidak bisa dibayar.
- Validasi ARM64 dan signing produksi EAS terpisah dari APK emulator. BPJS menunggu akun aktif. Didit tetap dicatat sebagai risiko onboarding. Jangan tandai lulus jika skenario belum dijalankan.
