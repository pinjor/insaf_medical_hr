import express from "express";
import { pool } from "../db/connection.js";
import { dhakaWallClockToIso } from "../lib/attendance-time.js";
import { processRawLogsForMachine } from "../lib/biometric-processing.js";

/**
 * ZKTeco ADMS / "PUSH SDK" (iclock) endpoints.
 *
 * Configure the device: Menu → Comm. → Cloud Server Setting (ADMS)
 *   Server address = this backend's host/IP, Server port = backend port (default 3001),
 *   HTTPS off unless terminated by a proxy. The device then calls:
 *
 *   GET  /iclock/cdata?SN=..&options=all   handshake → we return the option block
 *   POST /iclock/cdata?SN=..&table=ATTLOG  attendance lines (tab separated, positional)
 *   POST /iclock/cdata?SN=..&table=OPERLOG operation log / user info lines
 *   GET  /iclock/getrequest?SN=..          polling for commands → "OK"
 *   POST /iclock/devicecmd?SN=..           command results → "OK"
 *
 * Older firmware appends ".aspx" to every path; both forms are served.
 *
 * Device registration: the device serial number (SN) must equal biometric_machines.machine_code.
 * Unknown devices are auto-registered as INACTIVE (disable with ADMS_AUTO_REGISTER=false); their
 * punches are stored but only turned into attendance once an admin activates the machine.
 */
const router = express.Router();
router.use(express.text({ type: "*/*", limit: "20mb" }));

// Settings are read per request so values from a .env file loaded after import still apply.
const autoRegister = () =>
  !["false", "0", "no"].includes(String(process.env.ADMS_AUTO_REGISTER ?? "true").toLowerCase());
/**
 * Go-live guard: punches before this date (YYYY-MM-DD, Asia/Dhaka) are stored for the record
 * but never applied to attendance. A device uploads its whole history on first connect, which
 * would otherwise rewrite past attendance / payroll.
 */
const processFrom = (): string | null => {
  const v = String(process.env.ADMS_PROCESS_FROM || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    if (v) console.warn(`[ADMS] Ignoring invalid ADMS_PROCESS_FROM=${v} (expected YYYY-MM-DD)`);
    return null;
  }
  return dhakaWallClockToIso(`${v} 00:00:00`);
};

/** Device-side time zone offset in hours sent in the handshake (Bangladesh = 6). */
const deviceTz = () => String(process.env.ADMS_TIMEZONE ?? "6");

const getParam = (obj: Record<string, unknown> | undefined, key: string): string => {
  // Query keys are case-sensitive in Express; devices are consistent but be lenient.
  const found = Object.keys(obj || {}).find((k) => k.toLowerCase() === key.toLowerCase());
  const v = found && obj ? obj[found] : undefined;
  if (Array.isArray(v)) return String(v[0] || "");
  return v == null ? "" : String(v);
};

const sendText = (res: express.Response, body: string) =>
  res.status(200).type("text/plain").send(body);

type Machine = { id: string; machine_code: string; is_active: boolean };

async function findOrRegisterMachine(sn: string, ip: string): Promise<Machine | null> {
  if (!sn) return null;
  const res = await pool.query(
    "SELECT id, machine_code, is_active FROM biometric_machines WHERE machine_code = $1 LIMIT 1",
    [sn]
  );
  if (res.rows[0]) return res.rows[0];
  if (!autoRegister()) {
    console.warn(`[ADMS] Ignoring unknown device SN=${sn} from ${ip} (ADMS_AUTO_REGISTER=false)`);
    return null;
  }
  const ins = await pool.query(
    `INSERT INTO biometric_machines
       (name, machine_code, vendor, integration_type, base_url, logs_endpoint, auth_type, is_active)
     VALUES ($1, $2, 'ZKTeco', 'adms_push', $3, '/iclock/cdata', 'none', false)
     ON CONFLICT (machine_code) DO UPDATE SET updated_at = NOW()
     RETURNING id, machine_code, is_active`,
    [`ZKTeco ${sn}`, sn, `adms://${ip || "unknown"}`]
  );
  console.log(`[ADMS] Auto-registered new device SN=${sn} from ${ip} as INACTIVE. Activate it in Biometric Integration.`);
  return ins.rows[0];
}

async function touchMachine(machineId: string) {
  await pool.query(
    "UPDATE biometric_machines SET last_sync_at = NOW(), updated_at = NOW() WHERE id = $1",
    [machineId]
  );
}

type ParsedPunch = { userId: string; punchTime: string; status: string; verify: string; raw: string };

/**
 * Parse ATTLOG lines. Standard push firmware sends positional, tab-separated fields:
 *   PIN \t YYYY-MM-DD HH:MM:SS \t Status \t Verify \t WorkCode \t Reserved \t Reserved
 * Some firmware/middleware sends key=value pairs instead ("PIN=1\tTime=...\tStatus=0").
 */
