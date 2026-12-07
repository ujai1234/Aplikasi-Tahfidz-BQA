const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "/api";

export type Role = "Admin" | "Ustadz" | "Ustadzah" | "Kepsek";
export type CapaianStatus = "Tuntas" | "Sedang" | "Recovery";
export type PresensiStatus = "Hadir" | "Izin" | "Sakit";
export type Sesi = "Subuh" | "Maghrib";

export interface PublicUser {
  id: number;
  username: string;
  nama: string;
  role: Role;
  halqah: string | null;
  email: string | null;
  lembaga: string | null;
  status: "Aktif" | "Nonaktif";
}

export interface Santri {
  id: string; // Was number, now UUID
  nis: string;
  nama: string;
  halqah: string;
  tingkatan: number;
  jalur: "Reguler" | "Akselerasi" | "Khusus";
  jenisKelamin: "Laki-laki" | "Perempuan";
  statusAktif: boolean;
}

export interface Evaluasi {
  id: string;
  tanggal: string;
  sesi: Sesi;
  santriId: string;
  namaSantri: string;
  tingkatan: number;
  halqah: string;
  jalur: string;
  statusCapaian: CapaianStatus;
  penyebab: string | null;
  targetJuz: string | null;
  catatan: string | null;
  createdBy: string;
}

export interface Absensi {
  id: string;
  tanggal: string;
  jam: string;
  username: string;
  nama: string;
  sesi: Sesi;
  halqah: string | null;
  status: PresensiStatus;
  jarakMeter: number | null;
  lokasiValidasi: boolean;
  keterangan: string | null;
  isAdminOverride: boolean;
  createdBy: string;
}

export type AttendanceFilters = {
  tanggal?: string;
  dari?: string;
  sampai?: string;
  sesi?: Sesi;
  status?: PresensiStatus;
  halqah?: string;
};
export type AttendanceExportRow = Pick<Absensi, "tanggal" | "jam" | "nama" | "halqah" | "sesi" |
  "status" | "jarakMeter" | "lokasiValidasi" | "keterangan" | "isAdminOverride">;

export interface Tasmi {
  id: string;
  tanggal: string;
  santriId: string;
  namaSantri: string;
  halqah: string;
  tingkatan: number;
  jenisTasmi: "Pekanan" | "Per 3 Bulan" | "Per 6 Bulan";
  nilai: number;
  predikat: string;
  statusKelulusan: "Lulus" | "Tidak Lulus";
  catatan: string | null;
  penguji: string | null;
  createdBy: string;
}

export interface DashboardFilterQuery {
  [key: string]: string | number | undefined;
  mode?: "all" | "today" | "date" | "week" | "month" | "year";
  tanggal?: string;
  bulan?: number;
  tahun?: number;
  halqah?: string;
}

export interface DashboardPage {
  page: number;
  total: number;
  totalPages: number;
}

export interface DashboardFilterInfo {
  mode: "all" | "today" | "date" | "week" | "month" | "year";
  tanggal: string | null;
  bulan: number | null;
  tahun: number | null;
  halqah: string | null;
  label: string;
  totalEvaluasiPeriode: number;
  totalTasmiPeriode: number;
  evaluasiTanpaSantri?: number;
  tasmiTanpaSantri?: number;
  attendanceDate?: string;
  today?: string;
  presensiLabel?: string;
}

export type DashboardTrendWeek = { start: string; end: string; cutoff: string; partial: boolean; evaluated: number; tested: number };

