import express from "express";
import { pool } from "../db/connection.js";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { requireAdmin } from "../middleware/authorize.js";
import { decryptSecret, encryptSecret } from "../services/secrets.js";
import { aggregatePunchForAttendance } from "../lib/attendance-time.js";
import { getWorkHoursSettings, upsertAttendanceFromPunches } from "../lib/attendance-shift.js";

const router = express.Router();

type MachineLog = {
  externalLogId: string | null;
  machineUserId: string;
  punchTime: string;
  punchType: string | null;
  rawPayload: any;
};

const asIso = (value: any): string | null => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

const normalizeLogs = (payload: any): MachineLog[] => {
  const candidates = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.data)
    ? payload.data
    : Array.isArray(payload?.logs)
    ? payload.logs
    : [];

  return candidates
    .map((entry: any): MachineLog | null => {
      const machineUserId =
        String(
          entry.machine_user_id ??
            entry.user_id ??
            entry.employee_id ??
            entry.uid ??
            ""
        ).trim();
      const punchTime =
        asIso(entry.punch_time ?? entry.timestamp ?? entry.time ?? entry.event_time) ?? "";
      if (!machineUserId || !punchTime) return null;

      return {
        externalLogId: entry.id ? String(entry.id) : null,
        machineUserId,
        punchTime,
        punchType: entry.punch_type ? String(entry.punch_type).toLowerCase() : null,
        rawPayload: entry,
      };
    })
    .filter((item: MachineLog | null): item is MachineLog => item !== null);
};

const buildHeaders = (machine: any): Record<string, string> => {
  const authToken = decryptSecret(machine.auth_token);
  const authPassword = decryptSecret(machine.auth_password);

  if (machine.auth_type === "bearer" && authToken) {
    return { Authorization: `Bearer ${authToken}` };
  }

  if (machine.auth_type === "basic" && machine.auth_username && authPassword) {
    const encoded = Buffer.from(
      `${machine.auth_username}:${authPassword}`
    ).toString("base64");
    return { Authorization: `Basic ${encoded}` };
  }

  return {};
};

const getMachineById = async (machineId: string) => {
  const result = await pool.query("SELECT * FROM biometric_machines WHERE id = $1", [machineId]);
  return result.rows[0] || null;
};

const getParamAsString = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0] || "";
  return value || "";
};

const fetchWithTimeout = async (
  url: string,
  options: RequestInit,
  timeoutMs: number
) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
};

const fetchWithRetry = async (
  url: string,
  options: RequestInit,
  retries = 2,
  timeoutMs = 10000,
  backoffMs = 1000
) => {
  let lastError: any;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetchWithTimeout(url, options, timeoutMs);
      if (!response.ok && response.status >= 500 && attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, backoffMs * (attempt + 1)));
        continue;
      }
      return response;
    } catch (error: any) {
      lastError = error;
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, backoffMs * (attempt + 1)));
      }
    }
  }
  throw lastError || new Error("Request failed");
};

