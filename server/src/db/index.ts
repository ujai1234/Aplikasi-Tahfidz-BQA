import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import fs from "fs";
import path from "path";
import * as schema from "./schema";
import { env } from "../env";

export const sqlite = new Database(env.DB_PATH);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");
sqlite.pragma("cache_size = -64000"); // 64MB cache
sqlite.pragma("synchronous = NORMAL");
sqlite.pragma("temp_store = MEMORY");

// Ensure Tahfidz tables exist on startup to prevent 500 Internal Server Error
sqlite.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    nama TEXT NOT NULL,
    role TEXT NOT NULL,
    halqah TEXT,
    email TEXT UNIQUE,
    lembaga TEXT,
    status TEXT NOT NULL DEFAULT 'Aktif',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS students (
    id TEXT PRIMARY KEY,
    nis TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    class_name TEXT NOT NULL DEFAULT '-',
    class_pesantren TEXT,
    halqah TEXT,
    tingkatan INTEGER,
    jalur TEXT DEFAULT 'Reguler',
    gender TEXT NOT NULL DEFAULT 'L',
    status TEXT NOT NULL DEFAULT 'AKTIF',
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS tahfidz_evaluations (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    session TEXT NOT NULL,
    student_id TEXT NOT NULL REFERENCES students(id),
    status TEXT NOT NULL,
    notes TEXT,
    teacher_name TEXT NOT NULL,
    juz_completed INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS absensi_ustadz (
    id TEXT PRIMARY KEY,
    tanggal TEXT NOT NULL,
    jam TEXT NOT NULL,
    username TEXT NOT NULL,
    nama TEXT NOT NULL,
    sesi TEXT NOT NULL,
    halqah TEXT,
    status TEXT NOT NULL,
    jarak_meter INTEGER,
    lokasi_validasi INTEGER NOT NULL DEFAULT 0,
    keterangan TEXT,
    is_admin_override INTEGER NOT NULL DEFAULT 0,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS tahfidz_tasmi (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    student_id TEXT NOT NULL REFERENCES students(id),
    type TEXT NOT NULL,
    score INTEGER NOT NULL,
    predicate TEXT NOT NULL,
    passed INTEGER NOT NULL,
    examiner_name TEXT,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS tahfidz_audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    username TEXT NOT NULL,
    action TEXT NOT NULL,
    detail TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    email_verified INTEGER NOT NULL DEFAULT 0,
    image TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS session (
    id TEXT PRIMARY KEY,
    expires_at INTEGER NOT NULL,
    token TEXT NOT NULL UNIQUE,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    ip_address TEXT,
    user_agent TEXT,
    user_id TEXT NOT NULL REFERENCES user(id)
  );

  CREATE TABLE IF NOT EXISTS account (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    provider_id TEXT NOT NULL,
    user_id TEXT NOT NULL REFERENCES user(id),
    access_token TEXT,
    refresh_token TEXT,
    id_token TEXT,
    access_token_expires_at INTEGER,
    refresh_token_expires_at INTEGER,
    scope TEXT,
    password TEXT,
    issuer TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS verification (
    id TEXT PRIMARY KEY,
    identifier TEXT NOT NULL,
    value TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
`);

// Historical rows are deliberately left NULL; rates are frozen on new writes.
const attendanceCols = new Set((sqlite.prepare("PRAGMA table_info(absensi_ustadz)").all() as Array<{ name: string }>).map(c => c.name));
sqlite.transaction(() => {
  for (const [column, sql] of [
    ["teacher_user_id", "ALTER TABLE absensi_ustadz ADD COLUMN teacher_user_id INTEGER"],
    ["duty_type", "ALTER TABLE absensi_ustadz ADD COLUMN duty_type TEXT"],
    ["honor_amount", "ALTER TABLE absensi_ustadz ADD COLUMN honor_amount INTEGER"],
  ]) {
    if (!attendanceCols.has(column)) sqlite.exec(sql);
  }
  sqlite.exec("CREATE UNIQUE INDEX IF NOT EXISTS attendance_teacher_date_session_idx ON absensi_ustadz (teacher_user_id, tanggal, sesi) WHERE teacher_user_id IS NOT NULL");
})();

const studentCols = sqlite.prepare("PRAGMA table_info(students)").all() as Array<{ name: string }>;
const studentColNames = new Set(studentCols.map((c) => c.name));
const studentMigrations: Array<[string, string]> = [
  ["class_pesantren", "ALTER TABLE students ADD COLUMN class_pesantren TEXT"],
  ["halqah", "ALTER TABLE students ADD COLUMN halqah TEXT"],
  ["tingkatan", "ALTER TABLE students ADD COLUMN tingkatan INTEGER"],
  ["jalur", "ALTER TABLE students ADD COLUMN jalur TEXT DEFAULT 'Reguler'"],
];
for (const [col, alterSql] of studentMigrations) {
  if (!studentColNames.has(col)) {
    sqlite.exec(alterSql);
  }
}

// Safely bridge legacy standalone Tahfidz tables (master_santri / data_santri / data_tasmi)
// into unified schema tables (students / tahfidz_evaluations / tahfidz_tasmi) if present.
try {
  const existingTables = (
    sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>
  ).map((t) => t.name);

  sqlite.exec("CREATE TABLE IF NOT EXISTS tahfidz_migrations (name TEXT PRIMARY KEY)");
  const migrated = sqlite.prepare("SELECT 1 FROM tahfidz_migrations WHERE name = ?");
  const markMigrated = sqlite.prepare("INSERT INTO tahfidz_migrations (name) VALUES (?)");

  const migrateLocalLegacy = sqlite.transaction(() => {
    if (migrated.get("local-legacy-v2")) return;
    // Case 1: Active DB itself has legacy tables (e.g. data/bqa.db)
    if (existingTables.includes("master_santri")) {
      const masterCount = (sqlite.prepare("SELECT count(*) as c FROM master_santri").get() as any)?.c ?? 0;
      if (masterCount > 0) {
        sqlite.exec(`
          INSERT OR IGNORE INTO students (id, nis, name, class_name, class_pesantren, halqah, tingkatan, jalur, gender, status, created_at)
          SELECT CAST(id AS TEXT), nis, nama, coalesce(halqah, '-'), halqah, halqah, coalesce(tingkatan, 1), coalesce(jalur, 'Reguler'),
                 case when jenis_kelamin in ('Perempuan', 'P') then 'P' else 'L' end,
                 case when status_aktif = 1 or status_aktif = 'AKTIF' then 'AKTIF' else 'NONAKTIF' end,
                 strftime('%s', 'now')
          FROM master_santri;
        `);
      }
    }

    if (existingTables.includes("data_santri")) {
      const dataSantriCount = (sqlite.prepare("SELECT count(*) as c FROM data_santri").get() as any)?.c ?? 0;
      if (dataSantriCount > 0 && existingTables.includes("master_santri")) {
        sqlite.exec(`
          INSERT OR IGNORE INTO tahfidz_evaluations (id, date, session, student_id, status, notes, teacher_name, juz_completed, created_at)
          SELECT CAST(data_santri.id AS TEXT), data_santri.tanggal, data_santri.sesi, students.id, data_santri.status_capaian, data_santri.penyebab, coalesce(data_santri.created_by, 'Ustadz'), coalesce(data_santri.juz_completed, 0), strftime('%s', 'now')
          FROM data_santri
           JOIN master_santri ON master_santri.id = data_santri.santri_id
           JOIN students ON students.nis = master_santri.nis
           WHERE NOT EXISTS (SELECT 1 FROM tahfidz_evaluations e
             WHERE e.student_id = students.id AND e.date = data_santri.tanggal AND e.session = data_santri.sesi);
        `);
      }
    }

    if (existingTables.includes("data_tasmi")) {
      const dataTasmiCount = (sqlite.prepare("SELECT count(*) as c FROM data_tasmi").get() as any)?.c ?? 0;
      if (dataTasmiCount > 0 && existingTables.includes("master_santri")) {
        sqlite.exec(`
          INSERT OR IGNORE INTO tahfidz_tasmi (id, date, student_id, type, score, predicate, passed, examiner_name, created_at)
          SELECT CAST(data_tasmi.id AS TEXT), tanggal, students.id, jenis_tasmi, nilai, predikat, case when status_kelulusan in (1, 'Lulus') then 1 else 0 end, penguji, strftime('%s', 'now')
          FROM data_tasmi
           JOIN master_santri ON master_santri.id = data_tasmi.santri_id
           JOIN students ON students.nis = master_santri.nis;
        `);
      }
    }

    markMigrated.run("local-legacy-v2");
  });
  if (existingTables.includes("master_santri")) migrateLocalLegacy();

  // Case 2: Active DB is unified HRIS-BQA, but standalone data/bqa.db exists with evaluation history
  const candidateBqaPaths = [
    path.resolve(process.cwd(), "data/bqa.db"),
    path.resolve(__dirname, "../../data/bqa.db"),
    path.resolve(__dirname, "../data/bqa.db"),
  ];
  const bqaDbPath = candidateBqaPaths.find((p) => fs.existsSync(p));

  if (bqaDbPath && !existingTables.includes("data_santri") && !migrated.get("external-legacy-v2")) {
    const bqaDb = new Database(bqaDbPath, { readonly: true });
    try {
      const bqaTables = (bqaDb.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as any[]).map(
        (t) => t.name
      );

      if (bqaTables.includes("data_santri") && bqaTables.includes("master_santri")) {
        const legacyEvaluasi = bqaDb.prepare(`
          SELECT evaluation.*, student.nis AS legacy_nis
          FROM data_santri evaluation
          LEFT JOIN master_santri student ON student.id = evaluation.santri_id
        `).all() as any[];
        const checkEvalStmt = sqlite.prepare(
          "SELECT id FROM tahfidz_evaluations WHERE student_id = ? AND date = ? AND session = ?"
        );
        const insertEvalStmt = sqlite.prepare(
          "INSERT OR IGNORE INTO tahfidz_evaluations (id, date, session, student_id, status, notes, teacher_name, juz_completed, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
        );
        const findStudentStmt = sqlite.prepare("SELECT id FROM students WHERE nis = ?");

        let skipped = 0;
        const migrateExternalLegacy = sqlite.transaction(() => {
          for (const row of legacyEvaluasi) {
            const student = findStudentStmt.get(row.legacy_nis ?? null) as any;
            if (!student) {
              skipped++;
              continue;
            }

            const exists = checkEvalStmt.get(student.id, row.tanggal, row.sesi);
            if (!exists) {
              const evalId = `BQA-EVAL-${row.id}`;
              const createdAtSec =
                Math.floor(new Date(row.created_at || row.tanggal).getTime() / 1000) ||
                Math.floor(Date.now() / 1000);
              insertEvalStmt.run(
                evalId,
                row.tanggal,
                row.sesi,
                student.id,
                row.status_capaian,
                row.penyebab || row.catatan || "",
                row.created_by || "Ustadz",
                row.juz_completed || 0,
                createdAtSec
              );
            }
          }
          markMigrated.run("external-legacy-v2");
        });
        migrateExternalLegacy();
        if (skipped) console.warn(`${skipped} evaluasi lama tidak memiliki kecocokan NIS`);
      }
    } finally {
      bqaDb.close();
    }
  }
} catch (syncErr) {
  console.warn("Legacy table bridge warning:", syncErr);
}

export const db = drizzle(sqlite, { schema });
export { schema };
