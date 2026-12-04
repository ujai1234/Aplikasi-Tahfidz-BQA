// @ts-nocheck
import { Router } from "express";
import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "../env";
import { honorForRow } from "../lib/attendance-policy";
import { db } from "../db";
import { absensiUstadz, users } from "../db/schema";
import { and, gte, lt } from "drizzle-orm";

export const payrollRouter = Router();

// This integration contains personnel and payroll data. Missing key fails closed.
const digest = (value: string) => createHash("sha256").update(value).digest();
payrollRouter.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  const key = env.HRIS_API_KEY;
  if (!key || key.length < 32) {
    return res.status(503).json({ error: "Integrasi payroll belum dikonfigurasi" });
  }
  const supplied = req.get("x-api-key");
  if (!supplied || !timingSafeEqual(digest(key), digest(supplied))) {
    return res.status(401).json({ error: "Akses integrasi ditolak" });
  }
  next();
});

payrollRouter.get("/", async (req, res) => {
  try {
    const bulan = Number(req.query.bulan);
    const tahun = Number(req.query.tahun);
    if (typeof req.query.bulan !== "string" || typeof req.query.tahun !== "string" ||
        !/^\d{1,2}$/.test(req.query.bulan) || !/^\d{4}$/.test(req.query.tahun) ||
        bulan < 1 || bulan > 12 || tahun < 2000 || tahun > 2099) {
      return res.status(400).json({ error: "Bulan dan tahun tidak valid" });
    }

    // Buat range tanggal awal-akhir bulan dalam format YYYY-MM-DD
    const startDate = `${tahun}-${String(bulan).padStart(2, "0")}-01`;
    const endMonth = bulan === 12 ? 1 : bulan + 1;
    const endYear = bulan === 12 ? tahun + 1 : tahun;
    const endDate = `${endYear}-${String(endMonth).padStart(2, "0")}-01`;

    // Ambil semua record kehadiran Ustadz dalam bulan tersebut
    const records = await db
      .select()
      .from(absensiUstadz)
      .where(and(gte(absensiUstadz.tanggal, startDate), lt(absensiUstadz.tanggal, endDate)));

    // Ambil semua data user Ustadz/Ustadzah untuk melengkapi nama & halqah
    const ustadzList = await db
      .select()
      .from(users)
      .then((rows) => rows.filter((u) => u.role === "Ustadz" || u.role === "Ustadzah"));

    // Buat peta username -> halqah dari data user
    const userMap = new Map(ustadzList.map(u => [u.username, u]));
    const usersById = new Map(ustadzList.map(u => [u.id, u]));

    // Agregasi per-username
    const aggregated = new Map<
      string,
      {
        username: string;
        nama: string;
        halqah: string;
        totalSubuhHadir: number;
        totalMaghribHadir: number;
        totalSubuhIzin: number;
        totalMaghribIzin: number;
        totalSubuhSakit: number;
        totalMaghribSakit: number;
        presentDates: Set<string>;
        teacherUsername: string;
        teacherUserId?: number;
        paidSessions: number;
        routineSessions: number;
        needsReview: number;
        totalHonor: number;
        rates: Set<number>;
      }
    >();

    for (const r of records) {
      const userData = r.teacherUserId == null ? userMap.get(r.username) : usersById.get(r.teacherUserId);
      const teacherUserId = r.teacherUserId ?? userData?.id;
      const key = teacherUserId == null ? 'legacy:' + r.username : 'id:' + teacherUserId;
      if (!aggregated.has(key)) {
        aggregated.set(key, {
          username: userData?.username ?? r.username,
          teacherUsername: userData?.username ?? r.username,
          teacherUserId,
          nama: userData?.nama || r.nama || r.username,
          halqah: r.halqah || userData?.halqah || "-",
          totalSubuhHadir: 0,
          totalMaghribHadir: 0,
          totalSubuhIzin: 0,
          totalMaghribIzin: 0,
          totalSubuhSakit: 0,
          totalMaghribSakit: 0,
          presentDates: new Set(),
          paidSessions: 0,
          routineSessions: 0,
          needsReview: 0,
          totalHonor: 0,
          rates: new Set(),

        });
      }

      const entry = aggregated.get(key)!;
      const accounting = honorForRow(r, env.TAHFIDZ_PILOT_FROM);
      if (accounting.honor > 0) {
        entry.paidSessions++;
        entry.totalHonor += accounting.honor;
        entry.rates.add(accounting.honor);
      }
      if (accounting.routine) entry.routineSessions++;
      if (accounting.needsReview) entry.needsReview++;

      if (r.sesi === "Subuh") {
        if (r.status === "Hadir") { entry.totalSubuhHadir++; entry.presentDates.add(r.tanggal); }
        else if (r.status === "Izin") entry.totalSubuhIzin++;
        else if (r.status === "Sakit") entry.totalSubuhSakit++;
      } else if (r.sesi === "Maghrib") {
        if (r.status === "Hadir") { entry.totalMaghribHadir++; entry.presentDates.add(r.tanggal); }
        else if (r.status === "Izin") entry.totalMaghribIzin++;
        else if (r.status === "Sakit") entry.totalMaghribSakit++;
      }
    }

    const periodLabel = new Date(`${tahun}-${String(bulan).padStart(2, "0")}-15`).toLocaleDateString("id-ID", {
      month: "long",
      year: "numeric",
    });

    const items = Array.from(aggregated.values()).map((entry) => {
      const totalJP = entry.totalSubuhHadir + entry.totalMaghribHadir;

      return {
        teacherName: entry.nama,
        teacherUsername: entry.teacherUsername,
        teacherUserId: entry.teacherUserId,
        teacherId: undefined as string | undefined, // HRIS akan mengisi ini saat matching
        halqah: entry.halqah ?? "-",
        period: periodLabel,
        totalSubuhHadir: entry.totalSubuhHadir,
        totalMaghribHadir: entry.totalMaghribHadir,
        totalSubuhIzin: entry.totalSubuhIzin,
        totalMaghribIzin: entry.totalMaghribIzin,
        totalSubuhSakit: entry.totalSubuhSakit,
        totalMaghribSakit: entry.totalMaghribSakit,
        totalJP,
        ratePerJP: entry.rates.size === 1 ? [...entry.rates][0] : null,
        paidSessions: entry.paidSessions,
        routineSessions: entry.routineSessions,
        needsReview: entry.needsReview,
        totalHonor: entry.totalHonor,
        presentDates: Array.from(entry.presentDates).sort(),
      };
    });

    // Urutkan berdasarkan halqah, kemudian nama
    items.sort((a, b) =>
      a.halqah.localeCompare(b.halqah) || a.teacherName.localeCompare(b.teacherName)
    );

    const totalJP = items.reduce((s, i) => s + i.totalJP, 0);
    const summary = {
      period: periodLabel,
      totalUstadz: items.length,
      totalJP,
      totalSubuhJP: items.reduce((s, i) => s + i.totalSubuhHadir, 0),
      totalMaghribJP: items.reduce((s, i) => s + i.totalMaghribHadir, 0),
      paidSessions: items.reduce((s, i) => s + i.paidSessions, 0),
      routineSessions: items.reduce((s, i) => s + i.routineSessions, 0),
      needsReview: items.reduce((s, i) => s + i.needsReview, 0),
      totalHonor: items.reduce((s, i) => s + i.totalHonor, 0),
      generatedDate: new Date().toISOString(),
      items,
      apiStatus: "connected" as const,
    };

    res.json(summary);
  } catch (err) {
    console.error("[payroll] Error:", err);
    res.status(500).json({ error: "Gagal menghitung payroll tahfidz" });
  }
});

/**
 * GET /api/payroll/status
 * Health-check sederhana untuk HRIS mendeteksi apakah server Tahfidz aktif.
 */
payrollRouter.get("/status", (_req, res) => {
  res.json({ status: "ok", app: "BQA Tahfidz Payroll API", time: new Date().toISOString() });
});
