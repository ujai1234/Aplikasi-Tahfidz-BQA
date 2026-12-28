import { db, sqlite } from "./index";
import { settings, users } from "./schema";
import { hashPassword } from "../lib/auth";
import { SETTING_DEFAULTS } from "../lib/settings";
import { wibParts } from "../lib/wib";

// Startup may run concurrently. Never replace users or settings on an existing installation.
const initialize = sqlite.transaction(() => {
  if (db.select({ id: users.id }).from(users).limit(1).get()) return false;

  const password = process.env.SEED_ADMIN_PASSWORD;
  const username = process.env.SEED_ADMIN_USERNAME?.trim() || "admin";
  if (!password || password.length < 12) {
    throw new Error("SEED_ADMIN_PASSWORD wajib diisi dengan minimal 12 karakter");
  }

  const timestamp = wibParts().timestamp;
  for (const [key, value] of Object.entries(SETTING_DEFAULTS)) {
    db.insert(settings).values({ key, value, updatedAt: timestamp }).onConflictDoNothing().run();
  }
  db.insert(users).values({
    username,
    email: username.includes("@") ? username : null,
    passwordHash: hashPassword(password),
    nama: "Administrator",
    role: "Admin",
    lembaga: "Baitul Qur'an Al Ikhwan",
    status: "Aktif",
    createdAt: timestamp,
    updatedAt: timestamp,
  }).run();
  return true;
});

console.log(initialize.immediate() ? "Admin awal dibuat." : "Pengguna sudah tersedia.");
