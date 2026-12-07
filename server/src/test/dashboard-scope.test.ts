import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

test("Dashboard isolates roles, filters attendance, separates attribution and pages all records", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "dashboard-scope-"));
  process.env.DB_PATH = join(dir, "test.db");
  t.mock.method(Date, "now", () => Date.parse("2026-12-05T02:00:00Z"));
  const { db, sqlite } = await import("../db");
  const { users, masterSantri, dataSantri, dataTasmi, absensiUstadz } = await import("../db/schema");
  const { signToken } = await import("../lib/auth");
  const { createApp } = await import("../app");
  t.after(() => { sqlite.close(); rmSync(dir, { recursive: true, force: true }); });

  const a = "Halqah 1 (Ikhwan)";
  const b = "Halqah 2 (Ikhwan)";
  const accounts = [
    { id: 1, username: "admin-fixture", nama: "Admin Fiktif", role: "Admin", halqah: null },
    { id: 2, username: "a-fixture", nama: "Pengawas A", role: "Ustadz", halqah: a },
    { id: 3, username: "b-fixture", nama: "Pengawas B", role: "Ustadz", halqah: b },
    { id: 4, username: "c-fixture", nama: "Pengawas C", role: "Ustadz", halqah: a },
    { id: 5, username: "none-fixture", nama: "Pengawas Tanpa Halqah", role: "Ustadz", halqah: null },
    { id: 6, username: "namesake-fixture", nama: "Pengawas B", role: "Ustadz", halqah: a },
  ] as const;
  db.insert(users).values(accounts.map((u) => ({
    ...u, status: "Aktif" as const, passwordHash: "unused-fixture", createdAt: "", updatedAt: "",
  }))).run();
  db.insert(masterSantri).values([a, a, b].map((halqah, i) => ({
    id: `student-${i}`, nis: i === 2 ? "student-0" : `nis-${i}`, nama: `Santri Fiktif ${i}`, halqah, createdAt: 1,
  }))).run();
  db.insert(dataSantri).values([
    ...Array.from({ length: 22 }, (_, i) => ({
      tanggal: "2026-12-02", sesi: "Subuh" as const, santriId: "student-0",
      statusCapaian: "Sedang" as const, createdBy: "Pengawas A", createdAt: i + 1,
    })),
    { tanggal: "2026-12-02", sesi: "Subuh", santriId: "student-2", statusCapaian: "Tuntas", createdBy: "Pengawas B", createdAt: 23 },
  ]).run();
  db.insert(dataTasmi).values(Array.from({ length: 22 }, (_, i) => ({
    tanggal: "2026-12-04", santriId: "student-0", jenisTasmi: "Pekanan" as const, nilai: 91,
    predikat: "Mumtaz", statusKelulusan: true, penguji: "Pengawas A", createdAt: i + 1,
  }))).run();
  const presence = (u: typeof accounts[number], tanggal: string) => ({
    tanggal, sesi: "Subuh" as const, status: "Hadir" as const, jam: "05:00",
    username: u.username, nama: u.nama, halqah: u.halqah, createdBy: u.username, createdAt: tanggal + " 05:00:00",
  });
  db.insert(absensiUstadz).values([
    presence(accounts[2], "2026-12-05"), presence(accounts[1], "2026-12-02"), presence(accounts[1], "2025-12-01"),
    ...Array.from({ length: 30 }, (_, i) => presence(accounts[1], "2026-11-" + String(i + 1).padStart(2, "0"))),
  ]).run();

  const server = createApp().listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => server.once("listening", resolve).once("error", reject));
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  const get = (user: typeof accounts[number], filters: Record<string, string> = {}) =>
    fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/dashboard?${new URLSearchParams(filters)}`, {
      headers: { Authorization: "Bearer " + signToken(user) },
    });
  const read = async (user: typeof accounts[number], filters?: Record<string, string>) => {
    const response = await get(user, filters);
    assert.equal(response.status, 200);
    return await response.json() as any;
  };

  const admin = await read(accounts[0], { mode: "today", halqah: a });
  assert.equal(admin.stats.totalSantri, 2);
  assert.equal(admin.stats.presensiHadir, 0);
  assert.equal(admin.presensiHariIni.length, 0);
  assert.deepEqual(admin.halqahOptions, [a, b]);

  const teacher = await read(accounts[1], { mode: "month", bulan: "12", tahun: "2026", halqah: b, evaluasiPage: "2", tasmiPage: "2" });
  assert.equal(teacher.filterInfo.halqah, a);
  assert.equal(teacher.stats.presensiTotal, 1);
  assert.equal(teacher.stats.belumEvaluasi, 1);
  assert.equal(teacher.santriBelumEvaluasi[0].nama, "Santri Fiktif 1");
  assert.equal(teacher.presensiHariIni.length, 0);
  assert.equal(teacher.evaluasiTerbaru.length, 2);
  assert.equal(teacher.tasmiTerbaru.length, 2);
  assert.equal(teacher.pagination.evaluasi.total, 22);
  assert.equal(teacher.rekapUstadz[0].evaluasiCount, 22);

  const year = await read(accounts[0], { mode: "year", tahun: "2026", halqah: a, presensiPage: "2" });
  assert.equal(year.pagination.presensi.total, 31);
  assert.equal(year.presensiTerbaru.length, 1);
  assert.equal(year.stats.presensiSubuh, 31);
  assert.equal(year.bulanIniLabel, "Tahun 2026");
  assert.ok(year.rekapPresensiBulanIni.every((u: any) => u.halqah === a));
  assert.equal(year.rekapUstadz.find((u: any) => u.username === "c-fixture").evaluasiCount, 0);
  assert.equal(year.rekapUstadz.find((u: any) => u.username === "c-fixture").halqahEvaluasiCount, 22);
  assert.equal(year.rekapUstadz.find((u: any) => u.username === "namesake-fixture").personalAttributionAvailable, false);
  // No results is not a failing score. Weekly filters use Monday-Sunday WIB across month boundaries.
  assert.equal(admin.stats.lulusTasmiPercent, null);
  assert.equal(admin.stats.evaluatedCount, 0);
  const week = await read(accounts[1], { mode: "week", tanggal: "2026-12-01" });
  assert.match(week.filterInfo.label, /2026-11-30 s\.d\. 2026-12-06/);
  assert.equal(week.stats.presensiSubuh, 2);
  assert.equal(week.stats.evaluatedCount, 1);
  assert.equal(week.stats.testedTasmiCount, 1);
  assert.equal(week.stats.lulusTasmiPercent, 100);
  assert.equal((await get(accounts[0], { mode: "date", tanggal: "2026-02-30" })).status, 400);

  const post = (resource: string, body: Record<string, unknown>) =>
    fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/${resource}`, {
      method: "POST",
      headers: { Authorization: "Bearer " + signToken(accounts[0]), "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  const evaluation = await post("evaluasi", { santriId: "student-1", sesi: "Subuh", tanggal: "2026-12-05", statusCapaian: "Recovery", penyebab: "Uji contoh" });
  assert.equal(evaluation.status, 201);
  const exam = await post("tasmi", { santriId: "student-1", jenisTasmi: "Per 3 Bulan", tanggal: "2026-12-05", nilai: 50 });
  assert.equal(exam.status, 201);
  const weekAfterWrite = await read(accounts[1], { mode: "week", tanggal: "2026-12-05", halqah: b });
  assert.equal(weekAfterWrite.stats.evaluatedCount, 2);
  assert.equal(weekAfterWrite.stats.recovery, 1);
  assert.equal(weekAfterWrite.stats.testedTasmiCount, 2);
  assert.equal(weekAfterWrite.stats.tasmiWithValidResult, 2);
  assert.equal(weekAfterWrite.stats.lulusTasmiPercent, 50);
  assert.equal(weekAfterWrite.santriPerluPerhatian[0].nama, "Santri Fiktif 0");
  assert.ok(weekAfterWrite.tasmiTerbaru.some((r: any) => r.santriId === "student-1" && r.statusKelulusan === "Tidak Lulus"));
  const dailyAdmin = await read(accounts[0], { mode: "date", tanggal: "2026-12-05", halqah: a });
  assert.equal(dailyAdmin.stats.recovery, 1);
  assert.equal(dailyAdmin.stats.tasmiLulus, 0);
  assert.equal(dailyAdmin.stats.lulusTasmiPercent, 0);
  const secondHalqah = await read(accounts[2], { mode: "week", tanggal: "2026-12-05" });
  assert.equal(secondHalqah.stats.tuntas, 1);
  assert.equal(secondHalqah.stats.testedTasmiCount, 0);
  const allHalqah = await read(accounts[0], { mode: "week", tanggal: "2026-12-05" });
  assert.equal(allHalqah.stats.testedTasmiCount, 2); // student's NIS can equal another student's ID

  // Weekly trend records are independent of the detail pager and scope cannot be overwritten by a teacher.
  const trendWeeks = allHalqah.weeklyTrend;
  assert.equal(trendWeeks.length, 4);
  assert.deepEqual(trendWeeks.map((w: any) => w.start), ["2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"]);
  assert.equal(trendWeeks[3].evaluated, 3);
  assert.equal(trendWeeks[3].tested, 2);
  assert.equal(weekAfterWrite.weeklyTrend[3].evaluated, 2);
  assert.equal(weekAfterWrite.weeklyTrend[3].tested, 2);
  assert.equal(secondHalqah.weeklyTrend[3].evaluated, 1);
  assert.equal(secondHalqah.weeklyTrend[3].tested, 0);
  assert.equal(teacher.weeklyTrend.find((w: any) => w.start === "2026-11-30")?.tested, 1); // 22 repeated results, one santri
  assert.equal(dailyAdmin.weeklyTrend[3].partial, true);
  assert.equal(dailyAdmin.weeklyTrend[3].cutoff, "2026-12-05");
  assert.equal(weekAfterWrite.weeklyTrend[3].partial, true);
  db.insert(dataSantri).values({
    tanggal: "2026-11-25", sesi: "Subuh", santriId: "student-0",
    statusCapaian: "Sedang", createdBy: "Pengawas A", createdAt: 999
  }).run();
  const updatedTrend = await read(accounts[1], { mode: "week", tanggal: "2026-12-05" });
  assert.equal(updatedTrend.weeklyTrend[2].evaluated, 1);
  assert.equal(updatedTrend.stats.evaluatedCount, 2); // the main selected period is still one week

  // Bad legacy fields are flagged, not silently promoted to a valid outcome.
  sqlite.prepare("UPDATE tahfidz_tasmi SET passed = 'pending', predicate = '-' WHERE student_id = 'student-1'").run();
  sqlite.prepare("UPDATE tahfidz_evaluations SET status = 'other' WHERE student_id = 'student-1'").run();
  const legacy = await read(accounts[1], { mode: "date", tanggal: "2026-12-05" });
  assert.equal(legacy.stats.tasmiPerluVerifikasi, 1);
  assert.equal(legacy.stats.lulusTasmiPercent, null);
  assert.equal(legacy.stats.evaluasiPerluVerifikasi, 1);
  assert.equal(legacy.stats.sedang, 0);
  assert.equal(legacy.rekapPredikat.find((r: any) => r.name === "Predikat belum valid").count, 1);
  assert.equal((await get(accounts[4])).status, 403);
});