router.get("/machines", authenticate, requireAdmin, async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, machine_code, vendor, integration_type, base_url, logs_endpoint, auth_type,
              is_active, last_sync_at, created_at, updated_at
       FROM biometric_machines
       ORDER BY created_at DESC`
    );
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message || "Failed to load machines" });
  }
});

router.post("/machines", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const {
      name,
      machine_code,
      vendor,
      integration_type,
      base_url,
      logs_endpoint,
      auth_type,
      auth_username,
      auth_password,
      auth_token,
      is_active,
    } = req.body;

    if (!name || !machine_code || !vendor || !base_url) {
      return res.status(400).json({ error: "name, machine_code, vendor, base_url are required" });
    }

    const result = await pool.query(
      `INSERT INTO biometric_machines
       (name, machine_code, vendor, integration_type, base_url, logs_endpoint, auth_type,
        auth_username, auth_password, auth_token, is_active, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       RETURNING id, name, machine_code, vendor, integration_type, base_url, logs_endpoint, auth_type,
                 is_active, last_sync_at, created_at, updated_at`,
      [
        name,
        machine_code,
        vendor,
        integration_type || "pull_api",
        base_url,
        logs_endpoint || "/logs",
        auth_type || "none",
        auth_username || null,
        auth_password ? encryptSecret(String(auth_password)) : null,
        auth_token ? encryptSecret(String(auth_token)) : null,
        typeof is_active === "boolean" ? is_active : true,
        req.userId,
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: error.message || "Failed to create machine" });
  }
});

router.put("/machines/:id", authenticate, requireAdmin, async (req, res) => {
  try {
    const machineId = getParamAsString(req.params.id);
    const {
      name,
      machine_code,
      vendor,
      integration_type,
      base_url,
      logs_endpoint,
      auth_type,
      auth_username,
      auth_password,
      auth_token,
      is_active,
    } = req.body;

    const result = await pool.query(
      `UPDATE biometric_machines
       SET name = COALESCE($1, name),
           machine_code = COALESCE($2, machine_code),
           vendor = COALESCE($3, vendor),
           integration_type = COALESCE($4, integration_type),
           base_url = COALESCE($5, base_url),
           logs_endpoint = COALESCE($6, logs_endpoint),
           auth_type = COALESCE($7, auth_type),
           auth_username = $8,
           auth_password = $9,
           auth_token = $10,
           is_active = COALESCE($11, is_active),
           updated_at = NOW()
       WHERE id = $12
       RETURNING id, name, machine_code, vendor, integration_type, base_url, logs_endpoint, auth_type,
                 is_active, last_sync_at, created_at, updated_at`,
      [
        name,
        machine_code,
        vendor,
        integration_type,
        base_url,
        logs_endpoint,
        auth_type,
        auth_username || null,
        auth_password ? encryptSecret(String(auth_password)) : null,
        auth_token ? encryptSecret(String(auth_token)) : null,
        typeof is_active === "boolean" ? is_active : null,
        machineId,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Machine not found" });
    }
    res.json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: error.message || "Failed to update machine" });
  }
});

router.post("/machines/:id/test", authenticate, requireAdmin, async (req, res) => {
  try {
    const machine = await getMachineById(getParamAsString(req.params.id));
    if (!machine) {
      return res.status(404).json({ error: "Machine not found" });
    }

    const testUrl = new URL(machine.logs_endpoint || "/logs", machine.base_url).toString();
    const response = await fetchWithRetry(testUrl, {
      method: "GET",
      headers: buildHeaders(machine),
    }, 0, 8000);

    if (!response.ok) {
      return res.status(400).json({
        status: "failed",
        message: `Machine responded with HTTP ${response.status}`,
      });
    }

    res.json({ status: "ok", message: "Machine connection test passed", url: testUrl });
  } catch (error: any) {
    res.status(500).json({ status: "failed", error: error.message || "Machine test failed" });
  }
});

router.post("/machines/:id/sync", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  let syncRunId: string | null = null;
  let lockAcquired = false;
  try {
    const machineId = getParamAsString(req.params.id);
    const lockResult = await client.query(
      "SELECT pg_try_advisory_lock(hashtext($1)) AS locked",
      [machineId]
    );
    lockAcquired = !!lockResult.rows[0]?.locked;
    if (!lockAcquired) {
      return res.status(409).json({ error: "Sync already running for this machine" });
    }

    const machine = await getMachineById(machineId);
    if (!machine) {
      return res.status(404).json({ error: "Machine not found" });
    }

    await client.query("BEGIN");
    const syncRun = await client.query(
      `INSERT INTO biometric_sync_runs (machine_id, status, triggered_by)
       VALUES ($1, 'running', $2)
       RETURNING id`,
      [machine.id, req.userId]
    );
    syncRunId = syncRun.rows[0].id;
    await client.query("COMMIT");

    const logsUrl = new URL(machine.logs_endpoint || "/logs", machine.base_url).toString();
    const response = await fetchWithRetry(logsUrl, {
      method: "GET",
      headers: buildHeaders(machine),
    }, 2, 10000, 1200);
    if (!response.ok) {
      throw new Error(`Machine responded with HTTP ${response.status}`);
    }
    const payload = await response.json();
    const logs = normalizeLogs(payload);

    let insertedCount = 0;
    for (const log of logs) {
      const insertResult = await pool.query(
        `INSERT INTO biometric_raw_logs
         (machine_id, machine_user_id, punch_time, punch_type, external_log_id, raw_payload)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (machine_id, external_log_id) DO NOTHING`,
        [
          machine.id,
          log.machineUserId,
          log.punchTime,
          log.punchType,
          log.externalLogId,
          JSON.stringify(log.rawPayload),
        ]
      );
      insertedCount += insertResult.rowCount || 0;
    }

    await pool.query(
      `UPDATE biometric_machines
       SET last_sync_at = NOW(), updated_at = NOW()
       WHERE id = $1`,
      [machine.id]
    );

    await pool.query(
      `UPDATE biometric_sync_runs
       SET status = 'success',
           completed_at = NOW(),
           records_fetched = $1,
           records_inserted = $2
       WHERE id = $3`,
      [logs.length, insertedCount, syncRunId]
    );

    res.json({
      status: "success",
      machineId: machine.id,
      recordsFetched: logs.length,
      recordsInserted: insertedCount,
    });
  } catch (error: any) {
    if (syncRunId) {
      await pool.query(
        `UPDATE biometric_sync_runs
         SET status = 'failed',
             completed_at = NOW(),
             error_message = $1
         WHERE id = $2`,
        [error.message || "Sync failed", syncRunId]
      );
    }
    res.status(500).json({ error: error.message || "Sync failed" });
  } finally {
    if (lockAcquired) {
      try {
        await client.query("SELECT pg_advisory_unlock(hashtext($1))", [getParamAsString(req.params.id)]);
      } catch {
        // Ignore unlock errors.
      }
    }
    client.release();
  }
});

router.get("/machines/:id/sync-runs", authenticate, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, status, started_at, completed_at, records_fetched, records_inserted, error_message
       FROM biometric_sync_runs
       WHERE machine_id = $1
       ORDER BY started_at DESC
       LIMIT 50`,
      [getParamAsString(req.params.id)]
    );
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message || "Failed to load sync runs" });
  }
});