export interface DashboardData {
  weeklyTrend?: DashboardTrendWeek[];
  filterInfo?: DashboardFilterInfo;
  halqahOptions?: string[];
  pagination?: Record<"evaluasi" | "tasmi" | "presensi" | "perhatian" | "belumEvaluasi", DashboardPage>;
  santriBelumEvaluasi?: Array<{ nis: string; nama: string; halqah: string; tingkat: number }>;
  stats: {
    totalSantri: number;
    belumEvaluasi?: number;
    tuntas: number;
    sedang: number;
    recovery: number;
    lulusTasmiPercent: number | null;
    evaluatedCount?: number;
    evaluasiPerluVerifikasi?: number;
    tasmiWithValidResult?: number;
    tasmiPerluVerifikasi?: number;
    tasmiLulus?: number;
    testedTasmiCount?: number;
    presensiHadir: number;
    presensiTotal: number;
    presensiSubuh: number;
    presensiMaghrib: number;
  };
  persentaseCapaian?: Array<{
    name: string;
    count: number;
    percent: number | null;
    color: string;
  }>;
  rekapPredikat?: Array<{
    name: string;
    count: number;
  }>;
  presensiBanner?: {
    open: boolean;
    message: string;
    sesi: Sesi | null;
  };
  capaianHalqah: Array<{
    name: string;
    value: number | null;
    perluVerifikasi?: number;
    tuntas?: number;
    sedang?: number;
    recovery?: number;
    totalEvaluasi?: number;
    totalSantri?: number;
  }>;
  distribusiHalqah: Array<{ name: string; total: number; percent: number }>;
  santriPerluPerhatian: Array<{
    nis: string;
    nama: string;
    halqah: string;
    tingkat: number;
    status: CapaianStatus | "Perlu Verifikasi";
    kendala: string;
    target: string;
    catatan?: string;
  }>;
  evaluasiTerbaru?: Array<{
    id: string;
    tanggal: string;
    sesi: Sesi;
    santriId: string;
    namaSantri: string;
    halqah: string;
    tingkatan: number;
    statusCapaian: CapaianStatus | "Perlu Verifikasi";
    penyebab: string | null;
    catatan: string | null;
    createdBy: string;
  }>;
  tasmiTerbaru?: Array<{
    id: string;
    tanggal: string;
    santriId: string;
    namaSantri: string;
    halqah: string;
    tingkatan: number;
    jenisTasmi: "Pekanan" | "Per 3 Bulan" | "Per 6 Bulan";
    nilai: number;
    predikat: string;
    statusKelulusan: "Lulus" | "Tidak Lulus" | "Perlu Verifikasi";
    penguji: string | null;
  }>;
  rekapUstadz?: Array<{
    username: string;
    nama: string;
    halqah: string;
    totalSantri: number;
    evaluasiCount: number;
    halqahEvaluasiCount?: number;
    halqahTasmiCount?: number;
    personalAttributionAvailable?: boolean;
    tuntasCount: number;
    perluPerhatianCount: number;
    tasmiCount: number;
    presensiBulanIni: number;
    terakhirInput: string | null;
  }>;
  presensiHariIni?: Array<{
    id: string;
    tanggal: string;
    jam: string;
    username?: string;
    nama: string;
    halqah: string;
    sesi: Sesi;
    status: PresensiStatus;
    jarak: string;
    lokasiValidasi?: boolean | null;
    isAdminOverride?: boolean;
    keterangan?: string | null;
  }>;
  presensiTerbaru: Array<{
    id?: string;
    tanggal: string;
    jam: string;
    username?: string;
    nama: string;
    halqah: string;
    sesi: Sesi;
    status: PresensiStatus;
    jarak: string;
    lokasiValidasi?: boolean | null;
    isAdminOverride?: boolean;
    keterangan?: string | null;
  }>;
  rekapPresensiBulanIni?: Array<{
    username: string;
    nama: string;
    halqah: string;
    subuhHadir: number;
    maghribHadir: number;
    izin: number;
    sakit: number;
    totalHadir: number;
    terakhirAbsen: string | null;
    terakhirJam: string | null;
    terakhirSesi: Sesi | null;
    terakhirStatus: PresensiStatus | null;
  }>;
  bulanIniLabel?: string;
  sesi: {
    subuh: { mulai: string; selesai: string; hadir: number };
    maghrib: { mulai: string; selesai: string; hadir: number };
  };
}

export interface EvaluasiStatus {
  serverDate: string;
  sessions: Record<Sesi, {
    scheduled: boolean; mulai: string; selesai: string; open: boolean; reason: string | null;
  }>;
}

export interface AbsensiStatus {
  serverDate: string;
  serverTime: string;
  sesiBerjalan: { open: boolean; sesi: Sesi | null; reason: string | null };
  sesiHariIni: Array<{ sesi: Sesi; duty: "pengawasan" | "murojaah"; mulai: string; selesai: string }>;
  pesanJadwal: string;
  presensiHariIni: Array<{
    sesi: Sesi;
    status: PresensiStatus;
    jam: string;
    jarakMeter: number | null;
  }>;
  jadwal: {
    subuh: { mulai: string; selesai: string };
    maghrib: { mulai: string; selesai: string };
  };
  geofence?: {
    latitude: number;
    longitude: number;
    radiusMeter: number;
  };
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details?: Record<string, string[]>
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const TOKEN_KEY = "bqa_token";
const SESSION_START_KEY = "bqa_session_start";
export const SESSION_DURATION_MS = 5 * 60 * 1000; // 5 minutes in ms

export function getToken(): string | null {
  if (typeof window === "undefined") return null;

  // Check if session has exceeded 5 minutes
  const sessionStart = localStorage.getItem(SESSION_START_KEY);
  if (sessionStart && Date.now() - Number(sessionStart) > SESSION_DURATION_MS) {
    clearToken();
    return null;
  }

  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(SESSION_START_KEY, String(Date.now()));
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(SESSION_START_KEY);
}

export function getSessionTimeRemainingMs(): number {
  if (typeof window === "undefined") return 0;
  const sessionStart = localStorage.getItem(SESSION_START_KEY);
  if (!sessionStart) return 0;
  const elapsed = Date.now() - Number(sessionStart);
  return Math.max(0, SESSION_DURATION_MS - elapsed);
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  if (options.body) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(`${API_URL}${path}`, { credentials: "include", ...options, headers });
  const data = res.headers.get("content-type")?.includes("application/json")
    ? await res.json().catch(() => null)
    : null;

  if (!res.ok) {
    if (res.status === 401) {
      clearToken();
    }
    throw new ApiError(
      (data?.error as string) ?? "Terjadi kesalahan pada server",
      res.status,
      data?.details
    );
  }
  return data as T;
}


function qs(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "" && value !== null) {
      search.set(key, String(value));
    }
  }
  const str = search.toString();
  return str ? `?${str}` : "";
}

