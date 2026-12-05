import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

test("Attendance export uses the same date, session, status and role scope as every history page", async (t) => {
  const temp = mkdtempSync(join(tmpdir(), "attendance-history-"));
  process.env.DB_PATH = join(temp, "test.db");
  const { db, sqlite } = await import("../db");
  const { absensiUstadz } = await import("../db/schema");
  const { signToken } = await import("../lib/auth");
  const { createApp } = await import("../app");
  t.after(() => { sqlite.close(); rmSync(temp, { recursive: true, force: true }); });

  const admin = { id: 1, username: "admin-fixture", nama: "Admin Uji", role: "Admin", halqah: null } as const;
  const a = { id: 2, username: "a-fixture", nama: "Nama Sama", role: "Ustadz", halqah: "Halqah A" } as const;
  const b = { id: 3, username: "b-fixture", nama: "Nama Sama", role: "Ustadzah", halqah: "Halqah A" } as const;
  const row = (who: typeof a | typeof b, i: number) => ({
    id: `record-${i}`, tanggal: "2026-12-03", jam: "04:40", sesi: "Subuh" as const, status: "Hadir" as const,
    username: who.username, nama: who.nama, halqah: "Halqah A ", createdBy: who.username, createdAt: "2026-12-03T04:40:00",
  });
  for (let i = 0; i < 207; i++) db.insert(absensiUstadz).values(row(a, i)).run();
  db.insert(absensiUstadz).values([
    { ...row(b, 207), halqah: "Halqah A" },
    { ...row(b, 208), tanggal: "2026-12-04", sesi: "Maghrib", status: "Izin", halqah: "Halqah B" },
  ]).run();

  const server = createApp().listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => server.once("listening", resolve).once("error", reject));
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())));
  const get = (user: typeof admin | typeof a | typeof b | null, path = "", query = {}) =>
    fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/absensi${path}?${new URLSearchParams(query)}`,
      { headers: user ? { Authorization: "Bearer " + signToken(user) } : {} });
  const data = async (user: typeof admin | typeof a | typeof b, path = "", query = {}) => {
    const res = await get(user, path, query);
    assert.equal(res.status, 200);
    return await res.json() as any;
  };

  const query = { tanggal: "2026-12-03", sesi: "Subuh", status: "Hadir", halqah: "Halqah A" };
  const p1 = await data(admin, "", { ...query, limit: "100" });
  const p3 = await data(admin, "", { ...query, limit: "100", page: "3" });
  assert.equal(p1.total, 208);
  assert.equal(p1.pages, 3);
  assert.deepEqual(p1.halqahOptions, ["Halqah A", "Halqah B"]);
  assert.equal(p3.data.length, 8);
  assert.equal(p1.data.some((r: any) => p3.data.some((s: any) => s.id === r.id)), false);

  const all = await data(admin, "/export", { dari: "2026-12-03", sampai: "2026-12-03", sesi: "Subuh", status: "Hadir" });
  assert.equal(all.total, 208);
  assert.ok(!("username" in all.data[0]));
  const self = await data(a, "", query);
  assert.equal(self.total, 207);
  assert.ok(self.data.every((r: any) => r.username === a.username));
  assert.deepEqual(self.halqahOptions, []);
  assert.equal((await data(a, "/export", query)).total, 207);
  assert.equal((await data(b, "/export", query)).total, 1);
  assert.equal((await data(b, "", { tanggal: "2026-12-04", sesi: "Maghrib", status: "Izin" })).total, 1);
  assert.equal((await data(a, "/export", { halqah: "Halqah B" })).total, 0);
  assert.equal((await get(admin, "", { tanggal: "2026-02-30" })).status, 400);
  assert.equal((await get(admin, "/export", { dari: "2026-12-04", sampai: "2026-12-03" })).status, 400);
  assert.equal((await get(null, "/export")).status, 401);
});