// Sync and process raw logs for all active machines
router.post("/sync-all", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { rows: machines } = await pool.query(
      `SELECT * FROM biometric_machines WHERE is_active = true ORDER BY created_at ASC`
    );

    if (machines.length === 0) {
      return res.json({ totalMachines: 0, results: [] });
    }

    const results: any[] = [];

    for (const machine of machines) {
      const machineResult: any = { machineId: machine.id, name: machine.name };
      try {
        // Pull logs (same logic as /machines/:id/sync)
        const logsUrl = new URL(machine.logs_endpoint || "/logs", machine.base_url).toString();
        const response = await fetchWithRetry(
          logsUrl,
          { method: "GET", headers: buildHeaders(machine) },
          2,
          10000,
          1200
        );
        if (!response.ok) {
          throw new Error(`Machine responded with HTTP ${response.status}`);
        }
        const payload = await response.json();
        const logs = normalizeLogs(payload);

        let insertedCount = 0;
        for (const log of logs) {
          const insertResult = await pool.query(
            `INSERT INTO biometric_raw_logs
             (machine_id, machine_user_id, punch_time, punch_type, external_log_id, raw_payload)
             VALUES ($1,$2,$3,$4,$5,$6)
             ON CONFLICT (machine_id, external_log_id) DO NOTHING`,
            [
              machine.id,
              log.machineUserId,
              log.punchTime,
              log.punchType,
              log.externalLogId,
              JSON.stringify(log.rawPayload),
            ]
          );
          insertedCount += insertResult.rowCount || 0;
        }

        await pool.query(
          `UPDATE biometric_machines
           SET last_sync_at = NOW(), updated_at = NOW()
           WHERE id = $1`,
          [machine.id]
        );

        machineResult.fetched = logs.length;
        machineResult.inserted = insertedCount;

        // Process raw into attendance (same core as /machines/:id/process-raw)
        const rawRes = await pool.query(
          `SELECT id, machine_user_id, punch_time
           FROM biometric_raw_logs
           WHERE machine_id = $1 AND processed = false
           ORDER BY punch_time ASC
           LIMIT 5000`,
          [machine.id]
        );
        const raw = rawRes.rows;

        if (raw.length > 0) {
          const userIds = Array.from(new Set(raw.map((r: any) => r.machine_user_id)));
          const mapRes = await pool.query(
            `SELECT machine_user_id, employee_id
             FROM biometric_employee_mappings
             WHERE machine_id = $1 AND is_active = true AND machine_user_id = ANY($2::text[])`,
            [machine.id, userIds]
          );
          const idMap = new Map<string, string>();
          for (const m of mapRes.rows) idMap.set(String(m.machine_user_id), String(m.employee_id));

          type Agg = { employee_id: string; date: string; min: string; max: string };
          const aggregates = new Map<string, Agg>();
          for (const r of raw) {
            const emp = idMap.get(String(r.machine_user_id));
            if (!emp) continue;
            const { date, iso } = aggregatePunchForAttendance(r.punch_time);
            const key = `${emp}|${date}`;
            const cur = aggregates.get(key) || { employee_id: emp, date, min: iso, max: iso };
            if (iso < cur.min) cur.min = iso;
            if (iso > cur.max) cur.max = iso;
            aggregates.set(key, cur);
          }

          const workHours = await getWorkHoursSettings(pool);
          let upserts = 0;
          for (const agg of aggregates.values()) {
            await upsertAttendanceFromPunches(pool, agg, workHours);
            upserts += 1;
          }

          const ids = raw.map((r: any) => r.id);
          await pool.query(`UPDATE biometric_raw_logs SET processed = true WHERE id = ANY($1::uuid[])`, [ids]);

          machineResult.processedRaw = raw.length;
          machineResult.attendanceUpserts = upserts;
        } else {
          machineResult.processedRaw = 0;
          machineResult.attendanceUpserts = 0;
        }

        machineResult.status = "success";
      } catch (err: any) {
        machineResult.status = "failed";
        machineResult.error = err?.message || "Sync/process failed";
      }
      results.push(machineResult);
    }

    res.json({ totalMachines: machines.length, results });
  } catch (error: any) {
    res.status(500).json({ error: error.message || "Failed to sync all machines" });
  }
});