export function parseAttLog(body: string): ParsedPunch[] {
  const out: ParsedPunch[] = [];
  for (const rawLine of body.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const fields = line.split("\t").map((f) => f.trim());

    let userId = "";
    let time = "";
    let status = "";
    let verify = "";

    if (fields.some((f) => /^[A-Za-z]+=/.test(f))) {
      const kv: Record<string, string> = {};
      for (const f of fields) {
        const i = f.indexOf("=");
        if (i > 0) kv[f.slice(0, i).trim().toUpperCase()] = f.slice(i + 1).trim();
      }
      userId = kv.PIN || kv.USERID || kv.USER || "";
      time = kv.TIME || kv.CHECKTIME || kv.LOGTIME || "";
      status = kv.STATUS || kv.CHECKTYPE || "";
      verify = kv.VERIFY || "";
    } else {
      [userId = "", time = "", status = "", verify = ""] = fields;
    }

    if (!userId || !time) continue;
    const iso = dhakaWallClockToIso(time);
    if (!iso) continue;
    out.push({ userId, punchTime: iso, status, verify, raw: line });
  }
  return out;
}

/** Handshake / options: tells the device what to upload and how often. */
function handshakeResponse(sn: string): string {
  return [
    `GET OPTION FROM: ${sn}`,
    "ATTLOGStamp=None",
    "OPERLOGStamp=9999",
    "ATTPHOTOStamp=None",
    "ErrorDelay=30",
    "Delay=10",
    "TransTimes=00:00;14:05",
    "TransInterval=1",
    "TransFlag=TransData AttLog",
    `TimeZone=${deviceTz()}`,
    "Realtime=1",
    "Encrypt=None",
    "",
  ].join("\n");
}

const cdataGet: express.RequestHandler = async (req, res) => {
  const sn = getParam(req.query, "SN");
  try {
    const machine = await findOrRegisterMachine(sn, req.ip || "");
    if (machine) await touchMachine(machine.id);
    console.log(`[ADMS] Handshake from SN=${sn} (${req.ip})`);
  } catch (e) {
    console.error("[ADMS] Handshake error:", e instanceof Error ? e.message : e);
  }
  return sendText(res, handshakeResponse(sn));
};

const cdataPost: express.RequestHandler = async (req, res) => {
  const sn = getParam(req.query, "SN");
  const table = getParam(req.query, "table").toUpperCase();
  const body = typeof req.body === "string" ? req.body : "";
  try {
    const machine = await findOrRegisterMachine(sn, req.ip || "");
    if (!machine) return sendText(res, "OK");
    await touchMachine(machine.id);

    if (table !== "ATTLOG") {
      // OPERLOG, ATTPHOTO, BIODATA, USERINFO… are acknowledged but not stored.
      const count = body.split(/\r?\n/).filter((l) => l.trim()).length;
      return sendText(res, `OK: ${count}`);
    }

    const punches = parseAttLog(body);
    const cutoff = processFrom();
    let inserted = 0;
    for (const p of punches) {
      const r = await pool.query(
        `INSERT INTO biometric_raw_logs (machine_id, machine_user_id, punch_time, punch_type, external_log_id, raw_payload, processed)
         SELECT $1::uuid, $2::varchar, $3::timestamptz, $4::varchar, NULL, $5::jsonb, $6::boolean
         WHERE NOT EXISTS (
           SELECT 1 FROM biometric_raw_logs
           WHERE machine_id = $1::uuid AND machine_user_id = $2::varchar AND punch_time = $3::timestamptz
         )`,
        [
          machine.id,
          p.userId,
          p.punchTime,
          p.status || null,
          JSON.stringify({
            source: "adms",
            table,
            line: p.raw,
            verify: p.verify,
            ...(cutoff && p.punchTime < cutoff ? { skipped: "before ADMS_PROCESS_FROM" } : {}),
          }),
          // Old punches are kept but marked processed so they never touch attendance.
          !!cutoff && p.punchTime < cutoff,
        ]
      );
      inserted += r.rowCount || 0;
    }

    let processed = "";
    if (machine.is_active && inserted > 0) {
      const result = await processRawLogsForMachine(pool, machine.id, { autoMap: true });
      processed = ` processed=${result.processedRaw} unmapped=${result.unmapped}`;
    }
    console.log(
      `[ADMS] SN=${sn} ATTLOG received=${punches.length} new=${inserted}${processed}${
        machine.is_active ? "" : " (machine inactive: stored only)"
      }`
    );

    // The device only advances its upload stamp when it gets "OK: <n>".
    return sendText(res, `OK: ${punches.length}`);
  } catch (e) {
    console.error("[ADMS] cdata error:", e instanceof Error ? e.message : e);
    // Non-OK makes the device keep the records and retry later (after ErrorDelay).
    return res.status(500).type("text/plain").send("ERROR");
  }
};

const getRequest: express.RequestHandler = async (req, res) => {
  try {
    const machine = await findOrRegisterMachine(getParam(req.query, "SN"), req.ip || "");
    if (machine) await touchMachine(machine.id);
  } catch {
    // ignore
  }
  // No queued commands.
  return sendText(res, "OK");
};

const deviceCmd: express.RequestHandler = (_req, res) => sendText(res, "OK");

for (const suffix of ["", ".aspx"]) {
  router.get(`/cdata${suffix}`, cdataGet);
  router.post(`/cdata${suffix}`, cdataPost);
  router.get(`/getrequest${suffix}`, getRequest);
  router.all(`/devicecmd${suffix}`, deviceCmd);
  router.all(`/ping${suffix}`, (_req, res) => sendText(res, "OK"));
}

export default router;
