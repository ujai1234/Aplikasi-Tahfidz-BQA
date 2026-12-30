![Tahfidz BQA — Hafalan santri dan kegiatan halaqah](docs/cover.svg)

# Tahfidz BQA

Pengajar mencatat evaluasi hafalan dan tasmi’ per santri. Pimpinan meninjau perkembangan halaqah, sementara admin menggunakan presensi pengajar sebagai dasar rekap honor.

[Produk](#produk) · [Pengalaman pengguna](#pengalaman-pengguna) · [Teknologi](#teknologi) · [Pengembangan](#panduan-teknis) · [Panduan API](server/README.md)

## Produk

### 01. Kebutuhan produk (PRD)

Riwayat evaluasi dan tasmi’ harus dapat dibaca secara terpisah. Grafik pekanan menunjukkan aktivitas pencatatan. Untuk menilai capaian hafalan, periksa juga perkembangan juz dan hasil evaluasi santri.

### 02. Persona pengguna

| Pengguna | Tugas utama | Hasil yang diharapkan |
| --- | --- | --- |
| Ustadz dan ustadzah | Catat evaluasi dan tasmi’ | Riwayat belajar per santri |
| Kepala sekolah | Tinjau tren halaqah | Kelompok yang perlu didampingi terlihat |
| Admin | Kelola data dan presensi pengajar | Rekap per periode tersedia bagi HRIS |

### 03. Alur pengguna

```mermaid
flowchart TD
  A[Pilih santri] --> B{Jenis catatan}
  B --> C[Evaluasi hafalan]
  B --> D[Tasmi]
  C --> E[Riwayat santri]
  D --> E
  E --> F[Tinjau tren pekanan]
```

### 04. Arsitektur informasi

- **Beranda** · Tren pekanan, distribusi santri dan capaian halaqah.
- **Pembelajaran** · Data santri, evaluasi hafalan dan tasmi’.
- **Operasional** · Presensi ustadz, pengaturan dan pengelolaan pengguna sesuai peran.

## Pengalaman pengguna

### 05. Wireframe

Sketsa konseptual dengan data simulasi.

```text
Tren pekanan                  Halaqah A
───────────────────────────────────────
Pekan             01    02    03    04
Evaluasi          12    15    14    18
Tasmi’             2     4     3     5
───────────────────────────────────────
Pekan 04     18 evaluasi  ·  5 tasmi’
```

### 06. Sistem desain

[Komponen grafik](bqa-app/src/components/dashboard) menggunakan garis dan penanda berbeda untuk setiap seri. Batang membandingkan capaian, sedangkan diagram donat memperlihatkan komposisi kelompok.

### 07. Desain UI dan UX

Pilih pekan untuk memeriksa nilai kedua seri. Perubahan pilihan tidak perlu mengulang animasi seluruh grafik. Saat pengguna mengaktifkan pengurangan gerak, data langsung tampil pada posisi akhirnya.

## Teknologi

### 08. Arsitektur sistem

```mermaid
flowchart LR
  A[Next.js] --> B[Express Tahfidz]
  B --> C[Drizzle dan SQLite]
  D[HRIS] -->|Rekap honor| B
  D -->|Perkembangan santri| B
```

### 09. Model data (ERD)

```mermaid
erDiagram
  Santri ||--o{ Evaluasi : memiliki
  Santri ||--o{ Tasmi : mengikuti
```

### 10. API dan keamanan

Model konseptual mengikuti [skema Tahfidz](server/src/db/schema.ts). Evaluasi dan tasmi’ memakai `student_id` yang merujuk data induk santri.

[Router Express](server/src/app.ts) memisahkan `/api/evaluasi`, `/api/tasmi` dan `/api/absensi` dari integrasi `/api/payroll` dan `/api/integrations/guardian`. Simpan kunci integrasi hanya di server. Saat akses rekap gagal, periksa konfigurasi kedua layanan tanpa mencetak nilai kunci.

## Panduan teknis

<details>
<summary><strong>Struktur repositori, pengembangan lokal dan operasional</strong></summary>

| Direktori | Fungsi |
| --- | --- |
| [bqa-app](bqa-app) | Antarmuka Next.js |
| [server](server/README.md) | API Express, autentikasi dan SQLite |
| [docs](docs) | Rancangan produk dan catatan UI |

Jalankan `npm ci --legacy-peer-deps` dan `npm run dev` di masing-masing direktori aplikasi.
Lihat `server/.env.example` untuk konfigurasi lokal. Gunakan Node.js 22.

## Operasional

Coolify membangun Dockerfile di akar repositori. `start.sh` menjalankan kedua layanan.
Gunakan volume persisten untuk SQLite. Simpan rahasia di konfigurasi server.

Saat instalasi pertama, isi `SEED_ADMIN_USERNAME` dan `SEED_ADMIN_PASSWORD` (minimal 12 karakter).
Tanpa nama pengguna khusus, nama awal adalah `admin`. Hapus variabel sandi setelah inisialisasi.
Jika sudah ada pengguna, seed tidak mengubah akun atau data. Tidak ada penghapusan otomatis dengan `--force`.

## Pengujian

- Di `server/`, jalankan `npm run build` dan `node --import tsx --test --test-force-exit src/test/*.test.ts`.
- Di `bqa-app/`, jalankan `npm run lint`, `npm run build` dan `node --experimental-strip-types --test tests/*.test.mjs`.
- Uji integrasi manual `npm run test:integration` melakukan penulisan. Gunakan hanya database uji dengan akun fiktif.

</details>
