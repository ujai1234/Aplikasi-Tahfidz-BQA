import assert from "node:assert/strict";
import { test } from "node:test";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import { honorForRow, pilotDuty, recordedHonor, validPilotDate } from "../lib/attendance-policy";

test("pilot weekday matrix, historical treatment and honor rules", () => {
  assert.deepEqual(Array.from({ length: 7 }, (_, day) =>
    ([pilotDuty(day, "Subuh"), pilotDuty(day, "Maghrib")])), [
    [null, "murojaah"], ["tahfidz", "tahfidz"], ["tahfidz", "tahfidz"],
    ["tahfidz", "tahfidz"], ["tahfidz", null], [null, null], ["murojaah", null],
  ]);
  assert.equal(recordedHonor("tahfidz", "Hadir", true), 20_000);
  assert.equal(recordedHonor("tahfidz", "Hadir", false), 0);
  assert.equal(recordedHonor("tahfidz", "Izin", true), 0);
  assert.equal(recordedHonor("murojaah", "Hadir", true), 0);
  assert.equal(validPilotDate("2027-02-31"), false);
  assert.equal(honorForRow({ tanggal: "2027-01-01", status: "Hadir", dutyType: null, honorAmount: null }, "2027-01-04").honor, 40_000);
  assert.equal(honorForRow({ tanggal: "2027-01-04", status: "Hadir", dutyType: null, honorAmount: null }, "2027-01-04").needsReview, true);
});

test("attendance saved before pilot activation respects the configured WIB cutover", () => {
  const pilotFrom = "2026-12-07";
  const legacy = { tanggal: pilotFrom, status: "Hadir", dutyType: "legacy", honorAmount: 40_000 } as const;
  assert.deepEqual(honorForRow({ ...legacy, tanggal: "2026-12-06" }, pilotFrom),
    { honor: 40_000, routine: false, needsReview: false });
  assert.deepEqual(honorForRow(legacy, pilotFrom), { honor: 0, routine: false, needsReview: true });
  assert.deepEqual(honorForRow({ ...legacy, tanggal: "2026-12-08" }, pilotFrom),
    { honor: 0, routine: false, needsReview: true });
  assert.deepEqual(honorForRow({ ...legacy, status: "Izin" }, pilotFrom),
    { honor: 0, routine: false, needsReview: false });
});

