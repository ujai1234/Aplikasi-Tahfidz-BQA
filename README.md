![Tahfidz BQA — Hafalan santri dan kegiatan halaqah](docs/cover.svg)

# Tahfidz BQA

Pengajar mencatat evaluasi hafalan dan tasmi’ per santri. Pimpinan meninjau perkembangan halaqah, sementara admin menggunakan presensi pengajar sebagai dasar rekap honor.

[ERD](#09-model-data-erd) · [Kamus data](docs/erd/README.md) · [Arsitektur](#08-arsitektur-sistem) · [Produk](#produk) · [Pengalaman pengguna](#pengalaman-pengguna) · [Pengembangan](#panduan-teknis) · [Panduan API](server/README.md)

## Produk

### 01. Kebutuhan produk (PRD)

Riwayat evaluasi dan tasmi’ harus dapat dibaca secara terpisah. Grafik pekanan menunjukkan aktivitas pencatatan. Untuk menilai capaian hafalan, periksa juga perkembangan juz dan hasil evaluasi santri.

#### Perkembangan santri dan honor pengajar

Evaluasi mengukur kegiatan belajar. Tasmi’ mencatat hasil pengujian hafalan. Honor berasal dari presensi pengajar. Tiga jalur ini memiliki unit hitung berbeda.

**Skenario penerimaan** · Gunakan contoh berikut pada data uji. Hasil yang diharapkan menjadi acuan pemeriksaan, bukan laporan pengujian produksi.

| Kasus | Kondisi | Hasil yang diperiksa |
|---|---|---|
| Evaluasi | Santri hadir dalam sesi Subuh dan Maghrib | Periksa riwayat berdasarkan tanggal serta sesi |
| Grafik | Dua evaluasi dan satu tasmi’ pada pekan yang sama | Dua seri bernilai 2 dan 1, terpisah dari jumlah juz |
| Integrasi wali | Identitas lintas layanan tidak cocok | Jangan tampilkan ringkasan anak lain |
| Honor | Kunci layanan belum tersedia | Layanan melaporkan kendala dan tidak menyimpulkan honor nol |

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

Untuk evaluasi, pilih santri, sesi dan status capaian. Untuk tasmi’, tinjau nilai dan predikat pada riwayat pengujian. Untuk honor, periksa catatan presensi pengajar pada bulan terkait, termasuk sesi dan halaqah. Jumlah evaluasi yang dicatat tidak digunakan sebagai jumlah jam mengajar.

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

**Layar kerja terkait** · Usulan susunan untuk lebar ponsel.

```text
Evaluasi harian          Halaqah A
Santri                   Santri 01
Sesi                     Subuh  ▾
Capaian                  Sedang ▾
[ Catatan pengajar ]     [ Simpan ]
```

### 06. Sistem desain

[Komponen grafik](bqa-app/src/components/dashboard) menggunakan garis dan penanda berbeda untuk setiap seri. Batang membandingkan capaian, sedangkan diagram donat memperlihatkan komposisi kelompok.

#### Acuan BQA Design System v1.0.0

Pedoman berikut merupakan target desain bersama. Font dan warna yang sudah dipakai dapat berbeda antarhalaman.

| Elemen | Spesifikasi | Pemakaian |
|---|---|---|
| Navigasi dan salam | Hijau tua `#065f46`, hijau `#047857` | Nama aplikasi, peran dan tanggal. Motif geometris tipis di latar. |
| Aksen | Emas `#d97706` dan `#fbbf24` | Garis aktif 4 px, tindakan utama dan penanda pilihan |
| Permukaan | Krem `#faf9f6`, putih `#ffffff`, gelap `#121e19` | Panel dengan batas lembut dan ruang antarbagian |
| Tipografi | Plus Jakarta Sans dan Amiri untuk Arab | Judul 24 px, subjudul 18 px, isi 14 px, angka utama 30 px pada skala dasar |
| Status | Hijau, amber, merah | Sertakan teks status agar makna tetap terbaca tanpa warna |

Bedakan label Tuntas, Sedang dan Recovery. Pada ponsel tampilkan angka pekan terpilih di bawah garis. Pada layar lebar sandingkan grafik dengan distribusi santri tanpa menyatukan kedua satuan.

### 07. Desain UI dan UX

Pilih pekan untuk memeriksa nilai kedua seri. Perubahan pilihan tidak perlu mengulang animasi seluruh grafik. Saat pengguna mengaktifkan pengurangan gerak, data langsung tampil pada posisi akhirnya.

**Uji usability yang disarankan** · Pada lebar 360 px, cek agar aksi utama dapat dijangkau dan tabel dapat digulir tanpa menggeser seluruh halaman. Pada desktop, uji urutan Tab dan pengembalian fokus saat dialog ditutup. Bedakan memuat, hasil kosong dan gagal. Periksa kontras label tombol, terutama pada emas, dan hormati preferensi pengurangan gerak.

## Teknologi

### 08. Arsitektur sistem

```mermaid
flowchart LR
  A[Next.js] --> B[Express Tahfidz]
  B --> C[Drizzle dan SQLite]
  D[HRIS] -->|Rekap honor| B
  D -->|Perkembangan santri| B
```

#### Tanggung jawab komponen

| Komponen | Peran dan batas data |
|---|---|
| Next.js | Antarmuka mengambil data melalui jalur API. Konfigurasi Dockerfile tunggal meneruskan permintaan dari port 3000 ke API internal 4000. |
| Express | Router terpisah untuk evaluasi, tasmi’, presensi, penggajian dan ringkasan wali. Hak tulis dipisahkan dari hak baca. |
| SQLite Tahfidz | Menyimpan data induk santri, catatan pembelajaran, kehadiran pengajar dan akun. ID lokal tidak otomatis sama dengan HRIS. |
| Pemanggil eksternal | HRIS meminta ringkasan terotorisasi. Browser wali tidak mengakses tabel Tahfidz secara langsung. |

#### Urutan permintaan

```mermaid
sequenceDiagram
  participant W as Portal
  participant H as HRIS
  participant T as API Tahfidz
  participant D as SQLite Tahfidz
  W->>H: Minta perkembangan anak
  H->>H: Verifikasi wali dan hubungan anak
  H->>T: POST ringkasan santri
  T->>D: Cari NIS dan cek nama serta gender
  alt Identitas cocok
    T->>D: Baca evaluasi dan tasmi
    T-->>H: Ringkasan belajar
    H-->>W: Progres dan tren
  else Identitas tidak cocok
    T-->>H: Ringkasan tidak tersedia
  end
```

**Pilihan deployment.** [Dockerfile](Dockerfile) menjalankan web dan API dalam satu kontainer. [Compose](docker-compose.yml) memisahkan keduanya dan mengarahkan web ke layanan API. Pada Compose, pasang rahasia penggajian pada layanan API saat runtime. Cadangkan data Tahfidz terpisah dari HRIS.

### 09. Model data (ERD)

[Kamus 11 tabel dan 97 kolom](docs/erd/README.md) · Diagram menampilkan kolom pilihan. Setiap tabel di bawah gambar menjelaskan arah relasi dalam kedua arah.

**Cara membaca.** PK = kunci utama, UK = unik, FK = referensi Drizzle. Tanda ? berarti boleh NULL. Lingkaran berarti nol, garis tegak berarti satu dan kaki bercabang berarti banyak. Garis putus-putus berwarna emas perlu dibaca bersama kolom Dasar. LOG adalah kaitan logis tanpa FK di model.

#### Evaluasi dan tasmi’

Pisahkan evaluasi per sesi dari hasil tasmi’. Hitung masing-masing sebelum menggabungkan ringkasan agar dua evaluasi dan tiga tasmi’ tidak menghasilkan enam baris hitungan.

![ERD Evaluasi dan tasmi’](docs/erd/tah.svg)

| Kolom anak | Kunci induk | Induk per anak | Anak per induk | Dasar |
|---|---|---|---|---|
| `tahfidz_evaluations.student_id` | `students.id` | 1 | 0..N | FK |
| `tahfidz_tasmi.student_id` | `students.id` | 1 | 0..N | FK |

#### Presensi dan identitas pengajar

Presensi menyimpan username dalam bentuk teks. Pengaitan ke akun merupakan pencocokan aplikasi. Periksa tanggal, sesi, status dan halaqah sebelum mengartikan rekap sebagai honor.

![ERD Presensi dan identitas pengajar](docs/erd/honor.svg)

| Kolom anak | Kunci induk | Induk per anak | Anak per induk | Dasar |
|---|---|---|---|---|
| `absensi_ustadz.username` | `users.username` | 1 | 0..N | LOG |

<details>
<summary><strong>Akun dan sesi</strong> · user / account / session</summary>

#### Akun dan sesi

Akun penyedia dan sesi merujuk user. Jangan memasukkan isi token atau sandi dalam dokumentasi, tangkapan layar dan log.

![ERD Akun dan sesi](docs/erd/auth.svg)

| Kolom anak | Kunci induk | Induk per anak | Anak per induk | Dasar |
|---|---|---|---|---|
| `account.user_id` | `user.id` | 1 | 0..N | FK |
| `session.user_id` | `user.id` | 1 | 0..N | FK |

</details>

### 10. API dan keamanan

Model konseptual mengikuti [skema Tahfidz](server/src/db/schema.ts). Evaluasi dan tasmi’ memakai `student_id` yang merujuk data induk santri.

[Router Express](server/src/app.ts) memisahkan `/api/evaluasi`, `/api/tasmi` dan `/api/absensi` dari integrasi `/api/payroll` dan `/api/integrations/guardian`. Simpan kunci integrasi hanya di server. Saat akses rekap gagal, periksa konfigurasi kedua layanan tanpa mencetak nilai kunci.

| Operasi | Masukan dan pemeriksaan |
|---|---|
| `POST /api/evaluasi` | `santriId`, sesi Subuh atau Maghrib dan `statusCapaian` Tuntas, Sedang atau Recovery. Rute memerlukan hak tulis. |
| `POST /api/absensi/presensi` | Presensi pengajar melalui router absensi dengan validasi badan permintaan |
| `POST /api/integrations/guardian/student-summary` | Pencocokan NIS tunggal, nama yang dinormalisasi dan gender |
| `GET /api/payroll?bulan=11&tahun=2026` | Permintaan dari server HRIS untuk rekap November 2026 |

Pada [router honor](server/src/routes/payroll.routes.ts), 503 menandakan konfigurasi kunci belum siap bila kunci kurang dari 32 karakter. Pada 401 periksa kesamaan kunci antarlayanan. Jangan mencetak header autentikasi. Periksa juga [validasi evaluasi](server/src/routes/evaluasi.routes.ts).

## Dokumentasi API untuk pengembang

| Layanan | Swagger UI | Ekspor OpenAPI 3.1 |
|---|---|---|
| Tahfidz | `/api/docs/tahfidz` | `/api/docs/tahfidz/openapi.json` |

Masuk sebagai **Admin aktif Tahfidz**, lalu buka halaman pada domain Tahfidz di **tab yang sama** sebelum sesi berakhir. Pada login JWT, navigasi awal dapat menjawab 401 dengan halaman pemeriksaan sesi. Halaman itu meminta spesifikasi dan aset menggunakan sesi tab. Jika diminta masuk lagi, ulangi login. Untuk klien HTTP gunakan Bearer pengguna admin yang masih berlaku.

**Aktivasi Coolify.** Setelah kode terpasang, tambahkan `API_DOCS_ENABLED=true` sebagai variabel runtime layanan API Tahfidz (service api pada Compose). Terapkan perubahan kontainer. Nilai selain `true` menutup seluruh jalur dokumentasi dengan 404. Pertahankan `NODE_ENV=production` pada server.

**Ekspor.** Gunakan tombol **Unduh OpenAPI JSON** untuk mengimpor spesifikasi ke Postman. Alamat server relatif terhadap origin backend. Saat menggunakan berkas lokal, pilih origin HTTPS backend yang sesuai. Simpan berkas untuk penggunaan internal. Jangan menempelkan rahasia integrasi, data keluarga atau dokumen asli ke Swagger.

**Mode pengembangan.** Hanya `NODE_ENV=development` yang menyediakan **Try it out**. Gunakan database uji. Pembatasan peran dan origin tetap berlaku. Aset Swagger dilayani secara lokal tanpa validator daring. Menonaktifkan dokumentasi tidak mematikan API bisnis.

**Cakupan.** [Katalog rute](server/src/lib/api-routes.ts) memetakan metode, jalur, kategori dan cakupan akses. [Skema](server/src/lib/openapi.ts) merinci kontrak utama. Entri bertanda *Inventaris rute* belum memiliki kontrak lengkap untuk pembuatan klien otomatis. Saat mengubah API, perbarui keduanya. Spesifikasi dibuat saat permintaan pertama dan disimpan di memori proses.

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
