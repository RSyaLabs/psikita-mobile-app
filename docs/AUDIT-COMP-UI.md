# AUD-04 — Komponen UI bersama

Pemeriksaan sumber 14 Desember 2026. Risiko interaksi di bawah masih harus direproduksi dengan perangkat atau browser. Varian web dan native tetap dipertahankan selama migrasi.

| Lokasi relatif terhadap mobile | Baris | SHA-256 awal | Keputusan | Fungsi |
|---|---:|---|---|---|
| src/components/ui/accordion/index.tsx | 233 | fb154c3bc271 | Pertahankan | Panel buka tutup |
| src/components/ui/alert-dialog/index.tsx | 212 | 57027be38039 | Perbaiki | Konfirmasi tindakan |
| src/components/ui/avatar/index.tsx | 137 | 1c22a645bd01 | Pertahankan | Foto dan inisial |
| src/components/ui/badge/index.tsx | 170 | bdcf950b7b9e | Perbaiki | Label status |
| src/components/ui/box/index.tsx | 19 | 1029b78efa1f | Pertahankan | Wadah dasar |
| src/components/ui/box/index.web.tsx | 19 | 40ed5a5f3f65 | Pertahankan | Wadah dasar — web |
| src/components/ui/box/styles.tsx | 10 | 22072c447768 | Pertahankan | Wadah dasar — gaya |
| src/components/ui/button/index.tsx | 222 | cdfb9cd3ca22 | Perbaiki | Tombol dan indikator tunggu |
| src/components/ui/card/index.tsx | 27 | acdc8a634e6a | Pertahankan | Kartu |
| src/components/ui/card/index.web.tsx | 26 | 62481a2d7ebe | Pertahankan | Kartu — web |
| src/components/ui/card/styles.tsx | 16 | 873f3149a7a3 | Pertahankan | Kartu — gaya |
| src/components/ui/form-control/index.tsx | 131 | f0d6f1ea57a8 | Pertahankan | Label dan status isian |
| src/components/ui/gluestack-ui-provider/config.ts | 53 | b9395575d602 | Pertahankan | Tema dan portal — variabel warna |
| src/components/ui/gluestack-ui-provider/index.tsx | 41 | 8548540a9ea6 | Perbaiki | Tema dan portal |
| src/components/ui/gluestack-ui-provider/index.web.tsx | 96 | 29c221369dba | Perbaiki | Tema dan portal — web |
| src/components/ui/gluestack-ui-provider/script.ts | 19 | 6f13e08d1731 | Pertahankan | Tema dan portal — mode dokumen |
| src/components/ui/heading/index.tsx | 235 | fc1ef99b2e58 | Gabungkan logika gaya | Tingkat judul |
| src/components/ui/heading/index.web.tsx | 210 | 4f9e516e39b8 | Gabungkan logika gaya | Tingkat judul — web |
| src/components/ui/heading/styles.tsx | 43 | f9b787904087 | Pertahankan | Tingkat judul — gaya |
| src/components/ui/hstack/index.tsx | 27 | b6eb94afa137 | Pertahankan | Susunan horizontal |
| src/components/ui/hstack/index.web.tsx | 26 | bef1747518f8 | Pertahankan | Susunan horizontal — web |
| src/components/ui/hstack/styles.tsx | 25 | ff85d2127dc8 | Pertahankan | Susunan horizontal — gaya |
| src/components/ui/image/index.tsx | 48 | 1db513f87905 | Perbaiki | Ukuran gambar |
| src/components/ui/index.ts | 24 | fba3a9d33990 | Migrasikan pemanggil bertahap | Ekspor bersama |
| src/components/ui/input/index.tsx | 141 | 4916f175f62e | Pertahankan | Masukan teks dan ikon |
| src/components/ui/modal/index.tsx | 253 | 4fe354e88f60 | Perbaiki | Dialog umum |
| src/components/ui/pressable/index.tsx | 39 | 736c0bf16f04 | Pertahankan | Kontrol sentuh |
| src/components/ui/progress/index.tsx | 80 | 58a9a9abb2c0 | Pertahankan | Indikator progres |
| src/components/ui/radio/index.tsx | 144 | 790a9c588d31 | Pertahankan | Pilihan tunggal |
| src/components/ui/scroll-view/index.tsx | 2 | 34c1a2874792 | Pertahankan | Ekspor ScrollView |
| src/components/ui/spinner/index.tsx | 40 | aa6c582dfad2 | Perbaiki | Indikator memuat |
| src/components/ui/switch/index.tsx | 41 | 03927952330b | Pertahankan | Sakelar |
| src/components/ui/text/index.tsx | 48 | 351f64122f9e | Pertahankan | Teks isi |
| src/components/ui/text/index.web.tsx | 45 | 0bea1d20f701 | Perbaiki | Teks isi — web |
| src/components/ui/text/styles.tsx | 47 | 444cbcae068a | Pertahankan | Teks isi — gaya |
| src/components/ui/textarea/index.tsx | 94 | 1ed9462beeaa | Pertahankan | Masukan multibaris |
| src/components/ui/toast/index.tsx | 110 | 9f04e78aa137 | Perbaiki | Notifikasi singkat |
| src/components/ui/vstack/index.tsx | 28 | af881ea84448 | Pertahankan | Susunan vertikal |
| src/components/ui/vstack/index.web.tsx | 27 | 7dcb9bb5426c | Pertahankan | Susunan vertikal — web |
| src/components/ui/vstack/styles.tsx | 25 | 7a2426691a8d | Pertahankan | Susunan vertikal — gaya |