export const api = {
  auth: {
    async login(usernameOrEmail: string, password: string) {
      const data = await request<{ token: string; user: PublicUser }>(
        "/auth/login",
        { method: "POST", body: JSON.stringify({ usernameOrEmail, password }) }
      );
      setToken(data.token);
      return data;
    },
    async googleToken() {
      // Exchange the better-auth session cookie for a Tahfidz JWT token.
      // This is called after Google OAuth callback completes.
      const data = await request<{ token: string; user: PublicUser }>(
        "/auth/google-token",
        { method: "POST" }
      );
      setToken(data.token);
      return data;
    },
    me() {
      return request<{ user: PublicUser; serverTime: string }>("/auth/me");
    },
    async refresh() {
      const data = await request<{ token: string; user: PublicUser }>(
        "/auth/refresh",
        { method: "POST" }
      );
      setToken(data.token);
      return data;
    },
    updatePassword(password: string) {
      return request<{ ok: boolean }>("/auth/password", {
        method: "PUT",
        body: JSON.stringify({ password }),
      });
    },
  },

  users: {
    list(query: { role?: string; halqah?: string; status?: string; q?: string } = {}) {
      return request<{ total: number; data: PublicUser[] }>(
        `/users${qs(query)}`
      );
    },
    create(body: {
      username: string;
      password: string;
      nama: string;
      role: Role;
      halqah?: string | null;
      email?: string | null;
      lembaga?: string | null;
    }) {
      return request<{ user: PublicUser }>("/users", {
        method: "POST",
        body: JSON.stringify(body),
      });
    },
    update(
      id: number,
      body: {
        username?: string;
        nama?: string;
        role?: Role;
        halqah?: string | null;
        email?: string | null;
        lembaga?: string | null;
        password?: string;
      }
    ) {
      return request<{ user: PublicUser }>(`/users/${id}`, {
        method: "PUT",
        body: JSON.stringify(body),
      });
    },
    setStatus(id: number, status: "Aktif" | "Nonaktif") {
      return request<{ user: PublicUser }>(`/users/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
    },
    remove(id: number) {
      return request<{ ok: boolean }>(`/users/${id}`, { method: "DELETE" });
    },
  },

  santri: {
    list(
      query: {
        halqah?: string;
        tingkatan?: number;
        status?: "Aktif" | "Tidak Aktif";
        q?: string;
      } = {}
    ) {
      return request<{ total: number; data: Santri[] }>(`/santri${qs(query)}`);
    },
    create(body: {
      nis: string;
      nama: string;
      halqah: string;
      tingkatan: number;
      jalur?: string;
      jenisKelamin?: string;
    }) {
      return request<{ santri: Santri }>("/santri", {
        method: "POST",
        body: JSON.stringify(body),
      });
    },
    update(
      id: string,
      body: Partial<{
        nama: string;
        halqah: string;
        tingkatan: number;
        jalur: string;
        jenisKelamin: string;
        statusAktif: boolean;
      }>
    ) {
      return request<{ santri: Santri }>(`/santri/${id}`, {
        method: "PUT",
        body: JSON.stringify(body),
      });
    },
    mutasi(id: string, body: { halqah: string; tingkatan?: number }) {
      return request<{ santri: Santri }>(`/santri/${id}/mutasi`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
    },
    remove(id: string) {
      return request<{ ok: boolean }>(`/santri/${id}`, { method: "DELETE" });
    },
  },

  evaluasi: {
    status() {
      return request<EvaluasiStatus>("/evaluasi/status");
    },
    list(
      query: {
        tanggal?: string;
        halqah?: string;
        status?: string;
        q?: string;
        limit?: number;
      } = {}
    ) {
      return request<{ total: number; data: Evaluasi[] }>(
        `/evaluasi${qs(query)}`
      );
    },
    create(body: {
      santriId: string;
      sesi: Sesi;
      tanggal?: string;
      statusCapaian: CapaianStatus;
      penyebab?: string | null;
      catatan?: string | null;
    }) {
      return request<{ evaluasi: Evaluasi }>("/evaluasi", {
        method: "POST",
        body: JSON.stringify(body),
      });
    },
    remove(id: string) {
      return request<{ ok: boolean }>(`/evaluasi/${id}`, { method: "DELETE" });
    },
    target(tingkatan: number) {
      return request<{ tingkatan: number; targetJuz: string; keterangan: string }>(
        `/evaluasi/target?tingkatan=${tingkatan}`
      );
    },
  },

  absensi: {
    status() {
      return request<AbsensiStatus>("/absensi/status");
    },
    list(query: AttendanceFilters & { limit?: number; page?: number } = {}) {
      return request<{ total: number; data: Absensi[]; page: number; pages: number; halqahOptions: string[] }>(
        `/absensi${qs(query)}`
      );
    },
    export(query: AttendanceFilters = {}) {
      return request<{ total: number; data: AttendanceExportRow[] }>(`/absensi/export${qs(query)}`);
    },
    presensi(latitude: number, longitude: number, keterangan?: string, accuracy?: number | null) {
      return request<{ absensi: Absensi; pesan: string }>("/absensi/presensi", {
        method: "POST",
        body: JSON.stringify({ latitude, longitude, keterangan, accuracy }),
      });
    },
    izin(status: "Izin" | "Sakit", keterangan: string) {
      return request<{ absensi: Absensi }>("/absensi/izin", {
        method: "POST",
        body: JSON.stringify({ status, keterangan }),
      });
    },
    override(body: {
      username: string;
      sesi: Sesi;
      status: PresensiStatus;
      keterangan?: string;
    }) {
      return request<{ absensi: Absensi }>("/absensi/override", {
        method: "POST",
        body: JSON.stringify(body),
      });
    },
  },

  tasmi: {
    status() {
      return request<{
        isFriday: boolean;
        periodicUnlocked: boolean;
        pekanan: { open: boolean; reason: string | null };
        per3Bulan: { open: boolean; reason: string | null };
        per6Bulan: { open: boolean; reason: string | null };
      }>("/tasmi/status");
    },
    list(
      query: {
        halqah?: string;
        jenis?: string;
        kelulusan?: string;
        q?: string;
        limit?: number;
      } = {}
    ) {
      return request<{
        total: number;
        lulus: number;
        persenLulus: number;
        rataRata: number;
        data: Tasmi[];
      }>(`/tasmi${qs(query)}`);
    },
    create(body: {
      santriId: string;
      jenisTasmi: string;
      nilai: number;
      tanggal?: string;
      catatan?: string | null;
      penguji?: string | null;
    }) {
      return request<{ tasmi: Tasmi }>("/tasmi", {
        method: "POST",
        body: JSON.stringify(body),
      });
    },
    remove(id: string) {
      return request<{ ok: boolean }>(`/tasmi/${id}`, { method: "DELETE" });
    },
  },

  settings: {
    get() {
      return request<{ settings: Record<string, string>; keys: string[] }>(
        "/settings"
      );
    },
    update(values: Record<string, string>) {
      return request<{
        settings: Record<string, string>;
        changed: string[];
      }>("/settings", {
        method: "PUT",
        body: JSON.stringify({ values }),
      });
    },
  },

    dashboard(query ?: DashboardFilterQuery) {
      return request<DashboardData>(`/dashboard${qs(query || {})}`);
    },

    backup: {
      logs() {
        return request<{
          total: number;
          data: Array<{
            id: number;
            username: string;
            action: string;
            detail: string | null;
            createdAt: string;
          }>;
        }>("/backup/logs");
      },
      reset(konfirmasi: string) {
        return request<{ ok: boolean; dihapus: Record<string, number> }>(
          "/backup/reset",
          { method: "POST", body: JSON.stringify({ konfirmasi }) }
        );
      },
      downloadJson() {
        return fetch(`${API_URL}/backup/backup`, {
          headers: { Authorization: `Bearer ${getToken()}` },
        }).then(async (res) => {
          if (!res.ok) throw new ApiError("Backup gagal", res.status);
          return res.blob();
        });
      },
    },
  };

  export function errorMessage(err: unknown): string {
    if (err instanceof ApiError) return err.message;

if (err instanceof TypeError && err.message === "Failed to fetch") {
  return "Gagal terhubung ke server. Pastikan Backend API sedang berjalan.";
}

if (err instanceof Error) {
  if (err.message.includes("fetch")) {
    return "Gagal terhubung ke server. Pastikan Backend API sedang berjalan.";
  }
  return err.message || "Terjadi kesalahan yang tidak diketahui";
}
return "Terjadi kesalahan yang tidak diketahui";
}
