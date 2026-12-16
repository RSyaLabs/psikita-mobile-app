# Seraphany Mobile · Kendala integrasi Core 4.2.1

17 Desember 2026 · 

## Insiden staging

| ID | Kendala | Bukti |
|---|---|---|
| RX-01 · P0 | Penerbitan resep gagal. `POST /prescriptions` mengembalikan 422. Dua kolom gagal validasi, nama kolom tidak terlihat di log. | [Grafana · 16 Des 18.13 WIB](https://muammarzaki.grafana.net/public-dashboards/e2ae72109983418280e4624c73751181?from=2026-12-16T11:13:00.000Z&to=2026-12-16T11:13:59.999Z) · Request ID `2acc26b5-9e88-4adf-9423-c29e22c7dc1d` |
| REF-01 · P0 | Psikolog tidak bisa memilih fasilitas rujukan. `GET /referral/nearest-facilities` mengembalikan 403. | [Grafana · 16 Des 19.44 WIB](https://muammarzaki.grafana.net/public-dashboards/e2ae72109983418280e4624c73751181?from=2026-12-16T12:44:00.000Z&to=2026-12-16T12:44:59.999Z) · Request ID `e424b4bf-8bd7-458f-9287-81ada4122fc6` |
| SES-01 · P0 | Terjadi deadlock saat masuk sesi, keluar sesi, dan finalisasi catatan. | [Log sesi](docs/qa/INVESTIGASI-421-17-DES.md) |

## Temuan kontrak dan reproduksi lokal · P0

Dampak berikut belum dikonfirmasi ulang lewat transaksi staging.

| ID | Temuan |
|---|---|
| [RX-01](docs/qa/RESEP-422-17-DES.md) | Validator resep menolak ID konsultasi dan obat berformat ULID yang digunakan di staging. |
| [REF-02](docs/qa/RUJUKAN-403-17-DES.md) | Pengajuan rujukan mewajibkan `reasonId` dan `reasonName`. OpenAPI tidak mencantumkan sumber daftar alasan. |
| [FU-01](docs/qa/INVESTIGASI-421-17-DES.md) | Daftar tindak lanjut tanpa filter status dapat kosong meski rekomendasi tersedia. |
| [FU-02](docs/qa/INVESTIGASI-421-17-DES.md) | Pembuatan tagihan saat pemesanan sesi lanjutan gagal dengan `GATEWAY_FEE_NOT_CONFIGURED`. |
| [FU-03](docs/qa/INVESTIGASI-421-17-DES.md) | Endpoint tagihan saat ini hanya mengembalikan `INITIAL`. Checkout tidak dapat membaca tagihan `FOLLOW_UP`. |
| [REG-01](docs/qa/INVESTIGASI-421-17-DES.md) | Pembuatan profil pasien umum ditolak tanpa nomor rekam medis, jenis jaminan, dan nomor asuransi. |

## [Catatan lain · P1](docs/qa/INVESTIGASI-421-17-DES.md)

- **SES-02 dan PAT-01** — Respons 400 saat masuk sesi dan heartbeat, serta 503 saat membuka detail pasien. Penyebab belum terkonfirmasi.
- **INT-01** — Log mencatat kegagalan sinkronisasi SATUSEHAT dan pemrosesan CDSS.
