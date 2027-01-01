import { routes } from "./api-routes";

type Schema = Record<string, unknown>;
type Contract = {
  title?: string;
  note?: string;
  body?: Schema;
  query?: Record<string, Schema>;
  required?: string[];
  result?: Schema;
  code?: number;
  errors?: number[];
};
const text = { type: "string" };
const date = { ...text, format: "date" };
const integer = { type: "integer" };
const number = { type: "number" };
const password = { ...text, format: "password", writeOnly: true };
const object = (properties: Schema, required = Object.keys(properties)) => ({
  type: "object",
  properties,
  required,
});
const list = (items: Schema) => ({ type: "array", items });
const choices = (...values: string[]) => ({ ...text, enum: values });
const gps = {
  latitude: { ...number, minimum: -90, maximum: 90 },
  longitude: { ...number, minimum: -180, maximum: 180 },
  accuracy: {
    ...number,
    exclusiveMinimum: 0,
    description: "Akurasi dalam meter",
  },
};
const history = {
  tanggal: date,
  dari: date,
  sampai: date,
  sesi: choices("Subuh", "Maghrib"),
  status: choices("Hadir", "Izin", "Sakit"),
  halqah: text,
};
const limit = { ...integer, minimum: 1, maximum: 200, default: 100 };
const results = object({ total: integer, data: list({ type: "object" }) });
const level = { ...integer, minimum: 1, maximum: 6 };
const role = choices("Admin", "Ustadz", "Ustadzah", "Kepsek");
const active = choices("Aktif", "Nonaktif");
const account = {
  username: { ...text, minLength: 3 },
  nama: text,
  password: { ...password, minLength: 6 },
  role,
  halqah: text,
  email: { ...text, format: "email" },
  lembaga: text,
};
const student = {
  nama: text,
  halqah: text,
  tingkatan: level,
  jalur: choices("Reguler", "Akselerasi", "Khusus"),
  jenisKelamin: choices("Laki-laki", "Perempuan"),
};
const contracts: Record<string, Contract> = {
  "GET /health": {
    title: "Periksa layanan Tahfidz",
    result: object({
      status: { ...text, example: "ok" },
      app: text,
      time: text,
    }),
  },
  "POST /auth/login": {
    title: "Masuk dengan username atau email",
    body: object({ usernameOrEmail: text, password }),
    result: object({
      token: { ...text, readOnly: true },
      user: { type: "object" },
    }),
    errors: [429],
    note: "JWT berlaku lima menit. Simpan di penyimpanan aman perangkat.",
  },
  "POST /auth/refresh": {
    title: "Perbarui JWT yang masih berlaku",
    result: object({ token: text }),
  },
  "GET /auth/me": { title: "Profil pengguna aktif" },
  "GET /dashboard": {
    query: {
      mode: choices("all", "today", "date", "week", "month", "year"),
      tanggal: date,
      halqah: text,
      bulan: { ...integer, minimum: 1, maximum: 12 },
      tahun: { ...integer, minimum: 2020, maximum: 2040 },
    },
    title: "Ringkasan sesuai peran dan halaqah",
  },
  "GET /evaluasi": {
    title: "Riwayat evaluasi santri",
    query: {
      tanggal: date,
      halqah: text,
      status: choices("Tuntas", "Sedang", "Recovery"),
      q: text,
      limit: { ...integer, minimum: 1, maximum: 200, default: 100 },
    },
    result: object({ total: integer, data: list({ type: "object" }) }),
  },
  "POST /evaluasi": {
    title: "Catat capaian hafalan",
    body: object(
      {
        santriId: text,
        sesi: choices("Subuh", "Maghrib"),
        tanggal: date,
        statusCapaian: choices("Tuntas", "Sedang", "Recovery"),
        penyebab: text,
        targetJuz: text,
        catatan: text,
      },
      ["santriId", "sesi", "statusCapaian"],
    ),
    result: object({ evaluasi: { type: "object" } }),
  },
  "POST /tasmi": {
    title: "Simpan hasil tasmi’",
    body: object(
      {
        santriId: text,
        jenisTasmi: choices("Pekanan", "Per 3 Bulan", "Per 6 Bulan"),
        nilai: { ...integer, minimum: 0, maximum: 100 },
        tanggal: date,
        catatan: text,
        penguji: text,
      },
      ["santriId", "jenisTasmi", "nilai"],
    ),
    result: object({ tasmi: { type: "object" } }),
  },
  "GET /absensi/export": {
    title: "Ekspor riwayat presensi",
    query: history,
    result: results,
  },
  "POST /absensi/izin": {
    title: "Ajukan izin atau sakit",
    body: object({
      status: choices("Izin", "Sakit"),
      keterangan: { ...text, minLength: 3 },
    }),
  },
  "POST /absensi/override": {
    title: "Koreksi presensi pengajar",
    body: object(
      {
        username: text,
        sesi: history.sesi,
        status: history.status,
        keterangan: text,
      },
      ["username", "sesi", "status"],
    ),
  },
  "GET /santri": {
    title: "Cari santri",
    query: {
      halqah: text,
      tingkatan: level,
      status: choices("Aktif", "Tidak Aktif"),
      q: text,
    },
    result: results,
  },
  "POST /santri": {
    title: "Daftarkan santri",
    body: object({ ...student, nis: text }, [
      "nis",
      "nama",
      "halqah",
      "tingkatan",
    ]),
  },
  "PUT /santri/{id}": {
    title: "Perbarui santri",
    body: object({ ...student, statusAktif: { type: "boolean" } }, []),
  },
  "PATCH /santri/{id}/mutasi": {
    title: "Pindah halaqah",
    body: object({ halqah: text, tingkatan: level }, ["halqah"]),
  },
  "GET /tasmi": {
    title: "Riwayat tasmi’",
    query: {
      q: text,
      halqah: text,
      jenis: choices("Pekanan", "Per 3 Bulan", "Per 6 Bulan"),
      kelulusan: choices("Lulus", "Tidak Lulus"),
      limit,
    },
  },
  "GET /users": {
    title: "Pengguna sistem",
    query: { role, status: active, halqah: text, q: text },
    result: results,
  },
  "POST /users": {
    title: "Buat akun",
    body: object(account, ["username", "password", "nama", "role"]),
  },
  "PUT /users/{id}": { title: "Ubah akun", body: object(account, []) },
  "PATCH /users/{id}/status": {
    title: "Ubah status akun",
    body: object({ status: active }),
  },
  "PUT /auth/password": {
    title: "Ubah kata sandi",
    body: object({ password: { ...password, minLength: 6 } }),
  },
  "GET /absensi": {
    query: { ...history, page: { ...integer, minimum: 1 }, limit },
    title: "Riwayat presensi pengajar",
    result: object({
      total: integer,
      page: integer,
      pages: integer,
      data: list({ type: "object" }),
    }),
  },
  "POST /absensi/presensi": {
    title: "Absen dengan koordinat GPS",
    body: object({ ...gps, keterangan: text }, ["latitude", "longitude"]),
    result: object({ absensi: { type: "object" } }),
  },
  "GET /payroll": {
    title: "Rekap honor bulanan untuk HRIS",
    query: { bulan: { ...integer, minimum: 1, maximum: 12 }, tahun: integer },
    required: ["bulan", "tahun"],
    result: object({ totalHonor: integer, items: list({ type: "object" }) }),
    errors: [503],
  },
  "POST /integrations/guardian/student-summary": {
    title: "Ringkasan santri untuk HRIS",
    body: object({ nis: text, name: text, gender: choices("L", "P") }),
  },
};
const access = {
  public: "Akses awal atau status layanan",
  admin: "Admin",
  member: "Admin, Kepsek, Ustadz atau Ustadzah sesuai cakupan",
  writer: "Admin, Ustadz atau Ustadzah sesuai penugasan",
  google: "Sesi Better Auth Google",
  key: "Khusus server HRIS. Jangan gunakan kunci di aplikasi mobile.",
  service:
    "Integrasi wali antarserver. Jangan gunakan token layanan di aplikasi mobile.",
};
const schemes = {
  JWT: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
  GoogleSession: {
    type: "apiKey",
    in: "cookie",
    name: "better-auth.session_token",
  },
  PayrollKey: {
    type: "apiKey",
    in: "header",
    name: "x-api-key",
    description: "Khusus server. Jangan masukkan rahasia produksi.",
  },
  GuardianService: {
    type: "http",
    scheme: "bearer",
    description: "Token antarserver, terpisah dari JWT pengguna.",
  },
};
const titles = { tahfidz: "Tahfidz" };

