# Regresi video tim QA

Rekaman WhatsApp 9 Desember 2026. Status pengujian Expo tercatat di bagian verifikasi.

| Video dan waktu | Pemeriksaan |
|---|---|
| 09.02.08 • 00:11 | Bandingkan durasi dengan awal sesi dan jatah server. Cegah tampilan 1308:19. |
| 09.02.08 • 00:44–01:17 | Ketik saran, buka rencana perawatan dan kembali dengan keyboard aktif. |
| 09.02.08 • 01:41–01:48 | Buka ulang rencana dan pastikan saran masih identik. |
| 09.02.09 • 00:09–00:23 | Hasil terkirim membuka detail baca-saja. |
| 09.02.09 • 01:02–01:06 | Ubah keputusan klinis dan periksa saran serta pilihan tindak lanjut. |

## Pemeriksaan lokal fase 8

Suite 29 merender layar diagnosis dan menguji input saran, pilihan 60 menit, masa berlaku 14 hari, penyimpanan keputusan klinis, tugas serta frekuensi. Setelah cache memori dikosongkan dan layar dibuka kembali dengan data SecureStore tiruan, isian tetap tersedia. Uji kedua memverifikasi bahwa draf gagal dibaca tidak ditimpa dan dapat dipulihkan melalui “Coba lagi”. Keyboard, tombol kembali fisik dan penyimpanan Android asli belum teruji.

Video 09.02.09 pada 00:09–00:23. Suite 29 menguji detail RESULT_SUBMITTED dengan draf lama. Layar menampilkan saran resmi tanpa tombol pengiriman atau pengubahan diagnosis. Empat kasus tambahan gagal sebelum perbaikan dan lulus sesudahnya untuk status hilang, tidak dikenal, WAITING dan CANCELLED. Suite 28 memastikan catatan internal saja tidak memicu status terkirim. Navigasi perangkat nyata dari riwayat tetap perlu diuji.

## Verifikasi Expo Android pada 16 Desember 2026

- Timer sesi baru mulai di sekitar 60 menit. Tampilan 1308:19 tidak muncul dalam dua sesi QA yang diuji.
- Setelah hasil dikirim, buka tab Sesi, pilih Selesai, buka Detail Sesi lalu Ringkasan Hasil. Layar menampilkan detail baca-saja dengan saran QA 1147. Tombol edit dan kirim tidak muncul.
- Saran bertahan pada pengujian kembali dari keputusan klinis. Pengulangan lengkap rencana perawatan dengan keyboard terbuka, buka ulang editor, pilihan tindak lanjut beserta perubahan klinis, serta pemulihan setelah aplikasi ditutup masih perlu dijalankan di Android.

## Uji ulang perangkat Android pada sesi QA pukul 12.16 WIB

- Pembayaran BCA VA Rp150.000 di Chrome emulator melalui Duitku Sandbox menampilkan SUCCESS. Timer sesi baru mulai 59:59.
- Dengan keyboard Android aktif setelah mengetik saran, gulir ke rencana perawatan dan ketuk editor. Editor terbuka pada ketukan pertama dan keyboard tertutup. Setelah menyimpan dan membuka ulang rencana, tugas, frekuensi, tanggal dan saran tetap ada.
- Pilih tindak lanjut 60 menit dengan masa berlaku 14 hari, lalu simpan asesmen dari keputusan klinis. Saran dan pilihan bertahan.
- Setelah status Draf tersimpan tampil, hentikan proses Expo Go dengan force-stop. Buka kembali Expo dan pilih Selesaikan Hasil pada sesi yang sama. Asesmen, saran, tindak lanjut dan rencana perawatan dipulihkan dari penyimpanan Android.
- Detail hasil baca-saja dan navigasi kembali diuji melalui riwayat sesi QA yang sudah final. Sesi draf di atas digunakan untuk menguji pemulihan isian.
