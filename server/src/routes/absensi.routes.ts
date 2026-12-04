import { env } from "../env";
import { pilotDuty, dutyReason, recordedHonor, type Duty } from "../lib/attendance-policy";
// @ts-nocheck
import { Router } from "express";
import { and, desc, eq, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db";
import { absensiUstadz, users } from "../db/schema";
import { writeAudit } from "../lib/audit";
import { HttpError } from "../lib/errors";
import { requireAdmin, requireAuth, requireWrite, scopeHalqah } from "../middleware/auth";
import { validateBody, validateQuery } from "../middleware/validate";
import {
  getSettings,
  jarakDariPesantren,
  resolvePresensiSession,
} from "../lib/settings";
import { wibParts } from "../lib/wib";

export const absensiRouter = Router();

const listQuerySchema = z.object({
  tanggal: z.string().optional(),
  sesi: z.enum(["Subuh", "Maghrib"]).optional(),
  status: z.enum(["Hadir", "Izin", "Sakit"]).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

const presensiSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  accuracy: z.coerce.number().nullish(),
  keterangan: z.string().nullish(),
});

const izinSchema = z.object({
  status: z.enum(["Izin", "Sakit"]),
  keterangan: z.string().min(3, "Keterangan wajib diisi (min. 3 karakter)"),
});

const overrideSchema = z.object({
  username: z.string().min(1, "Username ustadz wajib diisi"),
  sesi: z.enum(["Subuh", "Maghrib"]),
  status: z.enum(["Hadir", "Izin", "Sakit"]),
  keterangan: z.string().nullish(),
});

function attendanceIdentity(id: number, username: string) {
  return or(eq(absensiUstadz.teacherUserId, id), and(isNull(absensiUstadz.teacherUserId), eq(absensiUstadz.username, username)));
}

function activeTeacher(id: number) {
  const target = db.select().from(users).where(eq(users.id, id)).get();
  if (!target || target.status !== "Aktif" || !["Ustadz", "Ustadzah"].includes(target.role)) {
    throw new HttpError(403, "Presensi hanya untuk akun ustadz/ustadzah aktif");
  }
  return target;
}

function attendanceFields(target: typeof users.$inferSelect, duty: Duty, status: string) {
  return {
    teacherUserId: target.id,
    username: target.username,
    nama: target.nama,
    halqah: target.halqah,
    dutyType: duty,
    honorAmount: recordedHonor(duty, status, env.TAHFIDZ_MUQIM_IDS.has(target.id)),
  };
}

function cekDuplikasi(tanggal: string, id: number, username: string, sesi: "Subuh" | "Maghrib") {
  const existing = db
    .select()
    .from(absensiUstadz)
    .where(
      and(
        eq(absensiUstadz.tanggal, tanggal),
        attendanceIdentity(id, username),
        eq(absensiUstadz.sesi, sesi)
      )
    )
    .get();
  if (existing) {
    throw new HttpError(
      409,
      `Duplikasi — Anda sudah presensi sesi ${sesi} hari ini pukul ${existing.jam}`
    );
  }
}

absensiRouter.use(requireAuth);

absensiRouter.get("/status", (req, res) => {
  const now = wibParts();
  const sesi = resolvePresensiSession(now);
  const rows = db
    .select()
    .from(absensiUstadz)
    .where(
      and(eq(absensiUstadz.tanggal, now.date), attendanceIdentity(req.user!.id, req.user!.username))
    )
    .all();

  const settings = getSettings();
  res.json({
    pilotAktif: !!env.TAHFIDZ_PILOT_FROM && now.date >= env.TAHFIDZ_PILOT_FROM,
    serverDate: now.date,
    serverTime: now.time,
    sesiBerjalan: sesi,
    presensiHariIni: rows.map((row) => ({
      sesi: row.sesi,
      status: row.status,
      jam: row.jam,
      jarakMeter: row.jarakMeter,
    })),
    jadwal: {
      subuh: {
        mulai: settings.presensi_subuh_mulai,
        selesai: settings.presensi_subuh_selesai,
      },
      maghrib: {
        mulai: settings.presensi_maghrib_mulai,
        selesai: settings.presensi_maghrib_selesai,
      },
    },
    geofence: {
      latitude: Number(settings.gps_latitude),
      longitude: Number(settings.gps_longitude),
      radiusMeter: Number(settings.gps_radius_meter),
    },
  });
});

absensiRouter.get("/", validateQuery(listQuerySchema), (req, res) => {
  const { tanggal, sesi, status, limit } = res.locals.query as z.infer<
    typeof listQuerySchema
  >;
  const scopedHalqah = scopeHalqah(req.user!);

  const filters = [];
  if (req.user!.role === "Ustadz" || req.user!.role === "Ustadzah") {
    filters.push(attendanceIdentity(req.user!.id, req.user!.username));
  } else if (scopedHalqah) {
    filters.push(eq(absensiUstadz.halqah, scopedHalqah));
  }
  if (tanggal) filters.push(eq(absensiUstadz.tanggal, tanggal));
  if (sesi) filters.push(eq(absensiUstadz.sesi, sesi));
  if (status) filters.push(eq(absensiUstadz.status, status));

  const rows = db
    .select()
    .from(absensiUstadz)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(absensiUstadz.tanggal), desc(absensiUstadz.jam), desc(absensiUstadz.createdAt))
    .limit(limit)
    .all();

  res.json({ total: rows.length, data: rows });
});