test("Tahfidz HTTP payroll serves synthetic data only to the matching service key", async t => {
  const dir = mkdtempSync(path.join(tmpdir(), "bqa-pilot-"));
  const secret = randomBytes(32).toString("hex");
  process.env.DB_PATH = path.join(dir, "test.db");
  process.env.TAHFIDZ_PAYROLL_API_KEY = secret;
  process.env.TAHFIDZ_PILOT_FROM = "2027-01-04";
  process.env.TAHFIDZ_MUQIM_IDS = "1,2,3";
  const { createApp } = await import("../app");
  const { db, sqlite } = await import("../db");
  const { absensiUstadz, users } = await import("../db/schema");
  const { signToken } = await import("../lib/auth");
  const { setSetting } = await import("../lib/settings");
  const { resolvePresensiSession } = await import("../lib/settings");
  t.after(() => { sqlite.close(); rmSync(dir, { recursive: true, force: true }); });
  assert.equal(resolvePresensiSession({ day: 0, date: "2027-01-10", time: "18:00", timestamp: "" }).duty, "murojaah");
  assert.equal(resolvePresensiSession({ day: 0, date: "2027-01-10", time: "05:00", timestamp: "" }).open, false);
  assert.equal(resolvePresensiSession({ day: 4, date: "2027-01-07", time: "18:00", timestamp: "" }).open, false);
  assert.equal(resolvePresensiSession({ day: 5, date: "2027-01-08", time: "13:00", timestamp: "" }).open, false);
  assert.equal(resolvePresensiSession({ day: 6, date: "2027-01-09", time: "04:29", timestamp: "" }).open, false);
  const fixtures = [
    [4, "Subuh", 1], [4, "Maghrib", 2], [5, "Subuh", 1], [5, "Maghrib", 3],
    [6, "Subuh", 2], [6, "Maghrib", 3], [7, "Subuh", 1], [9, "Subuh", 2], [10, "Maghrib", 3],
  ] as const;
  db.insert(absensiUstadz).values(fixtures.map(([day, sesi, teacherUserId]) => {
    const routine = day >= 9;
    const tanggal = "2027-01-" + String(day).padStart(2, "0");
    return { tanggal, teacherUserId, sesi, status: "Hadir" as const, nama: "Fiktif " + teacherUserId,
      username: "fixture-" + teacherUserId, jam: "05:00", createdBy: "fixture",
      createdAt: tanggal + " 05:00:00", dutyType: routine ? "murojaah" as const : "tahfidz" as const,
      honorAmount: routine ? 0 : 20_000 };
  })).run();
  const server = createApp().listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => server.once("listening", resolve).once("error", reject));
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())));
  const base = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  const headers = { "x-api-key": secret };
  const endpoint = base + "/api/payroll?bulan=1&tahun=2027";
  assert.equal((await fetch(endpoint)).status, 401);
  assert.equal((await fetch(endpoint, { headers: { "x-api-key": randomBytes(32).toString("hex") } })).status, 401);
  assert.equal((await fetch(base + "/api/payroll/status", { headers })).status, 200);
  assert.equal((await fetch(base + "/api/payroll?bulan=13&tahun=2027", { headers })).status, 400);
  const result = await fetch(endpoint, { headers });
  assert.equal(result.status, 200);
  assert.equal(result.headers.get("cache-control"), "no-store");
  const report = await result.json() as any;
  assert.deepEqual([report.totalJP, report.paidSessions, report.routineSessions, report.totalHonor], [9, 7, 2, 140_000]);
  assert.deepEqual(report.items.map((item: any) => item.totalHonor).sort(), [40_000, 40_000, 60_000]);

  db.insert(absensiUstadz).values({
    tanggal: "2027-01-04", teacherUserId: 3, sesi: "Subuh", status: "Hadir",
    nama: "Fiktif 3", username: "fixture-3", jam: "05:00", createdBy: "fixture",
    createdAt: "2027-01-04 05:00:00", dutyType: "legacy", honorAmount: 40_000,
  }).run();
  const cutoverReport = await (await fetch(endpoint, { headers })).json() as any;
  assert.equal(cutoverReport.needsReview, 1);
  assert.equal(cutoverReport.items.find((item: any) => item.teacherUserId === 3).needsReview, 1);
  assert.deepEqual(cutoverReport.items.map((item: any) => item.totalHonor).sort(), [40_000, 40_000, 60_000]);

  db.insert(users).values([
    { id: 1, username: "fixture-1", nama: "Fiktif 1", role: "Ustadz", passwordHash: "unused-test-fixture", createdAt: "", updatedAt: "" },
    { id: 10, username: "fixture-admin", nama: "Fiktif Admin", role: "Admin", passwordHash: "unused-test-fixture", createdAt: "", updatedAt: "" },
  ]).run();
  setSetting("gps_latitude", "0");
  setSetting("gps_longitude", "0");
  let time = Date.parse("2027-01-15T22:00:00Z"); // Sabtu 05.00 WIB
  t.mock.method(Date, "now", () => time);
  const submit = (route: string, role: "Admin" | "Ustadz", body: object) => {
    const id = role === "Admin" ? 10 : 1;
    const token = signToken({ id, username: `fixture-${id}`, nama: "Fiktif", role, halqah: null });
    return fetch(base + "/api/absensi/" + route, {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  };
  const location = { latitude: 0, longitude: 0, accuracy: 5 };
  const routine = await submit("presensi", "Ustadz", location);
  assert.equal(routine.status, 201);
  const routineRecord = (await routine.json() as any).absensi;
  assert.deepEqual([routineRecord.dutyType, routineRecord.honorAmount], ["murojaah", 0]);
  assert.equal((await submit("presensi", "Ustadz", location)).status, 409);
  assert.equal((await submit("override", "Admin", { username: "fixture-1", sesi: "Maghrib", status: "Hadir" })).status, 403);
  time = Date.parse("2027-01-17T22:00:00Z"); // Senin 05.00 WIB
  const paid = await submit("presensi", "Ustadz", location);
  assert.equal(paid.status, 201);
  const paidRecord = (await paid.json() as any).absensi;
  assert.deepEqual([paidRecord.dutyType, paidRecord.honorAmount, paidRecord.teacherUserId], ["tahfidz", 20_000, 1]);

});
