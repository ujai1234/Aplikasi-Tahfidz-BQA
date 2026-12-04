# Pilot jadwal Tahfidz

Tanggal mulai yang disepakati: **7 Desember 2026 WIB**. Aturan pilot aktif dari
tanggal `TAHFIDZ_PILOT_FROM`. Jika nilai kosong, aturan jadwal lama tetap aktif.

| Hari (WIB) | Pagi | Magrib/malam |
|---|---|---|
| Senin–Rabu | Pengawasan Tahfidz | Pengawasan Tahfidz |
| Kamis | Pengawasan Tahfidz | Tutup |
| Jumat | Setoran dengan penguji luar, tidak masuk presensi pengawas internal | — |
| Sabtu | Murojaah, tugas rutin | Tutup |
| Ahad | Tutup | Murojaah, tugas rutin |

Jam pagi dan Magrib mengikuti Pengaturan → Waktu Presensi (bawaan
04.30–06.00 dan 18.00–20.00 WIB). Evaluasi santri dan alur Tasmi' tidak diubah.
Ustadz/ustadzah aktif dalam roster muqim menerima tambahan Rp20.000 untuk satu
catatan Hadir di sesi pengawasan Tahfidz. Murojaah tetap tercatat tetapi tidak
menambah kafaah. Izin dan sakit tidak dibayar. Tarif pelajaran umum HRIS tidak
berubah. Nominal dan jenis tugas disimpan saat presensi dicatat, sehingga
perubahan roster tidak mengubah honor presensi yang sudah tercatat. Catatan
lama sebelum tanggal berlaku tetap menggunakan rekap lama. Presensi Hadir
dengan klasifikasi lama atau tanpa klasifikasi pada atau setelah tanggal
berlaku akan ditandai untuk peninjauan dan tidak ditambahkan ke subtotal sampai
diverifikasi. Perubahan ini tidak menulis ulang catatan presensi.

## Rilis terkoordinasi dengan HRIS
1. Siapkan cadangan database dan ujicoba pemulihan sebelum rollout. Jangan
   uji tulis presensi menggunakan akun atau database produksi.
2. Di pengelola rahasia deployment, isikan **nilai acak yang sama** untuk
   `TAHFIDZ_PAYROLL_API_KEY` pada Tahfidz dan HRIS (minimal 32 karakter).
   Jangan memasukkan nilai ke Git, log, chat, atau env frontend. Atur
   `TAHFIDZ_API_URL` di server HRIS jika alamat publik standar tidak digunakan.
3. Di server Tahfidz, set `TAHFIDZ_PILOT_FROM=2026-12-07`. Ambil ID numerik
   akun dari daftar Pengguna melalui akses Admin, cocokkan identitas dengan
   roster yang disetujui, dan set `TAHFIDZ_MUQIM_IDS` sebagai daftar dipisah koma.
   Jangan memasukkan Admin atau menebak identitas dari nama/email yang ambigu.
   Konfigurasi tersebut tidak dimasukkan ke repositori.
4. Pastikan tanggal pilot sudah diatur sebelum sesi pertama (Senin pukul
   04.30 WIB jika jam bawaan belum diubah) dan deploy kedua revisi pada jendela
   yang sama. Pastikan pula roster berlaku untuk semua sesi berhonor: aplikasi
   memeriksa daftar muqim, belum mendukung penugasan per sesi. Periksa status dari akun
   Admin/Keuangan HRIS, rekap yang baru serta satu bulan lama. Jika rekap
   menandai sesi atau akun perlu ditinjau, cocokkan datanya sebelum pembayaran.
   Jangan mengembalikan endpoint versi lama yang tidak mewajibkan kredensial.
5. Jangan gunakan nilai nol pada dashboard Finance sebagai bukti koneksi bila
   feed Tahfidz gagal. Tinjau status di HRIS dan cocokkan subtotal sebelum bayar.

Tes fixture sintetis: `cd server && npm run build && node --test-force-exit --test dist/test/pilot-payroll.test.js`.