## Temuan yang perlu diuji

| ID | Bukti di src/components/ui | Dampak dan uji |
|---|---|---|
| UI-01 | text/index.web.tsx 24–40 meneruskan props ke span. app/(auth)/login.tsx 340, 347, 357 dan 364 memakai onPress. | Tanpa pemetaan ke event DOM, tautan syarat dan privasi berisiko tidak bekerja. Uji klik dan keyboard pada keempat tautan. |
| UI-02 | modal/index.tsx 197 dan alert-dialog/index.tsx 173 memberi scrollEnabled=false sebelum props. CrisisHelpModal.tsx 58 dan InSessionAssessmentModal.tsx 111 tidak mengganti nilai itu pada ModalBody. | Uji apakah isi terakhir dan tombol dapat dijangkau pada layar kecil saat teks diperbesar. Periksa ScrollView bersarang sebelum mengubah bawaan. |
| UI-03 | image/index.tsx 35–43 menetapkan style setelah props, dengan nilai undefined di native. | Gaya dari pemanggil dapat hilang. Uji dimensi eksplisit dan rasio tampilan di kedua platform. |
| UI-04 | gluestack-ui-provider/index.web.tsx 60–66 memeriksa mode tetapi hanya bergantung pada handleMediaQuery. | Beralih masuk atau keluar dari mode sistem dapat meninggalkan listener yang salah. Root saat ini memakai light. Di native, index.tsx 18–25 juga mengabaikan kegagalan pengaturan mode di luar tes. |
| UI-05 | toast/index.tsx 23 menetapkan lebar minimum 300 dan margin. spinner/index.tsx 21 memakai label pembaca layar berbahasa Inggris. | Uji pesan panjang pada layar sempit dan dengarkan status pemuatan dalam bahasa Indonesia. |
| UI-06 | button/index.tsx 147–169 mengambil size tetapi meneruskannya ke pembuat gaya dengan cast. badge/index.tsx 97–109 mengenai warna bergantung pada pola nama kelas. | Uji ukuran spinner eksplisit dan warna teks khusus saat badge berganti varian agar status tetap terbaca. |
| UI-07 | heading/index.tsx 37–190 dan heading/index.web.tsx 26–164 mengulang konfigurasi gaya hampir sama untuk setiap tingkat. index.ts 1–24 mengekspor seluruh komponen. | Pisahkan pembentukan gaya bersama setelah uji tingkat judul dan ref. Pastikan resolusi file web tetap berlaku saat mengalihkan impor. |