absensiRouter.post("/presensi", requireWrite, validateBody(presensiSchema), (req, res) => {
  const { latitude, longitude, accuracy, keterangan } = req.body as z.infer<
    typeof presensiSchema
  >;
  const now = wibParts();

  const sesi = resolvePresensiSession(now);
  if (!sesi.open || !sesi.sesi) {
    throw new HttpError(403, sesi.reason ?? "Sesi presensi sedang ditutup");
  }

  const target = activeTeacher(req.user!.id);
  cekDuplikasi(now.date, target.id, target.username, sesi.sesi);

  const lokasi = jarakDariPesantren(latitude, longitude, accuracy);
  if (!lokasi.dalamRadius) {
    const accText = accuracy != null ? ` (akurasi sinyal ±${Math.round(accuracy)}m)` : "";
    throw new HttpError(
      403,
      `Di luar radius pesantren: terhitung ${lokasi.effectiveJarakMeter} m dari pusat (batas maksimal radius adalah ${lokasi.radiusMeter} m)${accText}`
    );
  }

  const inserted = db
    .insert(absensiUstadz)
    .values({
      tanggal: now.date,
      jam: now.time,
      ...attendanceFields(target, sesi.duty ?? "legacy", "Hadir"),
      sesi: sesi.sesi,
      status: "Hadir",
      jarakMeter: lokasi.jarakMeter,
      lokasiValidasi: true,
      keterangan: keterangan ?? null,
      isAdminOverride: false,
      createdBy: req.user!.username,
      createdAt: now.timestamp,
    })
    .returning()
    .get();

  writeAudit(
    req.user!,
    "absensi.presensi",
    `Presensi ${sesi.sesi} — ${lokasi.jarakMeter} m dari pesantren`
  );
  res.status(201).json({
    absensi: inserted,
    pesan: `Presensi ${sesi.sesi} berhasil — ${lokasi.jarakMeter} m dari pesantren`,
  });
});

absensiRouter.post("/izin", requireWrite, validateBody(izinSchema), (req, res) => {
  const { status, keterangan } = req.body as z.infer<typeof izinSchema>;
  const now = wibParts();
  const sesi = resolvePresensiSession(now);

  if (!sesi.open || !sesi.sesi) {
    throw new HttpError(403, sesi.reason ?? "Sesi presensi sedang ditutup");
  }
  const target = activeTeacher(req.user!.id);
  cekDuplikasi(now.date, target.id, target.username, sesi.sesi);

  const inserted = db
    .insert(absensiUstadz)
    .values({
      tanggal: now.date,
      jam: now.time,
      ...attendanceFields(target, sesi.duty ?? "legacy", status),
      sesi: sesi.sesi,
      status,
      jarakMeter: null,
      lokasiValidasi: false,
      keterangan,
      isAdminOverride: false,
      createdBy: req.user!.username,
      createdAt: now.timestamp,
    })
    .returning()
    .get();

  writeAudit(req.user!, "absensi.izin", `Mengajukan ${status} sesi ${sesi.sesi}`);
  res.status(201).json({ absensi: inserted });
});

absensiRouter.post(
  "/override",
  requireWrite,
  ...requireAdmin,
  validateBody(overrideSchema),
  (req, res) => {
    const { username, sesi, status, keterangan } = req.body as z.infer<
      typeof overrideSchema
    >;
    const now = wibParts();

    const target = db.select().from(users).where(eq(users.username, username)).get();
    if (!target) throw new HttpError(404, `User "${username}" tidak ditemukan`);

    activeTeacher(target.id);
    const active = env.TAHFIDZ_PILOT_FROM && now.date >= env.TAHFIDZ_PILOT_FROM;
    const duty = active ? pilotDuty(now.day, sesi) : "legacy";
    if (!duty) throw new HttpError(403, dutyReason(now.day));
    cekDuplikasi(now.date, target.id, target.username, sesi);

    const inserted = db
      .insert(absensiUstadz)
      .values({
        tanggal: now.date,
        jam: now.time,
        ...attendanceFields(target, duty, status),
        sesi,
        status,
        jarakMeter: null,
        lokasiValidasi: false,
        keterangan: keterangan ?? null,
        isAdminOverride: true,
        createdBy: req.user!.username,
        createdAt: now.timestamp,
      })
      .returning()
      .get();

    writeAudit(
      req.user!,
      "absensi.override",
      `Override presensi ${username} (${sesi}/${status})`
    );
    res.status(201).json({ absensi: inserted });
  }
);
