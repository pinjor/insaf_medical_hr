import express from "express";
import { pool } from "../db/connection.js";
import { dhakaWallClockToIso } from "../lib/attendance-time.js";

// Router to handle ZKTeco ADMS-compatible endpoints (/iclock/*)
// Devices usually send plain text bodies; use text parser only for this router.
const router = express.Router();
router.use(express.text({ type: "*/*", limit: "5mb" }));

const getParam = (obj: any, key: string): string => {
  const v = obj?.[key];
  if (Array.isArray(v)) return String(v[0] || "");
  return v == null ? "" : String(v);
};

// Helper: find machine by serial/machine_code (SN)
async function findMachineBySN(sn: string) {
  if (!sn) return null;
  const res = await pool.query(
    "SELECT id, machine_code FROM biometric_machines WHERE machine_code = $1 LIMIT 1",
    [sn]
  );
  return res.rows[0] || null;
}

// GET /iclock/getrequest - device heartbeat/polling
router.get("/getrequest", async (req, res) => {
  try {
    const sn = getParam(req.query, "SN");
    const machine = await findMachineBySN(sn);
    if (!machine) {
      // Unknown device; still respond to keep device happy
      return res.status(200).type("text/plain").send("OK");
    }
    // Optionally record heartbeat
    await pool.query(
      "UPDATE biometric_machines SET last_sync_at = NOW(), updated_at = NOW() WHERE id = $1",
      [machine.id]
    );
    // Minimal ADMS reply; device expects plaintext
    return res.status(200).type("text/plain").send("OK");
  } catch {
    return res.status(200).type("text/plain").send("OK");
  }
});

// POST/GET /iclock/cdata - device pushes attendance lines
router.all("/cdata", async (req, res) => {
  try {
    const sn = getParam(req.query, "SN");
    const table = getParam(req.query, "table");
    const machine = await findMachineBySN(sn);
    if (!machine) {
      // Accept but do nothing
      return res.status(200).type("text/plain").send("OK");
    }

    const bodyText = typeof req.body === "string" ? req.body : "";
    const lines = bodyText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

    // Expected formats include:
    // "PIN=1\tTime=2024-01-01 09:00:00\tVerify=1\tStatus=0"
    // "USERID=1\tCHECKTIME=2024-01-01 09:00:00\tCHECKTYPE=0"
    type Parsed = { userId: string; punchTime: string; punchType?: string; raw: string };
    const parsed: Parsed[] = [];
    for (const line of lines) {
      const parts = Object.fromEntries(
        line.split(/\t|,/).map((kv) => {
          const [k, ...rest] = kv.split("=");
          return [String(k || "").trim().toUpperCase(), String(rest.join("=") || "").trim()];
        })
      );
      const userId =
        parts.PIN || parts.USERID || parts.USER || parts.EMP || parts.ID || "";
      const time =
        parts.TIME || parts.CHECKTIME || parts.LOGTIME || parts.DATE || "";
      const type = parts.STATUS || parts.CHECKTYPE || parts.VERIFY || parts.TYPE || "";
      if (!userId || !time) continue;
      const punchIso = dhakaWallClockToIso(time);
      if (!punchIso) continue;
      parsed.push({ userId: String(userId), punchTime: punchIso, punchType: String(type || ""), raw: line });
    }

    // Insert raw logs; de-duplicate by machine_id + user + punch_time
    for (const p of parsed) {
      await pool.query(
        `INSERT INTO biometric_raw_logs (machine_id, machine_user_id, punch_time, punch_type, external_log_id, raw_payload)
         SELECT $1, $2, $3, $4, NULL, $5::jsonb
         WHERE NOT EXISTS (
           SELECT 1 FROM biometric_raw_logs 
           WHERE machine_id = $1 AND machine_user_id = $2 AND punch_time = $3
         )`,
        [machine.id, p.userId, p.punchTime, p.punchType || null, JSON.stringify({ line: p.raw, table })]
      );
    }

    return res.status(200).type("text/plain").send("OK");
  } catch (e) {
    // Always reply OK to avoid device retry storms
    return res.status(200).type("text/plain").send("OK");
  }
});

// Optional device command pull (not used; stubbed OK)
router.get("/devicecmd", (_req, res) => {
  return res.status(200).type("text/plain").send("");
});

export default router;