const errors: Record<number, string> = {
  400: "Masukan tidak valid",
  401: "Autentikasi diperlukan atau sesi berakhir",
  403: "Hak akses tidak cukup",
  404: "Data tidak ditemukan",
  409: "Konflik dengan data tersimpan",
  422: "Data tidak memenuhi aturan layanan",
  428: "Silakan masuk kembali",
  429: "Terlalu banyak permintaan",
  503: "Layanan belum tersedia",
};
const verbs: Record<string, string> = {
  GET: "Baca",
  POST: "Proses",
  PATCH: "Perbarui",
  PUT: "Simpan",
  DELETE: "Hapus",
};
const json = (schema: Schema) => ({ "application/json": { schema } });

function build(name: keyof typeof routes) {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const [method, path, role, tag] of routes[name]) {
    const key = method + " " + path;
    const contract: Contract = contracts[key] ?? {};
    const parameters: Schema[] = Array.from(
      path.matchAll(/\{(\w+)\}/g),
      ([, field]) => ({
        name: field,
        in: "path",
        required: true,
        schema: field === "kind" ? choices("ktp", "kk", "beasiswa") : text,
      }),
    );
    for (const [field, schema] of Object.entries(contract.query ?? {})) {
      parameters.push({
        name: field,
        in: "query",
        required: contract.required?.includes(field) ?? false,
        schema,
      });
    }
    const status =
      contract.code ??
      (method === "POST" &&
      [
        "/santri",
        "/users",
        "/evaluasi",
        "/tasmi",
        "/absensi/presensi",
        "/absensi/izin",
        "/absensi/override",
      ].includes(path)
        ? 201
        : 200);
    const responses: Record<string, Schema> = {
      [status]: {
        description: "Berhasil",
        ...(contract.result && { content: json(contract.result) }),
      },
    };
    for (const code of [400, 401, 403, ...(contract.errors ?? [])]) {
      responses[code] = {
        description: errors[code],
        content: json({
          ...object({ error: text }, []),
          example: { error: errors[code] },
        }),
      };
    }
    const security =
      role === "public"
        ? []
        : role === "service"
          ? [{ GuardianService: [] }]
          : role === "google"
            ? [{ GoogleSession: [] }]
            : role === "key"
              ? [{ PayrollKey: [] }]
              : [{ JWT: [] }, { GoogleSession: [] }];
    const operation = {
      tags: [tag],
      operationId:
        name +
        "_" +
        method.toLowerCase() +
        path.replace(/[{}]/g, "").replace(/[^a-zA-Z0-9]+/g, "_"),
      summary:
        contract.title ??
        verbs[method] + " " + path.slice(1).replace(/[-/]/g, " "),
      description: [
        access[role],
        contract.note,
        !contracts[key] && "Inventaris rute. Detail payload belum dimodelkan.",
      ]
        .filter(Boolean)
        .join(" · "),
      security,
      parameters,
      responses,
      ...(contract.body && {
        requestBody: { required: true, content: json(contract.body) },
      }),
    };
    (paths["/api" + path] ??= {})[method.toLowerCase()] = operation;
  }
  return {
    openapi: "3.1.0",
    info: {
      title: "BQA · " + titles[name],
      version: "1.0.0",
      description:
        "Referensi internal. Contoh sintetis. Skema mencakup bidang utama dan belum mencakup semua variasi respons. Hak akses API tetap diperiksa oleh layanan terkait.",
    },
    servers: [{ url: "/" }],
    paths,
    components: { securitySchemes: schemes },
  };
}

export const documents = { tahfidz: () => build("tahfidz") };
