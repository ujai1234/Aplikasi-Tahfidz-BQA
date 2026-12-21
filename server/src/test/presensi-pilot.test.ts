import assert from "node:assert/strict";
import { test } from "node:test";
import { attendanceHonor, pilotSession } from "../lib/presensi-pilot";

test("jadwal pilot memakai jam yang dikonfigurasi dan hanya membuka slot yang sah", () => {
  const settings = {
    presensi_subuh_mulai: "04:30",
    presensi_subuh_selesai: "06:00",
    presensi_maghrib_mulai: "18:00",
    presensi_maghrib_selesai: "20:00",
  };
  assert.deepEqual(Array.from({ length: 7 }, (_, day) =>
    ["04:30", "18:00"].map((time) => pilotSession(day, time, settings).sesi)), [
    [null, "Maghrib"], ["Subuh", "Maghrib"], ["Subuh", "Maghrib"],
    ["Subuh", "Maghrib"], ["Subuh", null], [null, null], ["Subuh", null],
  ]);
  assert.equal(pilotSession(1, "04:29", settings).open, false);
  assert.equal(pilotSession(0, "20:01", settings).open, false);
});

test("honor dihitung per kehadiran dibayar, bukan per jumlah presensi", () => {
  assert.equal(attendanceHonor("2026-12-04", "Maghrib", "Hadir", false), 40_000);
  assert.equal(attendanceHonor("2026-12-05", "Subuh", "Hadir", true), 0);
  assert.equal(attendanceHonor("2026-12-06", "Maghrib", "Hadir", true), 0);
  assert.equal(attendanceHonor("2026-12-07", "Subuh", "Hadir", true), 20_000);
  assert.equal(attendanceHonor("2026-12-07", "Maghrib", "Hadir", true), 20_000);
  assert.equal(attendanceHonor("2026-12-07", "Subuh", "Hadir", false), 0);
  assert.equal(attendanceHonor("2026-12-07", "Subuh", "Izin", true), 0);
  assert.equal(attendanceHonor("2026-12-07", "Subuh", "Sakit", true), 0);
  for (const [date, slot] of [["2026-12-10", "Maghrib"], ["2026-12-11", "Subuh"],
    ["2026-12-12", "Subuh"], ["2026-12-13", "Maghrib"]]) {
    assert.equal(attendanceHonor(date, slot, "Hadir", true), 0);
  }
});

