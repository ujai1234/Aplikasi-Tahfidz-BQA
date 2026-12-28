# Tahfidz BQA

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
