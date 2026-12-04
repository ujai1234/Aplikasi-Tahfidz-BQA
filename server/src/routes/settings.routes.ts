// @ts-nocheck
import { Router } from "express";
import { z } from "zod";
import { getSettings, SETTING_DEFAULTS, SETTING_KEYS, setSetting } from "../lib/settings";
import { writeAudit } from "../lib/audit";
import { requireAdmin, requireAuth } from "../middleware/auth";
import { validateBody } from "../middleware/validate";

export const settingsRouter = Router();

const updateSchema = z.object({
  values: z.record(z.string().min(1), z.string().min(1)),
});

settingsRouter.get("/", requireAuth, (req, res) => {
  res.json({ settings: getSettings(), keys: SETTING_KEYS });
});

settingsRouter.put("/", ...requireAdmin, validateBody(updateSchema), (req, res) => {
  const { values } = req.body as z.infer<typeof updateSchema>;

  const allowed = Object.fromEntries(Object.entries(values).filter(([key]) => SETTING_KEYS.includes(key)));
  const merged = { ...getSettings(), ...allowed };
  if (Object.keys(allowed).some(key => key.startsWith("presensi_"))) {
    const windows = ["subuh", "maghrib", "jumat"].map(sesi =>
      [merged[`presensi_${sesi}_mulai`], merged[`presensi_${sesi}_selesai`]]);
    if (windows.some(([start, end]) =>
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(start) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(end) || start >= end) ||
      windows[0][1] >= windows[1][0]) {
      return res.status(400).json({ error: "Jam presensi harus valid dan tidak tumpang tindih" });
    }
  }
  const changed: string[] = [];
  for (const [key, value] of Object.entries(values)) {
    if (!SETTING_KEYS.includes(key)) continue;
    setSetting(key, value);
    changed.push(key);
  }

  if (changed.length === 0) {
    res.status(400).json({ error: "Tidak ada key pengaturan yang valid", validKeys: SETTING_KEYS });
    return;
  }

  writeAudit(req.user!, "settings.update", `Mengubah: ${changed.join(", ")}`);
  res.json({ settings: getSettings(), changed });
});