test("rekap API HRIS tetap kompatibel dan mempertahankan honor sebelum pilot", async (t) => {
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const dir = mkdtempSync(path.join(tmpdir(), "tahfidz-minimal-"));
  process.env.DB_PATH = path.join(dir, "test.db");
  const { createApp } = await import("../app");
  const { db, sqlite } = await import("../db");
  const { absensiUstadz, users } = await import("../db/schema");
  const { signToken } = await import("../lib/auth");
  const { setSetting } = await import("../lib/settings");
  t.after(() => { sqlite.close(); rmSync(dir, { force: true, recursive: true }); });
  const fixtures = [
    ["2026-12-03", "Subuh", "Hadir", "Halqah Fiktif"],
    ["2026-12-07", "Subuh", "Hadir", "Halqah Fiktif"],
    ["2026-12-07", "Maghrib", "Hadir", "Halqah Fiktif"],
    ["2026-12-08", "Subuh", "Hadir", null],
    ["2026-12-09", "Subuh", "Izin", "Halqah Fiktif"],
    ["2026-12-11", "Subuh", "Hadir", "Halqah Fiktif"],
    ["2026-12-05", "Subuh", "Hadir", "Halqah Fiktif"],
    ["2026-12-06", "Maghrib", "Hadir", "Halqah Fiktif"],
  ] as const;
  db.insert(absensiUstadz).values(fixtures.map(([tanggal, sesi, status, halqah]) => ({
    tanggal, sesi, status, halqah, jam: "04:30", username: "pengawas-fiktif",
    nama: "Pengawas Fiktif", createdBy: "fixture", createdAt: tanggal + " 04:30:00",
  }))).run();
  const server = createApp().listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => server.once("listening", resolve).once("error", reject));
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  const address = server.address() as import("node:net").AddressInfo;
  const key = (await import("node:crypto")).randomBytes(32).toString("hex");
  const portalKey = (await import("node:crypto")).randomBytes(32).toString("hex");
  const base = `http://127.0.0.1:${address.port}`;
  const get = (path: string, bearer?: string) => fetch(base + path,
    { headers: bearer ? { authorization: "Bearer " + bearer } : {} });
  const payroll = "/api/payroll?bulan=12&tahun=2026";
  delete process.env.TAHFIDZ_PAYROLL_SHARED_KEY;
  assert.equal((await get(payroll, key)).status, 503);
  process.env.TAHFIDZ_PORTAL_SHARED_KEY = portalKey;
  process.env.TAHFIDZ_PAYROLL_SHARED_KEY = portalKey;
  assert.equal((await get(payroll, portalKey)).status, 503);
  process.env.TAHFIDZ_PAYROLL_SHARED_KEY = key;
  assert.equal((await get(payroll)).status, 401);
  assert.equal((await get(payroll, portalKey)).status, 401);
  assert.equal((await get("/api/payroll/status")).status, 401);
  assert.equal((await get("/api/payroll/status", key)).status, 200);
  assert.equal((await get("/api/health")).status, 200);
  assert.equal((await get("/api/payroll?bulan=13&tahun=2026", key)).status, 400);
  const res = await get(payroll, key);
  assert.equal(res.headers.get("cache-control"), "private, no-store");
  const empty = await get("/api/payroll?bulan=2&tahun=2027", key);
  assert.equal(empty.status, 200);
  assert.equal((await empty.json() as {totalHonor:number}).totalHonor, 0);
  assert.equal(res.status, 200);
  const result = await res.json() as any;
  assert.equal(result.apiStatus, "connected");
  assert.equal(result.items[0].teacherUsername, "pengawas-fiktif");
  assert.equal(result.items[0].ratePerJP, 20_000);
  assert.equal(result.items[0].totalJP, 7);
  assert.equal(result.totalHonor, 80_000);
  assert.equal(result.items[0].totalHonor, result.totalHonor);

  db.insert(users).values([
    { id: 101, username: "ustadz-baru", nama: "Ustadz Fiktif", role: "Ustadz", halqah: "Halqah Fiktif", status: "Aktif", passwordHash: "unused", createdAt: "", updatedAt: "" },
    { id: 102, username: "admin-uji", nama: "Admin Fiktif", role: "Admin", halqah: null, status: "Aktif", passwordHash: "unused", createdAt: "", updatedAt: "" },
  ]).run();
  setSetting("gps_latitude", "0");
  setSetting("gps_longitude", "0");
  const token = (id: number, role: "Admin" | "Ustadz") =>
    signToken({ id, username: "uji", nama: "Fiktif", role, halqah: null });
  t.mock.method(Date, "now", () => Date.parse("2026-12-04T22:00:00Z")); // Sabtu 05.00 WIB
  const post = (route: string, auth: string, body: object) =>
    fetch(`http://127.0.0.1:${address.port}/api/absensi/${route}`, {
      method: "POST",
      headers: { Authorization: "Bearer " + auth, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  const auth = { Authorization: "Bearer " + token(101, "Ustadz") };
  const scheduleResponse = await fetch(`http://127.0.0.1:${address.port}/api/absensi/status`, { headers: auth });
  assert.equal(scheduleResponse.status, 200);
  const schedule = await scheduleResponse.json() as any;
  assert.deepEqual(schedule.sesiHariIni.map((slot: any) => slot.sesi), ["Subuh"]);
  assert.match(schedule.pesanJadwal, /Murojaah Subuh/);
  const evaluationResponse = await fetch(`http://127.0.0.1:${address.port}/api/evaluasi/status`, { headers: auth });
  assert.equal(evaluationResponse.status, 200);
  const evaluations = await evaluationResponse.json() as any;
  assert.deepEqual([evaluations.sessions.Subuh.scheduled, evaluations.sessions.Maghrib.scheduled], [false, false]);

  const location = { latitude: 0, longitude: 0, accuracy: 5 };
  assert.equal((await post("presensi", token(102, "Admin"), location)).status, 403);
  assert.equal((await post("override", token(102, "Admin"), {
    username: "ustadz-baru", sesi: "Maghrib", status: "Hadir",
  })).status, 403);
  const valid = await post("presensi", token(101, "Ustadz"), location);
  assert.equal(valid.status, 201);
  assert.equal((await valid.json() as any).absensi.halqah, "Halqah Fiktif");
});

test("banner presensi mencari sesi yang benar lintas hari dan memakai jam pengaturan", async () => {
  const { presensiDisplay, SETTING_DEFAULTS, checkEvaluasiWindow } = await import("../lib/settings");
  const settings = { ...SETTING_DEFAULTS, presensi_maghrib_selesai: "19:00", evaluasi_maghrib_selesai: "21:30" };
  const wib = (date: string, day: number, time: string) => ({ date, day, time, timestamp: "" });
  const sabtu = presensiDisplay(wib("2026-12-05", 6, "08:00"), settings);
  assert.equal(sabtu.current.open, false);
  assert.deepEqual(sabtu.slots.map((slot) => slot.sesi), ["Subuh"]);
  assert.match(sabtu.message, /Murojaah Maghrib Ahad, 6 Desember \(18:00–19:00 WIB\)/);
  assert.match(presensiDisplay(wib("2026-12-05", 6, "04:00"), settings).message, /Murojaah Subuh hari ini/);
  assert.match(presensiDisplay(wib("2026-12-10", 4, "18:15"), settings).message, /Murojaah Subuh Sabtu, 12 Desember/);
  assert.equal(presensiDisplay(wib("2026-12-11", 5, "11:00"), settings).current.open, false);
  assert.equal(presensiDisplay(wib("2026-12-06", 0, "18:15"), settings).current.open, true);
  assert.equal(checkEvaluasiWindow("Maghrib", wib("2026-12-10", 4, "19:00"), settings).scheduled, false);
  assert.equal(checkEvaluasiWindow("Subuh", wib("2026-12-10", 4, "05:30"), settings).open, true);
  assert.equal(checkEvaluasiWindow("Subuh", wib("2026-12-05", 6, "05:30"), settings).scheduled, false);
  assert.equal(checkEvaluasiWindow("Maghrib", wib("2026-12-09", 3, "21:15"), settings).open, true);
});