router.get("/machines/:id/raw-logs", authenticate, requireAdmin, async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit || 100), 500);
    const result = await pool.query(
      `SELECT id, machine_user_id, punch_time, punch_type, external_log_id, processed, created_at
       FROM biometric_raw_logs
       WHERE machine_id = $1
       ORDER BY punch_time DESC
       LIMIT $2`,
      [getParamAsString(req.params.id), limit]
    );
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message || "Failed to load raw logs" });
  }
});

router.get("/mappings", authenticate, requireAdmin, async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT bem.id, bem.machine_id, bm.name as machine_name, bem.employee_id,
              e.full_name as employee_name, e.employee_code, bem.machine_user_id, bem.machine_user_name,
              bem.is_active, bem.created_at, bem.updated_at
       FROM biometric_employee_mappings bem
       JOIN biometric_machines bm ON bm.id = bem.machine_id
       JOIN employees e ON e.id = bem.employee_id
       ORDER BY bem.created_at DESC`
    );
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message || "Failed to load mappings" });
  }
});

router.post("/mappings", authenticate, requireAdmin, async (req, res) => {
  try {
    const { machine_id, employee_id, machine_user_id, machine_user_name, is_active } = req.body;
    if (!machine_id || !employee_id || !machine_user_id) {
      return res
        .status(400)
        .json({ error: "machine_id, employee_id, machine_user_id are required" });
    }

    const result = await pool.query(
      `INSERT INTO biometric_employee_mappings
       (machine_id, employee_id, machine_user_id, machine_user_name, is_active)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [machine_id, employee_id, machine_user_id, machine_user_name || null, is_active ?? true]
    );
    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    res.status(500).json({ error: error.message || "Failed to create mapping" });
  }
});

router.delete("/mappings/:id", authenticate, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      "DELETE FROM biometric_employee_mappings WHERE id = $1 RETURNING id",
      [getParamAsString(req.params.id)]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Mapping not found" });
    }
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message || "Failed to delete mapping" });
  }
});

// Process raw logs to attendance for a machine
router.post("/machines/:id/process-raw", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    const machineId = getParamAsString(req.params.id);
    await client.query("BEGIN");

    const rawRes = await client.query(
      `SELECT id, machine_user_id, punch_time
       FROM biometric_raw_logs
       WHERE machine_id = $1 AND processed = false
       ORDER BY punch_time ASC
       LIMIT 5000`,
      [machineId]
    );
    const raw = rawRes.rows;
    if (raw.length === 0) {
      await client.query("COMMIT");
      return res.json({ processed_raw: 0, attendance_upserts: 0 });
    }

    const userIds = Array.from(new Set(raw.map((r: any) => r.machine_user_id)));
    const mapRes = await client.query(
      `SELECT machine_user_id, employee_id
       FROM biometric_employee_mappings
       WHERE machine_id = $1 AND is_active = true AND machine_user_id = ANY($2::text[])`,
      [machineId, userIds]
    );
    const idMap = new Map<string, string>();
    for (const m of mapRes.rows) idMap.set(String(m.machine_user_id), String(m.employee_id));

    type Agg = { employee_id: string; date: string; min: string; max: string };
    const aggregates = new Map<string, Agg>();
    for (const r of raw) {
      const emp = idMap.get(String(r.machine_user_id));
      if (!emp) continue;
      const { date, iso } = aggregatePunchForAttendance(r.punch_time);
      const key = `${emp}|${date}`;
      const cur = aggregates.get(key) || { employee_id: emp, date, min: iso, max: iso };
      if (iso < cur.min) cur.min = iso;
      if (iso > cur.max) cur.max = iso;
      aggregates.set(key, cur);
    }

    const workHours = await getWorkHoursSettings(client);
    let upserts = 0;
    for (const agg of aggregates.values()) {
      await upsertAttendanceFromPunches(client, agg, workHours);
      upserts += 1;
    }

    const ids = raw.map((r: any) => r.id);
    await client.query(`UPDATE biometric_raw_logs SET processed = true WHERE id = ANY($1::uuid[])`, [ids]);

    await client.query("COMMIT");
    res.json({ processed_raw: raw.length, attendance_upserts: upserts });
  } catch (error: any) {
    await client.query("ROLLBACK");
    res.status(500).json({ error: error.message || "Failed to process raw logs" });
  } finally {
    client.release();
  }
});

export default router;
