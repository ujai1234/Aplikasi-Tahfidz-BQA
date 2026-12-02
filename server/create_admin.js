const Database = require("better-sqlite3");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");

const db = new Database("../../HRIS-BQA/sqlite.db");
const password = process.env.ADMIN_PASSWORD;
if (!password || password.length < 12) {
  throw new Error("ADMIN_PASSWORD wajib diisi dengan minimal 12 karakter");
}
const pass = bcrypt.hashSync(password, 10);
const now = Date.now().toString();

db.prepare(`
  INSERT INTO users (username, password_hash, nama, role, email, lembaga, status, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`).run(
  "admin@tahfidz.com",
  pass,
  "Administrator Tahfidz",
  "Admin",
  "admin@tahfidz.com",
  "Baitul Qur'an Al Ikhwan",
  "Aktif",
  now,
  now
);

console.log("Admin user created: admin@tahfidz.com");
