// @ts-nocheck
import { buildDashboardTrend, dashboardTrendCutoff } from "../lib/dashboard-trend";
import { Router } from "express";
import { and, asc, desc, eq, gte, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db";
import {
  absensiUstadz,
  dataSantri,
  dataTasmi,
  masterSantri,
  users,
} from "../db/schema";
import {
  compareDateThenCreatedDesc,
  computeTargetJuz,
  isSantriAktif,
  matchesHalqah,
  normalizeHalqahKey,
  normalizeTingkatan,
  parseEvaluasiNotes,
  resolveSantriHalqah,
} from "../lib/santri-utils";
import { requireAuth } from "../middleware/auth";
import { validateQuery } from "../middleware/validate";
import { getSettings, presensiDisplay } from "../lib/settings";
import { hasHalqah } from "../lib/presensi-pilot";
import { wibParts } from "../lib/wib";

export const dashboardRouter = Router();

  function isCalendarDay(date: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const value = new Date(date + "T00:00:00Z");
    return Number.isFinite(value.getTime()) && value.toISOString().slice(0, 10) === date;
  }

  function mondayWeek(date: string) {
    const monday = new Date(date + "T00:00:00Z");
    monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
    const toDate = (n: number) => new Date(monday.getTime() + n * 86_400_000).toISOString().slice(0, 10);
    return { start: toDate(0), last: toDate(6), end: toDate(7) };
  }

  const statusKey = (value: unknown) => String(value ?? "").trim().toLowerCase().replace(/\s+/g, " ");

  function evaluationStatus(value: unknown) {
    const key = statusKey(value);
    if (key === "tuntas" || key === "tuntas target") return "Tuntas";
    if (key === "sedang" || key === "sedang proses" || key === "sedang process") return "Sedang";
    if (key === "recovery") return "Recovery";
    return "Perlu Verifikasi";
  }

  function tasmiPredicate(value: unknown) {
    const key = statusKey(value);
    if (key === "mumtaz") return "Mumtaz";
    if (key === "jayyid jiddan") return "Jayyid Jiddan";
    if (key === "jayyid") return "Jayyid";
    if (key === "rasib") return "Rasib";
    return "Predikat belum valid";
  }

  function tasmiResult(value: unknown) {
    const key = statusKey(value);
    if (["true", "1", "lulus"].includes(key)) return "Lulus";
    if (["false", "0", "tidak lulus"].includes(key)) return "Tidak Lulus";
    return "Perlu Verifikasi";
  }

  const dashboardQuerySchema = z.object({
    mode: z.enum(["all", "today", "date", "week", "month", "year"]).optional(),
    tanggal: z.string().refine(isCalendarDay, "Tanggal kalender tidak valid").optional(),
    bulan: z.coerce.number().int().min(1).max(12).optional(),
    tahun: z.coerce.number().int().min(2020).max(2040).optional(),
    halqah: z.string().optional(),
    evaluasiPage: z.coerce.number().int().min(1).max(100_000).optional(),
    tasmiPage: z.coerce.number().int().min(1).max(100_000).optional(),
    presensiPage: z.coerce.number().int().min(1).max(100_000).optional(),
    perhatianPage: z.coerce.number().int().min(1).max(100_000).optional(),
    belumEvaluasiPage: z.coerce.number().int().min(1).max(100_000).optional(),
  });

  const NAMA_BULAN = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
  ];

  function formatTanggalIndo(dateStr: string): string {
    try {
      const [y, m, d] = dateStr.split("-").map(Number);
      const date = new Date(Date.UTC(y, m - 1, d));
      return new Intl.DateTimeFormat("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(date);
    } catch {
      return dateStr;
    }
  }

  function toLookupKey(val: unknown): string {
    return String(val ?? "").trim().toLowerCase();
  }

  function paginate<T>(rows: T[], requested = 1, pageSize = 20) {
    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(totalPages, requested);
    return { data: rows.slice((page - 1) * pageSize, page * pageSize), page, totalPages, total };
  }

  dashboardRouter.get("/", requireAuth, validateQuery(dashboardQuerySchema), (req, res) => {
    const query = (res.locals.query || req.query) as z.infer<typeof dashboardQuerySchema>;
    // Bind dashboard access to the current account, not a stale role or halqah in a session.
    const user = db.select({
      id: users.id, username: users.username, nama: users.nama, role: users.role,
      halqah: users.halqah, status: users.status,
    }).from(users).where(eq(users.id, req.user!.id)).get();
    if (!user || user.status !== "Aktif") {
      return res.status(403).json({ error: "Akun tidak aktif atau tidak ditemukan." });
    }
    const isSupervisor = user.role === "Admin" || user.role === "Kepsek";
    if (!isSupervisor && (!["Ustadz", "Ustadzah"].includes(user.role) || !hasHalqah(user.halqah))) {
      return res.status(403).json({ error: "Halqah akun belum diatur. Hubungi Admin untuk membuka Dashboard Overview." });
    }
    const requestedHalqah = query.halqah && query.halqah !== "Semua Halqah" ? query.halqah : null;
    const scopedHalqah = isSupervisor ? requestedHalqah : user.halqah;
    res.set("Cache-Control", "no-store");

    const settings = getSettings();
    const now = wibParts();
    const today = now.date;
    const [currentYearStr, currentMonthStr] = today.split("-");
    const currentYearNum = Number(currentYearStr);
    const currentMonthNum = Number(currentMonthStr);

    // Determine effective filter mode
    let mode: "all" | "today" | "date" | "week" | "month" | "year" = query.mode ?? "all";
    if (!query.mode) {
      if (query.tanggal) mode = "date";
      else if (query.bulan && query.tahun) mode = "month";
      else if (query.tahun) mode = "year";
    }

    let filterLabel = "Semua Waktu (Akumulasi Seluruh Data)";
    let targetDate: string | null = null;
    let targetMonth: number | null = null;
    let targetYear: number | null = null;
    let week: ReturnType<typeof mondayWeek> | null = null;
    let monthPrefix: string | null = null;
    let yearPrefix: string | null = null;

    if (mode === "today") {
      targetDate = today;
      filterLabel = `Hari Ini (${formatTanggalIndo(today)})`;
    } else if (mode === "date") {
      targetDate = query.tanggal ?? today;
      filterLabel = formatTanggalIndo(targetDate);
    } else if (mode === "week") {
      week = mondayWeek(query.tanggal ?? today);
      filterLabel = `Pekan ${week.start} s.d. ${week.last} (WIB)`;
    } else if (mode === "month") {
      targetMonth = query.bulan ? Number(query.bulan) : currentMonthNum;
      targetYear = query.tahun ? Number(query.tahun) : currentYearNum;
      monthPrefix = `${targetYear}-${String(targetMonth).padStart(2, "0")}`;
      filterLabel = `${NAMA_BULAN[targetMonth - 1]} ${targetYear}`;
    } else if (mode === "year") {
      targetYear = query.tahun ? Number(query.tahun) : currentYearNum;
      yearPrefix = `${targetYear}-`;
      filterLabel = `Tahun ${targetYear}`;
    }

    const allMasterSantri = db
      .select()
      .from(masterSantri)
      .orderBy(asc(masterSantri.nama))
      .all()
      .map((s) => ({
        ...s,
        resolvedHalqah: resolveSantriHalqah(s),
        resolvedTingkatan: normalizeTingkatan(s.tingkatan),
        aktif: isSantriAktif(s.statusAktif),
      }));

    // Prefer the actual foreign key, then a unique legacy NIS. Keep both
    // namespaces separate so one student's NIS cannot replace another's ID.
    const byId = new Map(allMasterSantri.map(student => [student.id, student]));
    const byNis = new Map<string, (typeof allMasterSantri)[number] | null>();
    for (const student of allMasterSantri) {
      const key = toLookupKey(student.nis);
      if (key) byNis.set(key, byNis.has(key) ? null : student);
    }
    const resolveStudent = (value: unknown) => byId.get(String(value ?? "").trim()) ?? byNis.get(toLookupKey(value)) ?? null;

    const santriRows = allMasterSantri
      .filter((s) => {
        if (!s.aktif) return false;
        if (scopedHalqah && !matchesHalqah(s.resolvedHalqah, scopedHalqah)) return false;
        return true;
      })
      .sort((a, b) => a.resolvedHalqah.localeCompare(b.resolvedHalqah) || a.nama.localeCompare(b.nama));

    const inPeriod = (tanggal: string) => {
      if (!isCalendarDay(tanggal)) return false;
      if (targetDate) return tanggal === targetDate;
      if (week) return tanggal >= week.start && tanggal < week.end;
      if (monthPrefix) return tanggal.startsWith(monthPrefix + "-");
      if (yearPrefix) return tanggal.startsWith(yearPrefix);
      return true;
    };
    const inHalqah = (row: { santriId: string }) => {
      if (!scopedHalqah) return true;
      const student = resolveStudent(row.santriId);
      return student != null && matchesHalqah(student.resolvedHalqah, scopedHalqah);
    };
    const evaluationRows = db.select().from(dataSantri).all();
    const scopedEvaluasiRows = evaluationRows.filter(row => inPeriod(row.tanggal) && inHalqah(row)).sort(compareDateThenCreatedDesc);
    function latestForStudent<T extends { santriId: string }>(rows: T[]) {
      const newest = new Map<string, T>();
      for (const row of rows) {
        const student = resolveStudent(row.santriId);
        if (student && !newest.has(student.id)) newest.set(student.id, row);
      }
      return newest;
    }
    const latestBySantri = latestForStudent(scopedEvaluasiRows);

    let tuntas = 0;
    let sedang = 0;
    let recovery = 0;
    let evaluasiPerluVerifikasi = 0;
    const belumEvaluasi: Array<{ nis: string; nama: string; halqah: string; tingkat: number }> = [];
    const perluPerhatian: Array<{
      nis: string;
      nama: string;
      halqah: string;
      tingkat: number;
      status: string;
      kendala: string;
      target: string;
      catatan: string;
    }> = [];

    for (const santri of santriRows) {
      const latest = latestBySantri.get(santri.id);
      if (!latest) {
        belumEvaluasi.push({ nis: santri.nis, nama: santri.nama, halqah: santri.resolvedHalqah, tingkat: santri.resolvedTingkatan });
        continue;
      }
      const status = evaluationStatus(latest.statusCapaian);
      if (status === "Tuntas") tuntas += 1;
      else if (status === "Sedang") sedang += 1;
      else if (status === "Recovery") recovery += 1;
      else evaluasiPerluVerifikasi += 1;

      if (status !== "Tuntas") {
        const parsed = parseEvaluasiNotes(latest.penyebab, status);
        perluPerhatian.push({
          nis: santri.nis,
          nama: santri.nama,
          halqah: santri.resolvedHalqah || "-",
          tingkat: santri.resolvedTingkatan,
          status,
          kendala: parsed.penyebab ?? "-",
          target: computeTargetJuz(santri.resolvedTingkatan),
          catatan: parsed.catatan ?? "-",
        });
      }
    }

    // Read the saved SQLite value without Drizzle's boolean coercion:
    // invalid legacy values must not silently become "Tidak Lulus".
    const tasmiRows = db.select({
      id: dataTasmi.id, tanggal: dataTasmi.tanggal, santriId: dataTasmi.santriId,
      jenisTasmi: dataTasmi.jenisTasmi, nilai: dataTasmi.nilai, predikat: dataTasmi.predikat,
      statusKelulusan: sql<unknown>`${dataTasmi.statusKelulusan}`,
      penguji: dataTasmi.penguji, createdAt: dataTasmi.createdAt,
    }).from(dataTasmi).all();
    const filteredTasmi = tasmiRows.filter(row => inPeriod(row.tanggal) && inHalqah(row)).sort(compareDateThenCreatedDesc);
    const latestTasmiBySantri = latestForStudent(filteredTasmi);
    const predikatCounts = new Map(["Mumtaz", "Jayyid Jiddan", "Jayyid", "Rasib", "Predikat belum valid"].map(name => [name, 0]));
    let tasmiLulus = 0;
    let tasmiTidakLulus = 0;
    let tasmiPerluVerifikasi = 0;
    let testedCount = 0;
    for (const santri of santriRows) {
      const latest = latestTasmiBySantri.get(santri.id);
      if (!latest) continue;
      testedCount += 1;
      const result = tasmiResult(latest.statusKelulusan);
      if (result === "Lulus") tasmiLulus += 1;
      else if (result === "Tidak Lulus") tasmiTidakLulus += 1;
      else tasmiPerluVerifikasi += 1;
      const predicate = tasmiPredicate(latest.predikat);
      predikatCounts.set(predicate, (predikatCounts.get(predicate) ?? 0) + 1);
    }
    const tasmiWithValidResult = tasmiLulus + tasmiTidakLulus;
    const persenLulusTasmi = tasmiWithValidResult ? Math.round((tasmiLulus / tasmiWithValidResult) * 100) : null;
    const rekapPredikat = [...predikatCounts].filter(([name, count]) => name !== "Predikat belum valid" || count > 0)
      .map(([name, count]) => ({ name, count }));

    const totalSantriCount = santriRows.length;
    const persentaseCapaian = [
      { name: "Tuntas target", count: tuntas, color: "#0f766e" },
      { name: "Sedang proses", count: sedang, color: "#64748b" },
      { name: "Recovery", count: recovery, color: "#b45309" },
      { name: "Belum dievaluasi", count: belumEvaluasi.length, color: "#cbd5e1" },
      ...(evaluasiPerluVerifikasi ? [{ name: "Status perlu verifikasi", count: evaluasiPerluVerifikasi, color: "#be123c" }] : []),
    ].map(item => ({ ...item, percent: totalSantriCount ? Math.round(item.count / totalSantriCount * 100) : null }));

      const { current: presensiSession, message: bannerMessage } = presensiDisplay(now, settings);

      const allAccounts = db
        .select({ id: users.id, username: users.username, nama: users.nama, halqah: users.halqah, status: users.status, role: users.role })
        .from(users)
        .orderBy(asc(users.halqah), asc(users.nama))
        .all();
      const userRoster = allAccounts.filter(({ role }) => role === "Ustadz" || role === "Ustadzah");
      const ustadzAktif = userRoster.filter((u) => u.status === "Aktif" && hasHalqah(u.halqah));
      const rosterByUsername = new Map(userRoster.map((u) => [u.username, u]));
      const inAttendanceScope = (row: typeof absensiUstadz.$inferSelect) => isSupervisor
        ? !scopedHalqah || matchesHalqah(row.halqah || rosterByUsername.get(row.username)?.halqah || "", scopedHalqah)
        : row.username === user.username;
      const attendanceIdentity = isSupervisor ? undefined : eq(absensiUstadz.username, user.username);
      const dateClause = (date: string) => and(attendanceIdentity, eq(absensiUstadz.tanggal, date));
      const loadAttendance = (clause: ReturnType<typeof and>) => db.select().from(absensiUstadz)
        .where(clause)
        .orderBy(desc(absensiUstadz.tanggal), desc(absensiUstadz.jam), desc(absensiUstadz.createdAt), desc(absensiUstadz.id))
        .all().filter(inAttendanceScope);
      const rangeStart = week?.start ?? (monthPrefix ? `${monthPrefix}-01` : yearPrefix ? `${yearPrefix}01-01` : null);
      const rangeEnd = week?.end ?? (monthPrefix
        ? targetMonth === 12 ? `${targetYear + 1}-01-01` : `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}-01`
        : yearPrefix ? `${targetYear + 1}-01-01` : null);
      const rekapRows = loadAttendance(targetDate ? dateClause(targetDate)
        : rangeStart && rangeEnd
          ? and(attendanceIdentity, gte(absensiUstadz.tanggal, rangeStart), lt(absensiUstadz.tanggal, rangeEnd))
          : attendanceIdentity);
      const attendanceDate = targetDate ?? today;
      const absensiToday = targetDate === attendanceDate ? rekapRows : loadAttendance(dateClause(attendanceDate));
      // The session cards are today's live schedule, independent of the historical period selector.
      const liveAttendance = attendanceDate === today ? absensiToday : loadAttendance(dateClause(today));
      const hadirUsernames = new Set(rekapRows.filter((row) => row.status === "Hadir").map((row) => row.username));
      const totalHadirSlot = (rows: typeof rekapRows, sesi: string) => rows.filter((row) => row.sesi === sesi && row.status === "Hadir").length;
      const subuhHadir = totalHadirSlot(rekapRows, "Subuh");
      const maghribHadir = totalHadirSlot(rekapRows, "Maghrib");
      const bulanIniLabel = mode === "all" ? "Semua Waktu" : filterLabel;
      const attendancePage = paginate(rekapRows, query.presensiPage, 30);

      const rekapMap = new Map<
        string,
        {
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
          terakhirSesi: string | null;
          terakhirStatus: string | null;
        }
      >();

      const seedRekapUsers = isSupervisor
        ? ustadzAktif.filter((u) => !scopedHalqah || matchesHalqah(u.halqah || "", scopedHalqah))
        : [
          {
            id: user.id,
            username: user.username,
            nama: user.nama,
            halqah: user.halqah ?? null,
          },
        ];

      for (const u of seedRekapUsers) {
        rekapMap.set(u.username, {
          username: u.username,
          nama: u.nama,
          halqah: u.halqah ?? "-",
          subuhHadir: 0,
          maghribHadir: 0,
          izin: 0,
          sakit: 0,
          totalHadir: 0,
          terakhirAbsen: null,
          terakhirJam: null,
          terakhirSesi: null,
          terakhirStatus: null,
        });
      }

      for (const row of rekapRows) {
        let entry = rekapMap.get(row.username);
        if (!entry) {
          entry = {
            username: row.username,
            nama: row.nama,
            halqah: row.halqah ?? "-",
            subuhHadir: 0,
            maghribHadir: 0,
            izin: 0,
            sakit: 0,
            totalHadir: 0,
            terakhirAbsen: null,
            terakhirJam: null,
            terakhirSesi: null,
            terakhirStatus: null,
          };
          rekapMap.set(row.username, entry);
        }

        if (row.status === "Hadir") {
          entry.totalHadir += 1;
          if (row.sesi === "Subuh") entry.subuhHadir += 1;
          else if (row.sesi === "Maghrib") entry.maghribHadir += 1;
        } else if (row.status === "Izin") {
          entry.izin += 1;
        } else if (row.status === "Sakit") {
          entry.sakit += 1;
        }

        if (!entry.terakhirAbsen) {
          entry.terakhirAbsen = row.tanggal;
          entry.terakhirJam = row.jam;
          entry.terakhirSesi = row.sesi;
          entry.terakhirStatus = row.status;
        }
      }

      const rekapPresensiBulanIni = [...rekapMap.values()].sort(
        (a, b) =>
          b.totalHadir - a.totalHadir ||
          b.izin + b.sakit - (a.izin + a.sakit) ||
          a.halqah.localeCompare(b.halqah) ||
          a.nama.localeCompare(b.nama)
      );

      const mapPresensiItem = (row: typeof absensiUstadz.$inferSelect) => ({
        id: row.id,
        tanggal: row.tanggal,
        jam: row.jam,
        username: row.username,
        nama: row.nama,
        halqah: row.halqah ?? "-",
        sesi: row.sesi,
        status: row.status,
        jarak: row.jarakMeter != null ? `${row.jarakMeter} m` : "—",
        lokasiValidasi: row.lokasiValidasi != null ? Boolean(row.lokasiValidasi) : null,
        isAdminOverride: Boolean(row.isAdminOverride),
        keterangan: row.keterangan ?? null,
      });

      const halqahBuckets = new Map<
        string,
        {
          name: string;
          totalSantri: number;
          tuntas: number;
          sedang: number;
          recovery: number;
          perluVerifikasi: number;
        }
      >();

      const ensureBucket = (rawHalqah: string) => {
        const cleanName = rawHalqah.trim();
        if (!cleanName || cleanName === "-") return null;
        const key = normalizeHalqahKey(cleanName);
        let bucket = halqahBuckets.get(key);
        if (!bucket) {
          bucket = {
            name: cleanName,
            totalSantri: 0,
            tuntas: 0,
            sedang: 0,
            recovery: 0,
            perluVerifikasi: 0,
          };
          halqahBuckets.set(key, bucket);
        }
        return bucket;
      };

      for (const santri of santriRows) {
        const bucket = ensureBucket(santri.resolvedHalqah);
        if (!bucket) continue;
        bucket.totalSantri += 1;

        const latest = latestBySantri.get(santri.id);
        if (!latest) continue;
        const status = evaluationStatus(latest.statusCapaian);
        if (status === "Tuntas") bucket.tuntas += 1;
        else if (status === "Sedang") bucket.sedang += 1;
        else if (status === "Recovery") bucket.recovery += 1;
        else bucket.perluVerifikasi += 1;
      }

      const capaianHalqah = [...halqahBuckets.values()]
        .map((b) => {
          const totalEvaluasi = b.tuntas + b.sedang + b.recovery + b.perluVerifikasi;
          return {
            name: b.name,
            value: totalEvaluasi > 0 ? Math.round((b.tuntas / b.totalSantri) * 100) : null,
            tuntas: b.tuntas,
            sedang: b.sedang,
            recovery: b.recovery,
            perluVerifikasi: b.perluVerifikasi,
            totalEvaluasi,
            totalSantri: b.totalSantri,
          };
        })
        .sort((a, b) => b.totalEvaluasi - a.totalEvaluasi || b.value - a.value || a.name.localeCompare(b.name));

      const totalSantriForDist = santriRows.length || 1;
      const distribusiHalqah = [...halqahBuckets.values()]
        .map((b) => ({
          name: b.name,
          total: b.totalSantri,
          percent: Math.round((b.totalSantri / totalSantriForDist) * 100),
        }))
        .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));

      const evalPage = paginate(scopedEvaluasiRows, query.evaluasiPage);
      const examPage = paginate(filteredTasmi, query.tasmiPage);
      const attentionPage = paginate(perluPerhatian, query.perhatianPage);
      const unevaluatedPage = paginate(belumEvaluasi, query.belumEvaluasiPage);
      const evaluasiTerbaru = evalPage.data.map((row) => {
        const santri = resolveStudent(row.santriId);
        const statusCapaian = evaluationStatus(row.statusCapaian);
        const parsed = parseEvaluasiNotes(row.penyebab, statusCapaian);
        return {
          id: row.id,
          tanggal: row.tanggal,
          sesi: row.sesi,
          santriId: row.santriId,
          namaSantri: santri?.nama ?? "-",
          halqah: (santri?.resolvedHalqah || "").trim() || "-",
          tingkatan: santri?.resolvedTingkatan ?? 1,
          statusCapaian,
          penyebab: parsed.penyebab,
          catatan: parsed.catatan,
          createdBy: row.createdBy,
        };
      });

      const tasmiTerbaru = examPage.data.map((row) => {
        const santri = resolveStudent(row.santriId);
        return {
          id: row.id,
          tanggal: row.tanggal,
          santriId: row.santriId,
          namaSantri: santri?.nama ?? "-",
          halqah: (santri?.resolvedHalqah || "").trim() || "-",
          tingkatan: santri?.resolvedTingkatan ?? 1,
          jenisTasmi: row.jenisTasmi,
          nilai: row.nilai,
          predikat: tasmiPredicate(row.predikat),
          statusKelulusan: tasmiResult(row.statusKelulusan),
          penguji: row.penguji,
        };
      });

      const ustadzForSummary = isSupervisor
        ? ustadzAktif.filter((u) => !scopedHalqah || matchesHalqah(u.halqah || "", scopedHalqah))
        : ustadzAktif.filter((u) => u.username === user.username);

      // Historical records store display names, not immutable IDs.
      // Count only exact, unique matches; never assign ambiguous records to both people.
      const authorKey = (name: string | null | undefined) => name?.trim().toLowerCase().replace(/\s+/g, " ") ?? "";
      const frequency = new Map<string, number>();
      for (const candidate of allAccounts) {
        const key = authorKey(candidate.nama);
        if (key) frequency.set(key, (frequency.get(key) ?? 0) + 1);
      }

      const rekapUstadz = ustadzForSummary.map((u) => {
        const uHalqah = resolveSantriHalqah({ halqah: u.halqah }) || "-";
        const uNameLower = authorKey(u.nama);
        const mySantri = santriRows.filter((s) => matchesHalqah(s.resolvedHalqah, uHalqah));

        let uTuntas = 0;
        let uPerhatian = 0;
        for (const s of mySantri) {
          const latest = latestBySantri.get(s.id);
          if (!latest) continue;
          const st = evaluationStatus(latest.statusCapaian);
          if (st === "Tuntas") uTuntas += 1;
          else uPerhatian += 1;
        }

        const matchGroup = (row: { santriId: string }) => {
          const student = resolveStudent(row.santriId);
          return !!student && !!u.halqah && matchesHalqah(student.resolvedHalqah, u.halqah);
        };
        const uniqueName = !!uNameLower && frequency.get(uNameLower) === 1;
        const myEval = uniqueName ? scopedEvaluasiRows.filter((row) => authorKey(row.createdBy) === uNameLower) : [];
        const myTasmi = uniqueName ? filteredTasmi.filter((row) => authorKey(row.penguji) === uNameLower) : [];

        let terakhirInput: string | null = null;
        for (const r of myEval) {
          if (!terakhirInput || r.tanggal > terakhirInput) terakhirInput = r.tanggal;
        }
        for (const r of myTasmi) {
          if (!terakhirInput || r.tanggal > terakhirInput) terakhirInput = r.tanggal;
        }

        return {
          username: u.username,
          nama: u.nama,
          halqah: uHalqah,
          totalSantri: mySantri.length,
          evaluasiCount: myEval.length,
          halqahEvaluasiCount: scopedEvaluasiRows.filter(matchGroup).length,
          halqahTasmiCount: filteredTasmi.filter(matchGroup).length,
          personalAttributionAvailable: uniqueName,
          tuntasCount: uTuntas,
          perluPerhatianCount: uPerhatian,
          tasmiCount: myTasmi.length,
          presensiBulanIni: rekapMap.get(u.username)?.totalHadir ?? 0,
          terakhirInput,
        };
      });

      const trendCutoff = dashboardTrendCutoff(today, { targetDate, weekEnd: week?.last, month: monthPrefix, year: targetYear });
      const activeScope = new Set(santriRows.map(student => student.id));
      const weeklyTrend = buildDashboardTrend(trendCutoff, evaluationRows, tasmiRows, (identifier) => {
        const student = resolveStudent(identifier);
        return student && activeScope.has(student.id) ? student.id : null;
      });
      res.json({
        weeklyTrend,
        filterInfo: {
          mode,
          tanggal: targetDate ?? (mode === "week" ? query.tanggal ?? today : null),
          ...(isSupervisor ? {
            evaluasiTanpaSantri: scopedEvaluasiRows.filter(row => !resolveStudent(row.santriId)).length,
            tasmiTanpaSantri: filteredTasmi.filter(row => !resolveStudent(row.santriId)).length,
          } : {}),
          bulan: targetMonth,
          tahun: targetYear,
          halqah: scopedHalqah ?? null,
          label: filterLabel,
          totalEvaluasiPeriode: scopedEvaluasiRows.length,
          totalTasmiPeriode: filteredTasmi.length,
          attendanceDate,
          today,
          presensiLabel: bulanIniLabel,
        },
        halqahOptions: isSupervisor ? [...new Map(
          [...allMasterSantri.map((student) => student.resolvedHalqah), ...userRoster.map((account) => account.halqah)]
            .filter((label) => hasHalqah(label))
            .map((label) => [normalizeHalqahKey(label), label.trim()])
        ).values()].sort((a, b) => a.localeCompare(b, "id-ID", { numeric: true })) : undefined,
        stats: {
          totalSantri: santriRows.length,
          belumEvaluasi: belumEvaluasi.length,
          evaluatedCount: totalSantriCount - belumEvaluasi.length,
          evaluasiPerluVerifikasi,
          tasmiPerluVerifikasi,
          tasmiWithValidResult,
          tuntas,
          sedang,
          recovery,
          lulusTasmiPercent: persenLulusTasmi,
          tasmiLulus,
          testedTasmiCount: testedCount,
          presensiHadir: hadirUsernames.size,
          presensiTotal: rekapMap.size,
          presensiSubuh: subuhHadir,
          presensiMaghrib: maghribHadir,
        },
        persentaseCapaian,
        rekapPredikat,
        presensiBanner: {
          open: presensiSession.open,
          message: bannerMessage,
          sesi: presensiSession.sesi,
        },
        capaianHalqah,
        distribusiHalqah,
        santriPerluPerhatian: attentionPage.data,
        santriBelumEvaluasi: unevaluatedPage.data,
        pagination: {
          evaluasi: { page: evalPage.page, totalPages: evalPage.totalPages, total: evalPage.total },
          tasmi: { page: examPage.page, totalPages: examPage.totalPages, total: examPage.total },
          presensi: { page: attendancePage.page, totalPages: attendancePage.totalPages, total: attendancePage.total },
          perhatian: { page: attentionPage.page, totalPages: attentionPage.totalPages, total: attentionPage.total },
          belumEvaluasi: { page: unevaluatedPage.page, totalPages: unevaluatedPage.totalPages, total: unevaluatedPage.total },
        },
        evaluasiTerbaru,
        tasmiTerbaru,
        rekapUstadz,
        presensiHariIni: absensiToday.map(mapPresensiItem),
        presensiTerbaru: attendancePage.data.map(mapPresensiItem),
        rekapPresensiBulanIni,
        bulanIniLabel,
        sesi: {
          subuh: {
            mulai: settings.presensi_subuh_mulai,
            selesai: settings.presensi_subuh_selesai,
            hadir: totalHadirSlot(liveAttendance, "Subuh"),
          },
          maghrib: {
            mulai: settings.presensi_maghrib_mulai,
            selesai: settings.presensi_maghrib_selesai,
            hadir: totalHadirSlot(liveAttendance, "Maghrib"),
          },
        },
      });
    });
