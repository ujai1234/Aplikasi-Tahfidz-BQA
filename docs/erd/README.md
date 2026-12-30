# Kamus data · Aplikasi-Tahfidz-BQA

[Kembali ke README](../../README.md) · [Skema Tahfidz](../../server/src/db/schema.ts)

11 tabel dalam cakupan dokumentasi ini. Tipe dan kewajiban nilai mengikuti deklarasi Drizzle. PK adalah identitas baris. UK adalah keunikan satu kolom. Indeks gabungan dicantumkan terpisah. Kolom yang menerima NULL masih dapat diwajibkan oleh API pada kondisi tertentu.

**Cara membaca.** PK = kunci utama, UK = unik, FK = referensi Drizzle. Tanda ? berarti boleh NULL. Lingkaran berarti nol, garis tegak berarti satu dan kaki bercabang berarti banyak. Garis putus-putus berwarna emas perlu dibaca bersama kolom Dasar. LOG adalah kaitan logis tanpa FK di model.

[absensi_ustadz](#absensi_ustadz) · [account](#account) · [session](#session) · [settings](#settings) · [students](#students) · [tahfidz_audit_logs](#tahfidz_audit_logs) · [tahfidz_evaluations](#tahfidz_evaluations) · [tahfidz_tasmi](#tahfidz_tasmi) · [user](#user) · [users](#users) · [verification](#verification)

## absensi_ustadz

[Presensi dan identitas pengajar](honor.svg)

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `id` | TEXT | Tidak | PK |
| `tanggal` | TEXT | Tidak | — |
| `jam` | TEXT | Tidak | — |
| `username` | TEXT | Tidak | LOG → `users.username` |
| `nama` | TEXT | Tidak | — |
| `sesi` | TEXT | Tidak | — |
| `halqah` | TEXT | Ya | — |
| `status` | TEXT | Tidak | — |
| `jarak_meter` | INTEGER | Ya | — |
| `lokasi_validasi` | INTEGER | Tidak | — |
| `keterangan` | TEXT | Ya | — |
| `is_admin_override` | INTEGER | Tidak | — |
| `created_by` | TEXT | Tidak | — |
| `created_at` | TEXT | Tidak | — |

Indeks pada `tanggal`.

Indeks pada `username`.

## account

[Akun dan sesi](auth.svg)

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `id` | TEXT | Tidak | PK |
| `account_id` | TEXT | Tidak | — |
| `provider_id` | TEXT | Tidak | — |
| `user_id` | TEXT | Tidak | FK → `user.id` |
| `access_token` | TEXT | Ya | — |
| `refresh_token` | TEXT | Ya | — |
| `id_token` | TEXT | Ya | — |
| `access_token_expires_at` | INTEGER | Ya | — |
| `refresh_token_expires_at` | INTEGER | Ya | — |
| `scope` | TEXT | Ya | — |
| `password` | TEXT | Ya | — |
| `created_at` | INTEGER | Tidak | — |
| `updated_at` | INTEGER | Tidak | — |

## session

[Akun dan sesi](auth.svg)

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `id` | TEXT | Tidak | PK |
| `expires_at` | INTEGER | Tidak | — |
| `token` | TEXT | Tidak | UK |
| `created_at` | INTEGER | Tidak | — |
| `updated_at` | INTEGER | Tidak | — |
| `ip_address` | TEXT | Ya | — |
| `user_agent` | TEXT | Ya | — |
| `user_id` | TEXT | Tidak | FK → `user.id` |

## settings

Konfigurasi aplikasi Tahfidz.

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `key` | TEXT | Tidak | PK |
| `value` | TEXT | Tidak | — |
| `updated_at` | TEXT | Tidak | — |

## students

[Evaluasi dan tasmi’](tah.svg)

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `id` | TEXT | Tidak | PK |
| `nis` | TEXT | Tidak | — |
| `name` | TEXT | Tidak | — |
| `class_name` | TEXT | Tidak | — |
| `class_pesantren` | TEXT | Ya | — |
| `halqah` | TEXT | Ya | — |
| `tingkatan` | INTEGER | Ya | — |
| `jalur` | TEXT | Ya | — |
| `gender` | TEXT | Tidak | — |
| `status` | TEXT | Tidak | — |
| `created_at` | INTEGER | Tidak | — |

Indeks unik pada `nis`.

Indeks pada `halqah`.

## tahfidz_audit_logs

Jejak aktivitas Tahfidz.

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `id` | INTEGER | Tidak | PK |
| `user_id` | INTEGER | Ya | — |
| `username` | TEXT | Tidak | — |
| `action` | TEXT | Tidak | — |
| `detail` | TEXT | Ya | — |
| `created_at` | TEXT | Tidak | — |

## tahfidz_evaluations

[Evaluasi dan tasmi’](tah.svg)

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `id` | TEXT | Tidak | PK |
| `date` | TEXT | Tidak | — |
| `session` | TEXT | Tidak | — |
| `student_id` | TEXT | Tidak | FK → `students.id` |
| `status` | TEXT | Tidak | — |
| `notes` | TEXT | Ya | — |
| `teacher_name` | TEXT | Tidak | — |
| `juz_completed` | INTEGER | Tidak | — |
| `created_at` | INTEGER | Tidak | — |

Indeks pada `date`.

## tahfidz_tasmi

[Evaluasi dan tasmi’](tah.svg)

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `id` | TEXT | Tidak | PK |
| `date` | TEXT | Tidak | — |
| `student_id` | TEXT | Tidak | FK → `students.id` |
| `type` | TEXT | Tidak | — |
| `score` | INTEGER | Tidak | — |
| `predicate` | TEXT | Tidak | — |
| `passed` | INTEGER | Tidak | — |
| `examiner_name` | TEXT | Ya | — |
| `created_at` | INTEGER | Tidak | — |

Indeks pada `date`.

## user

[Akun dan sesi](auth.svg)

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `id` | TEXT | Tidak | PK |
| `name` | TEXT | Tidak | — |
| `email` | TEXT | Tidak | UK |
| `email_verified` | INTEGER | Tidak | — |
| `image` | TEXT | Ya | — |
| `created_at` | INTEGER | Tidak | — |
| `updated_at` | INTEGER | Tidak | — |

## users

[Presensi dan identitas pengajar](honor.svg)

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `id` | INTEGER | Tidak | PK |
| `username` | TEXT | Tidak | — |
| `password_hash` | TEXT | Tidak | — |
| `nama` | TEXT | Tidak | — |
| `role` | TEXT | Tidak | — |
| `halqah` | TEXT | Ya | — |
| `email` | TEXT | Ya | — |
| `lembaga` | TEXT | Ya | — |
| `status` | TEXT | Tidak | — |
| `created_at` | TEXT | Tidak | — |
| `updated_at` | TEXT | Tidak | — |

Indeks unik pada `username`.

Indeks unik pada `email`.

## verification

Verifikasi identitas dan masa berlaku.

| Kolom | SQLite | NULL | Kunci dan referensi |
|---|---|---|---|
| `id` | TEXT | Tidak | PK |
| `identifier` | TEXT | Tidak | — |
| `value` | TEXT | Tidak | — |
| `expires_at` | INTEGER | Tidak | — |
| `created_at` | INTEGER | Tidak | — |
| `updated_at` | INTEGER | Tidak | — |
