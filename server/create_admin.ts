import { db } from "./src/db";
import { users } from "./src/db/schema";
import { hashPassword } from "./src/lib/auth";

const password = process.env.ADMIN_PASSWORD;
if (!password || password.length < 12) {
  throw new Error("ADMIN_PASSWORD wajib diisi dengan minimal 12 karakter");
}
const pass = hashPassword(password);
const now = Date.now().toString();

db.insert(users).values({
  username: "admin@tahfidz.com",
  passwordHash: pass,
  nama: "Administrator Tahfidz",
  role: "Admin",
  email: "admin@tahfidz.com",
  lembaga: "Baitul Qur'an Al Ikhwan",
  status: "Aktif",
  createdAt: now,
  updatedAt: now,
}).run();

console.log("Admin user created: admin@tahfidz.com");
