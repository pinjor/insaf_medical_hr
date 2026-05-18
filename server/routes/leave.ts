import express from "express";
import { pool } from "../db/connection.js";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { requireLeaveApprovalPermission, requireAdmin } from "../middleware/authorize.js";
import { auditService, getRequestMetadata } from "../services/audit.js";
import { notificationService } from "./notifications.js";

const router = express.Router();

const devLog = (...args: any[]) => {
  if (process.env.NODE_ENV !== "production") console.log(...args);
};
const getParamAsString = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0] || "";
  return value || "";
};

/** Policy JSON from `settings` row `key = 'leave'` (see Settings UI). */
type LeavePolicyValue = {
  annualLeaveDays?: number;
  sickLeaveDays?: number;
  personalLeaveDays?: number;
  maxCarryForward?: number;
  multiLevelApproval?: boolean;
};

function policyTotalDaysForLeaveType(
  leaveTypeName: string,
  policy: LeavePolicyValue | null,
  fallbackMaxDays: number
): number {
  const fallback = Number.isFinite(fallbackMaxDays) ? Math.max(0, fallbackMaxDays) : 0;
  if (!leaveTypeName) return fallback;
  const n = leaveTypeName.toLowerCase();
  const pick = (v: unknown): number | null => {
    if (typeof v === "number" && Number.isFinite(v)) return Math.max(0, v);
    return null;
  };
  if (n.includes("annual")) {
    return pick(policy?.annualLeaveDays) ?? fallback;
  }
  if (n.includes("sick")) {
    return pick(policy?.sickLeaveDays) ?? fallback;
  }
  if (n.includes("personal") || n.includes("casual")) {
    return pick(policy?.personalLeaveDays) ?? fallback;
  }
  return fallback;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Only real UUIDs can be used in DB queries; `"me"` or bad params must not hit uuid columns. */
function normalizeBalanceEmployeeId(employeeId: string | null | undefined): string | null {
  if (employeeId == null || employeeId === "") return null;
  if (employeeId === "me") return null;
  return UUID_RE.test(String(employeeId).trim()) ? String(employeeId).trim() : null;
}

/** One row per leave type: totals from Settings → Leave; used/remaining from DB when `employeeId` is set. */
async function buildLeaveBalanceRows(employeeId: string | null, year: number): Promise<Record<string, unknown>[]> {
  const empId = normalizeBalanceEmployeeId(employeeId);

  const [policyResult, typesResult, balancesResult] = await Promise.all([
    pool.query("SELECT value FROM settings WHERE key = 'leave'"),
    pool.query("SELECT * FROM leave_types ORDER BY name ASC"),
    empId
      ? pool.query(
          `SELECT lb.*, lt.name AS leave_type_name, lt.max_days AS leave_type_max_days
           FROM leave_balances lb
           JOIN leave_types lt ON lb.leave_type_id = lt.id
           WHERE lb.employee_id = $1 AND lb.year = $2`,
          [empId, year]
        )
      : Promise.resolve({ rows: [] as Record<string, unknown>[] }),
  ]);

  const leavePolicy = (policyResult.rows[0]?.value ?? null) as LeavePolicyValue | null;
  const balanceByTypeId = new Map(balancesResult.rows.map((r: any) => [r.leave_type_id, r]));
  const empIdForSynthetic = empId ?? "";

  return typesResult.rows.map((lt: Record<string, unknown>) => {
    const existing = balanceByTypeId.get(lt.id) as Record<string, unknown> | undefined;
    const fallbackMax = Number(lt.max_days) || 0;
    const policyTotal = policyTotalDaysForLeaveType(String(lt.name), leavePolicy, fallbackMax);
    const used = existing ? Number(existing.used_days) || 0 : 0;
    const remaining = Math.max(0, policyTotal - used);

    if (existing) {
      return {
        ...existing,
        leave_type_name: lt.name,
        total_days: policyTotal,
        remaining_days: remaining,
      };
    }

    return {
      id: `synthetic-${lt.id}`,
      employee_id: empIdForSynthetic,
      leave_type_id: lt.id,
      total_days: policyTotal,
      used_days: 0,
      remaining_days: remaining,
      opening_balance: policyTotal,
      year,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      leave_type_name: lt.name,
    };
  });
}

// Get leave types
router.get("/types", authenticate, async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM leave_types ORDER BY name ASC");
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create leave type (Admin only)
router.post("/types", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { name, max_days, carry_forward, max_carry_forward } = req.body;

    if (!name || max_days === undefined) {
      return res.status(400).json({ error: "Name and max_days are required" });
    }

    // Check for duplicate
    const duplicateCheck = await pool.query("SELECT id FROM leave_types WHERE name = $1", [name]);
    if (duplicateCheck.rows.length > 0) {
      return res.status(400).json({ error: "Leave type with this name already exists" });
    }

    const result = await pool.query(
      `INSERT INTO leave_types (name, max_days, carry_forward, max_carry_forward)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [name, max_days, carry_forward || false, max_carry_forward || 0]
    );

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      action: "LEAVE_TYPE_CREATED",
      entity_type: "leave_type",
      entity_id: result.rows[0].id,
      new_values: { name, max_days, carry_forward, max_carry_forward },
      ...metadata,
    });

    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    console.error("Create leave type error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Update leave type (Admin only)
router.put("/types/:id", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { name, max_days, carry_forward, max_carry_forward } = req.body;

    // Get existing leave type
    const existingResult = await pool.query("SELECT * FROM leave_types WHERE id = $1", [req.params.id]);
    if (existingResult.rows.length === 0) {
      return res.status(404).json({ error: "Leave type not found" });
    }

    const existing = existingResult.rows[0];

    // Check for duplicate name if name is being changed
    if (name && name !== existing.name) {
      const duplicateCheck = await pool.query("SELECT id FROM leave_types WHERE name = $1 AND id != $2", [name, req.params.id]);
      if (duplicateCheck.rows.length > 0) {
        return res.status(400).json({ error: "Leave type with this name already exists" });
      }
    }

    const result = await pool.query(
      `UPDATE leave_types 
       SET name = COALESCE($1, name),
           max_days = COALESCE($2, max_days),
           carry_forward = COALESCE($3, carry_forward),
           max_carry_forward = COALESCE($4, max_carry_forward)
       WHERE id = $5
       RETURNING *`,
      [
        name || null,
        max_days !== undefined ? max_days : null,
        carry_forward !== undefined ? carry_forward : null,
        max_carry_forward !== undefined ? max_carry_forward : null,
        req.params.id,
      ]
    );

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      action: "LEAVE_TYPE_UPDATED",
      entity_type: "leave_type",
      entity_id: getParamAsString(req.params.id),
      old_values: existing,
      new_values: result.rows[0],
      ...metadata,
    });

    res.json(result.rows[0]);
  } catch (error: any) {
    console.error("Update leave type error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Delete leave type (Admin only)
router.delete("/types/:id", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  try {
    // Check if leave type is used
    const usageCheck = await pool.query(
      "SELECT COUNT(*) as count FROM leave_requests WHERE leave_type_id = $1",
      [req.params.id]
    );

    if (parseInt(usageCheck.rows[0].count) > 0) {
      return res.status(400).json({ 
        error: "Cannot delete leave type. It is used in leave requests." 
      });
    }

    // Get existing leave type for audit
    const existingResult = await pool.query("SELECT * FROM leave_types WHERE id = $1", [req.params.id]);
    if (existingResult.rows.length === 0) {
      return res.status(404).json({ error: "Leave type not found" });
    }

    const result = await pool.query("DELETE FROM leave_types WHERE id = $1 RETURNING *", [req.params.id]);

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      action: "LEAVE_TYPE_DELETED",
      entity_type: "leave_type",
      entity_id: getParamAsString(req.params.id),
      old_values: existingResult.rows[0],
      ...metadata,
    });

    res.json({ message: "Leave type deleted successfully" });
  } catch (error: any) {
    console.error("Delete leave type error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Current user's leave balance (JWT → employee; policy-only rows if user has no employee — e.g. admin)
router.get("/balance/me", authenticate, async (req: AuthRequest, res) => {
  try {
    const year = req.query.year ? parseInt(req.query.year as string, 10) : new Date().getFullYear();
    const empResult = await pool.query("SELECT id FROM employees WHERE user_id = $1 LIMIT 1", [req.userId]);
    const employeeId = (empResult.rows[0]?.id as string | undefined) ?? null;
    const rows = await buildLeaveBalanceRows(employeeId, year);
    res.json(rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get leave balance for a specific employee (e.g. HR)
router.get("/balance/:employeeId", authenticate, async (req: AuthRequest, res) => {
  try {
    const year = req.query.year ? parseInt(req.query.year as string, 10) : new Date().getFullYear();
    const rawId = getParamAsString(req.params.employeeId);
    // If routes were registered in the wrong order, "me" is captured here — never pass to UUID queries
    if (rawId === "me") {
      const empResult = await pool.query("SELECT id FROM employees WHERE user_id = $1 LIMIT 1", [req.userId]);
      const employeeId = (empResult.rows[0]?.id as string | undefined) ?? null;
      const rows = await buildLeaveBalanceRows(employeeId, year);
      return res.json(rows);
    }
    const rows = await buildLeaveBalanceRows(rawId, year);
    res.json(rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Admin: Update leave balance (Admin only)
router.put("/balance/:employeeId", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { leave_type_id, total_days, opening_balance, used_days, remaining_days, year } = req.body;

    if (!leave_type_id) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "leave_type_id is required" });
    }

    const balanceYear = year || new Date().getFullYear();

    // Get existing balance
    const existingResult = await client.query(
      "SELECT * FROM leave_balances WHERE employee_id = $1 AND leave_type_id = $2 AND year = $3",
      [req.params.employeeId, leave_type_id, balanceYear]
    );

    let result;
    if (existingResult.rows.length > 0) {
      // Update existing balance
      const updates: string[] = [];
      const values: any[] = [];
      let paramIndex = 1;

      // Support both opening_balance (preferred) and total_days (backward compatibility)
      const balanceValue = opening_balance !== undefined ? opening_balance : total_days;
      if (balanceValue !== undefined) {
        updates.push(`opening_balance = $${paramIndex}`);
        updates.push(`total_days = $${paramIndex}`); // Use same param index since values are the same
        values.push(balanceValue);
        paramIndex++;
      }
      if (used_days !== undefined) {
        updates.push(`used_days = $${paramIndex}`);
        values.push(used_days);
        paramIndex++;
      }
      if (remaining_days !== undefined) {
        updates.push(`remaining_days = $${paramIndex}`);
        values.push(remaining_days);
        paramIndex++;
      }

      if (updates.length === 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "No fields to update" });
      }

      updates.push(`updated_at = NOW()`);
      values.push(req.params.employeeId, leave_type_id, balanceYear);
      const idParams = `$${paramIndex}, $${paramIndex + 1}, $${paramIndex + 2}`;

      result = await client.query(
        `UPDATE leave_balances 
         SET ${updates.join(", ")} 
         WHERE employee_id = ${idParams}
         RETURNING *`,
        values
      );
    } else {
      // Create new balance
      const finalOpeningBalance = opening_balance !== undefined ? opening_balance : (total_days || 0);
      const finalUsedDays = used_days || 0;
      const finalRemainingDays = remaining_days !== undefined 
        ? remaining_days 
        : (finalOpeningBalance - finalUsedDays);

      result = await client.query(
        `INSERT INTO leave_balances (employee_id, leave_type_id, opening_balance, total_days, used_days, remaining_days, year)
         VALUES ($1, $2, $3, $3, $4, $5, $6)
         RETURNING *`,
        [req.params.employeeId, leave_type_id, finalOpeningBalance, finalUsedDays, finalRemainingDays, balanceYear]
      );
    }

    await client.query("COMMIT");

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      employee_id: getParamAsString(req.params.employeeId),
      action: "LEAVE_BALANCE_UPDATED",
      entity_type: "leave_balance",
      entity_id: result.rows[0].id,
      new_values: { 
        leave_type_id, 
        opening_balance: opening_balance !== undefined ? opening_balance : total_days,
        total_days: opening_balance !== undefined ? opening_balance : total_days,
        used_days, 
        remaining_days, 
        year: balanceYear 
      },
      ...metadata,
    });

    res.json(result.rows[0]);
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Update leave balance error:", error);
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

// Get holidays and weekends for date range (for leave request UI)
router.get("/date-info", authenticate, async (req: AuthRequest, res) => {
  try {
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({ error: "startDate and endDate are required" });
    }

    // Get holidays in date range
    const holidaysResult = await pool.query(
      `SELECT date, name, is_active
       FROM holidays
       WHERE date BETWEEN $1 AND $2 AND is_active = true
       ORDER BY date ASC`,
      [startDate, endDate]
    );

    // Get weekend days from settings
    const settingsResult = await pool.query(
      "SELECT value FROM settings WHERE key = 'weekend_days'"
    );
    let weekendDays = [0, 6]; // Default: Sunday, Saturday
    if (settingsResult.rows.length > 0 && settingsResult.rows[0].value?.days) {
      weekendDays = settingsResult.rows[0].value.days;
    }

    // Calculate which dates are weekends
    const start = new Date(startDate as string);
    const end = new Date(endDate as string);
    const weekendDates: string[] = [];
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const dayOfWeek = d.getDay();
      if (weekendDays.includes(dayOfWeek)) {
        weekendDates.push(d.toISOString().split("T")[0]);
      }
    }

    res.json({
      holidays: holidaysResult.rows,
      weekends: weekendDates,
      weekendDays,
    });
  } catch (error: any) {
    console.error("Get date info error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get shifts for employee in date range (for leave request UI)
router.get("/shifts-for-leave", authenticate, async (req: AuthRequest, res) => {
  try {
    const { employeeId, startDate, endDate } = req.query;

    if (!employeeId || !startDate || !endDate) {
      return res.status(400).json({ error: "employeeId, startDate, and endDate are required" });
    }

    const shiftsResult = await pool.query(
      `SELECT s.*, st.name as shift_template_name, st.start_time as template_start_time, st.end_time as template_end_time
       FROM shifts s
       LEFT JOIN shift_templates st ON s.shift_template_id = st.id
       WHERE s.employee_id = $1 
       AND s.shift_date BETWEEN $2 AND $3
       AND s.status != 'cancelled'
       ORDER BY s.shift_date ASC`,
      [employeeId, startDate, endDate]
    );

    res.json(shiftsResult.rows);
  } catch (error: any) {
    console.error("Get shifts for leave error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get leave requests (Admin/Manager see all, Employees see only their own, Approvers see assigned employees)
router.get("/requests", authenticate, async (req: AuthRequest, res) => {
  try {
    // Ensure userId is set
    if (!req.userId) {
      return res.status(401).json({ error: "User ID not found" });
    }

    // Ensure user object is set
    if (!req.user) {
      console.error("req.user is undefined for userId:", req.userId);
      return res.status(401).json({ error: "User information not found" });
    }

    const userRole = (req.user.role || "employee") as string;
    devLog("Processing leave requests for user:", req.userId, "with role:", userRole);
    const { employeeId, status, includeShifts } = req.query;
    
    // Use lr.* for all columns, with explicit joins for related data
    let query = `
      SELECT lr.*,
             e.full_name as employee_name,
             e.employee_id as employee_code,
             lt.name as leave_type_name,
             approver.full_name as approver_name,
             approver.employee_id as approver_code
      FROM leave_requests lr
      INNER JOIN employees e ON lr.employee_id = e.id
      INNER JOIN leave_types lt ON lr.leave_type_id = lt.id
      LEFT JOIN employees approver ON lr.approver_id = approver.id
      WHERE 1=1
    `;
    const params: any[] = [];

    // If employee role and no employeeId specified, only show their own requests
    if (userRole === "employee" && !employeeId) {
      try {
        // Get current user's employee ID
        const employeeResult = await pool.query(
          "SELECT id FROM employees WHERE user_id = $1",
          [req.userId]
        );
        if (employeeResult.rows.length > 0) {
          params.push(employeeResult.rows[0].id);
          query += ` AND lr.employee_id = $${params.length}`;
        } else {
          // No employee record, return empty
          return res.json([]);
        }
      } catch (err: any) {
        console.error("Error getting employee ID for employee:", err);
        throw err;
      }
    } else if (userRole !== "admin" && userRole !== "manager") {
      try {
        // Approver: Only show requests for assigned employees
        const employeeResult = await pool.query(
          "SELECT id FROM employees WHERE user_id = $1",
          [req.userId]
        );
        if (employeeResult.rows.length > 0) {
          const approverEmployeeId = employeeResult.rows[0].id;
          // Get assigned employees
          const assignedResult = await pool.query(
            "SELECT employee_id FROM employee_approvers WHERE approver_id = $1 AND can_approve_leave = true",
            [approverEmployeeId]
          );
          if (assignedResult.rows.length > 0) {
            const assignedIds = assignedResult.rows.map(r => r.employee_id).filter(id => id != null);
            if (assignedIds.length > 0) {
              params.push(assignedIds);
              query += ` AND lr.employee_id = ANY($${params.length})`;
            } else {
              // No valid assigned employee IDs, return empty
              return res.json([]);
            }
          } else {
            // No assigned employees, return empty
            return res.json([]);
          }
        } else {
          return res.json([]);
        }
      } catch (err: any) {
        console.error("Error getting approver assignments:", err);
        throw err;
      }
    } else if (employeeId) {
      try {
        // Admin/Manager can filter by employeeId, but employees can only see their own
        if ((userRole as string) === "employee") {
          const employeeResult = await pool.query(
            "SELECT id FROM employees WHERE user_id = $1",
            [req.userId]
          );
          if (employeeResult.rows.length === 0 || employeeResult.rows[0].id !== employeeId) {
            return res.status(403).json({ error: "You can only view your own leave requests" });
          }
        }
        params.push(employeeId);
        query += ` AND lr.employee_id = $${params.length}`;
      } catch (err: any) {
        console.error("Error filtering by employeeId:", err);
        throw err;
      }
    }

    if (status) {
      params.push(status);
      query += ` AND lr.status = $${params.length}`;
    }

    query += " ORDER BY lr.created_at DESC";

    // Log the query and params for debugging
    devLog("Executing query:", query);
    devLog("Query params:", params);
    devLog("User role:", userRole);
    devLog("User ID:", req.userId);

    let result;
    try {
      result = await pool.query(query, params);
    } catch (queryError: any) {
      console.error("SQL Query Error:", queryError);
      console.error("Failed query:", query);
      console.error("Failed params:", params);
      throw queryError;
    }
    const requests = result.rows;

    // If includeShifts is requested, fetch shifts for each request
    if (includeShifts === "true") {
      for (const request of requests) {
        try {
          const shiftsResult = await pool.query(
            `SELECT s.*, st.name as shift_template_name, st.start_time as template_start_time, st.end_time as template_end_time
             FROM shifts s
             LEFT JOIN shift_templates st ON s.shift_template_id = st.id
             WHERE s.employee_id = $1 
             AND s.shift_date BETWEEN $2 AND $3
             AND s.status != 'cancelled'
             ORDER BY s.shift_date ASC`,
            [request.employee_id, request.start_date, request.end_date]
          );
          request.shifts = shiftsResult.rows;
        } catch (shiftError: any) {
          console.error("Error fetching shifts for leave request:", request.id, shiftError);
          // Don't fail the entire request if shifts can't be loaded
          request.shifts = [];
        }
      }
    }

    res.json(requests);
  } catch (error: any) {
    console.error("Get leave requests error:", error);
    console.error("Error message:", error.message);
    console.error("Error code:", error.code);
    console.error("Error detail:", error.detail);
    console.error("Error hint:", error.hint);
    console.error("Error stack:", error.stack);
    console.error("Query params:", req.query);
    console.error("User role:", req.user?.role);
    console.error("User ID:", req.userId);
    res.status(500).json({ 
      error: error.message || "Internal server error",
      detail: error.detail || undefined,
      hint: error.hint || undefined
    });
  }
});

// Get approval details for a leave request
router.get("/requests/:id/approvals", authenticate, async (req: AuthRequest, res) => {
  try {
    const result = await pool.query(
      `SELECT la.*, 
              e.full_name as approver_name,
              e.employee_id as approver_code
       FROM leave_approvals la
       JOIN employees e ON la.approver_id = e.id
       WHERE la.leave_request_id = $1
       ORDER BY la.approval_level ASC, la.created_at ASC`,
      [req.params.id]
    );
    res.json(result.rows);
  } catch (error: any) {
    console.error("Get leave approvals error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Create leave request (Employees can only create for themselves)
router.post("/requests", authenticate, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const userRole = (req.user?.role || "employee") as string;
    const { employee_id, leave_type_id, start_date, end_date, days, reason, approval_required_levels } = req.body;

    // Log request body for debugging
    devLog("[POST /leave/requests] Request body:", JSON.stringify(req.body, null, 2));
    devLog("[POST /leave/requests] User role:", userRole);
    devLog("[POST /leave/requests] User ID:", req.userId);

    // Validate required fields
    if (!leave_type_id || !start_date || !end_date) {
      await client.query("ROLLBACK");
      const errorMsg = `Missing required fields: leave_type_id=${!!leave_type_id}, start_date=${!!start_date}, end_date=${!!end_date}`;
      console.error("[POST /leave/requests] Validation error:", errorMsg);
      return res.status(400).json({ 
        error: "leave_type_id, start_date, and end_date are required",
        details: errorMsg
      });
    }

    // Validate dates
    const startDate = new Date(start_date);
    const endDate = new Date(end_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    startDate.setHours(0, 0, 0, 0);
    endDate.setHours(0, 0, 0, 0);

    devLog("[POST /leave/requests] Date validation:", {
      start_date,
      end_date,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      today: today.toISOString(),
      startDateValid: !isNaN(startDate.getTime()),
      endDateValid: !isNaN(endDate.getTime()),
    });

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      await client.query("ROLLBACK");
      console.error("[POST /leave/requests] Invalid date format:", { start_date, end_date });
      return res.status(400).json({ error: "Invalid date format" });
    }

    if (startDate > endDate) {
      await client.query("ROLLBACK");
      console.error("[POST /leave/requests] Start date after end date");
      return res.status(400).json({ error: "Start date must be before or equal to end date" });
    }

    if (startDate < today) {
      await client.query("ROLLBACK");
      console.error("[POST /leave/requests] Start date in the past");
      return res.status(400).json({ error: "Cannot request leave in the past" });
    }

    // Calculate days if not provided
    let calculatedDays = days;
    if (!calculatedDays) {
      const diffTime = endDate.getTime() - startDate.getTime();
      calculatedDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    }

    if (calculatedDays <= 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Leave duration must be at least 1 day" });
    }

    // Employees can only create leave requests for themselves
    let finalEmployeeId = employee_id;
    if (userRole === "employee") {
      const employeeResult = await client.query(
        "SELECT id FROM employees WHERE user_id = $1",
        [req.userId]
      );
      if (employeeResult.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(403).json({ error: "Employee record not found" });
      }
      finalEmployeeId = employeeResult.rows[0].id;
      
      // Verify they're not trying to create for someone else
      if (employee_id && employee_id !== finalEmployeeId) {
        await client.query("ROLLBACK");
        return res.status(403).json({ error: "You can only create leave requests for yourself" });
      }
    } else if (!employee_id) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "employee_id is required" });
    }

    // Validate leave type exists and get max_days
    const leaveTypeResult = await client.query(
      "SELECT id, name, max_days FROM leave_types WHERE id = $1",
      [leave_type_id]
    );
    if (leaveTypeResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Leave type not found" });
    }

    // Check leave balance - create if it doesn't exist
    const currentYear = startDate.getFullYear();
    let balanceResult = await client.query(
      `SELECT remaining_days, total_days, used_days, opening_balance
       FROM leave_balances 
       WHERE employee_id = $1 AND leave_type_id = $2 AND year = $3`,
      [finalEmployeeId, leave_type_id, currentYear]
    );

    // If balance doesn't exist, create it using max_days from leave type
    if (balanceResult.rows.length === 0) {
      const leaveTypeInfo = leaveTypeResult.rows[0];
      const maxDays = leaveTypeInfo.max_days || 0;
      
      devLog(`[POST /leave/requests] No balance found, creating new balance. Employee: ${finalEmployeeId}, Leave Type: ${leave_type_id}, Max Days: ${maxDays}, Year: ${currentYear}`);
      
      if (maxDays <= 0) {
        await client.query("ROLLBACK");
        console.error(`[POST /leave/requests] Leave type ${leave_type_id} has invalid max_days: ${maxDays}`);
        return res.status(400).json({ 
          error: `Leave type "${leaveTypeInfo.name}" has no available days. Please contact administrator.` 
        });
      }
      
      // Create leave balance with default values from leave type
      try {
        const insertBalanceResult = await client.query(
          `INSERT INTO leave_balances (employee_id, leave_type_id, opening_balance, total_days, used_days, remaining_days, year)
           VALUES ($1, $2, $3, $3, 0, $3, $4)
           RETURNING remaining_days, total_days, used_days, opening_balance`,
          [finalEmployeeId, leave_type_id, maxDays, currentYear]
        );
        
        balanceResult = insertBalanceResult;
        devLog(`[POST /leave/requests] ✓ Created leave balance for employee ${finalEmployeeId}, leave_type ${leave_type_id}, year ${currentYear} with ${maxDays} days`);
      } catch (insertError: any) {
        await client.query("ROLLBACK");
        console.error(`[POST /leave/requests] ✗ Error creating leave balance:`, insertError);
        console.error(`[POST /leave/requests] Error details:`, insertError.message, insertError.code, insertError.detail);
        return res.status(500).json({ 
          error: "Failed to create leave balance. Please contact administrator.",
          details: insertError.message
        });
      }
    }

    const balance = balanceResult.rows[0];
    if (balance.remaining_days < calculatedDays) {
      await client.query("ROLLBACK");
      return res.status(400).json({ 
        error: `Insufficient leave balance. Available: ${balance.remaining_days} days, Requested: ${calculatedDays} days` 
      });
    }

    // Check for overlapping leave requests
    const overlapResult = await client.query(
      `SELECT id, start_date, end_date, status 
       FROM leave_requests 
       WHERE employee_id = $1 
       AND status IN ('pending', 'approved')
       AND (
         (start_date <= $2 AND end_date >= $2) OR
         (start_date <= $3 AND end_date >= $3) OR
         (start_date >= $2 AND end_date <= $3)
       )`,
      [finalEmployeeId, start_date, end_date]
    );

    if (overlapResult.rows.length > 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ 
        error: "Leave request overlaps with existing approved or pending leave request" 
      });
    }

    // Determine approval levels needed (default: 1, max: 3)
    const requiredLevels = approval_required_levels 
      ? Math.min(Math.max(1, parseInt(approval_required_levels)), 3)
      : 1;

    // Get employee's manager (for auto-routing)
    const employeeResult = await client.query(
      "SELECT manager_id, status FROM employees WHERE id = $1",
      [finalEmployeeId]
    );
    const employeeManagerId = employeeResult.rows[0]?.manager_id;
    const employeeStatus = employeeResult.rows[0]?.status;

    // Verify employee is active
    if (employeeStatus !== "active") {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Only active employees can request leave" });
    }

    // Determine approver: Use manager_id if available, otherwise fall back to employee_approvers
    let primaryApproverId: string | null = null;
    if (employeeManagerId) {
      // Verify manager exists and is active
      const managerCheck = await client.query(
        "SELECT id, status FROM employees WHERE id = $1",
        [employeeManagerId]
      );
      if (managerCheck.rows.length > 0 && managerCheck.rows[0].status === "active") {
        primaryApproverId = employeeManagerId;
      }
    }

    // Get assigned approvers for this employee (fallback if no manager)
    const approversResult = await client.query(
      `SELECT approver_id, approval_level, can_approve_leave
       FROM employee_approvers
       WHERE employee_id = $1 AND can_approve_leave = true
       ORDER BY approval_level ASC`,
      [finalEmployeeId]
    );

    // Get attachment and partial leave fields if provided
    const attachment_url = req.body.attachment_url;
    const attachment_file_id = req.body.attachment_file_id;
    const is_partial = req.body.is_partial || false;
    const partial_hours = req.body.partial_hours || null;
    const partial_start_time = req.body.partial_start_time || null;
    const partial_end_time = req.body.partial_end_time || null;

    // Create leave request with approver_id set to manager (if available)
    const result = await client.query(
      `INSERT INTO leave_requests 
       (employee_id, leave_type_id, start_date, end_date, days, reason, approval_required_levels, current_approval_level, approver_id, is_partial, partial_hours, partial_start_time, partial_end_time, attachment_url, attachment_file_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 0, $8, $9, $10, $11, $12, $13, $14)
       RETURNING *`,
      [
        finalEmployeeId, 
        leave_type_id, 
        start_date, 
        end_date, 
        calculatedDays, 
        reason || null, 
        requiredLevels,
        primaryApproverId || null, // Set approver_id to manager
        is_partial,
        partial_hours,
        partial_start_time,
        partial_end_time,
        attachment_url || null,
        attachment_file_id || null,
      ]
    );

    const leaveRequestId = result.rows[0].id;

    // Create approval records for each level
    const approversByLevel: Record<number, any[]> = {};
    approversResult.rows.forEach((approver: any) => {
      if (approver.approval_level <= requiredLevels) {
        if (!approversByLevel[approver.approval_level]) {
          approversByLevel[approver.approval_level] = [];
        }
        approversByLevel[approver.approval_level].push(approver);
      }
    });

    // Create leave_approvals records
    // Priority: Use manager if available, otherwise use employee_approvers
    if (primaryApproverId) {
      // Use manager as approver
      const approverUserResult = await client.query(
        "SELECT id FROM users WHERE id = (SELECT user_id FROM employees WHERE id = $1)",
        [primaryApproverId]
      );
      await client.query(
        `INSERT INTO leave_approvals 
         (leave_request_id, approver_id, approver_user_id, approval_level, status)
         VALUES ($1, $2, $3, 1, 'pending')`,
        [
          leaveRequestId,
          primaryApproverId,
          approverUserResult.rows.length > 0 ? approverUserResult.rows[0].id : null,
        ]
      );
    } else if (approversByLevel[1] && approversByLevel[1].length > 0) {
      // Fallback to employee_approvers
      for (const approver of approversByLevel[1]) {
        const approverUserResult = await client.query(
          "SELECT id FROM users WHERE id = (SELECT user_id FROM employees WHERE id = $1)",
          [approver.approver_id]
        );
        await client.query(
          `INSERT INTO leave_approvals 
           (leave_request_id, approver_id, approver_user_id, approval_level, status)
           VALUES ($1, $2, $3, 1, 'pending')`,
          [
            leaveRequestId,
            approver.approver_id,
            approverUserResult.rows.length > 0 ? approverUserResult.rows[0].id : null,
          ]
        );
      }
    } else {
      // No approvers assigned (no manager and no employee_approvers), mark for admin
      if (userRole === "admin") {
        // Admin can auto-approve if no approvers
        await client.query(
          `UPDATE leave_requests SET status = 'approved', current_approval_level = $1 WHERE id = $2`,
          [requiredLevels, leaveRequestId]
        );
      }
    }

    await client.query("COMMIT");

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      employee_id: finalEmployeeId,
      action: "LEAVE_REQUEST_CREATED",
      entity_type: "leave_request",
      entity_id: leaveRequestId,
      new_values: {
        leave_type: leaveTypeResult.rows[0].name,
        start_date,
        end_date,
        days: calculatedDays,
        approval_required_levels: requiredLevels,
      },
      ...metadata,
    });

    // Notify approvers at level 1 (manager or employee_approvers)
    if (primaryApproverId) {
      // Notify manager
      const managerUserResult = await client.query(
        "SELECT id FROM users WHERE id = (SELECT user_id FROM employees WHERE id = $1)",
        [primaryApproverId]
      );
      if (managerUserResult.rows.length > 0) {
        const employeeNameResult = await client.query(
          "SELECT full_name FROM employees WHERE id = $1",
          [finalEmployeeId]
        );
        // Notification will be sent via the notification service if implemented
      }
    } else if (approversByLevel[1] && approversByLevel[1].length > 0) {
      // Notify employee_approvers
      for (const approver of approversByLevel[1]) {
        const approverUserResult = await client.query(
          "SELECT u.id FROM users u JOIN employees e ON u.id = e.user_id WHERE e.id = $1",
          [approver.approver_id]
        );
        if (approverUserResult.rows.length > 0) {
          const employeeResult = await client.query(
            "SELECT full_name FROM employees WHERE id = $1",
            [finalEmployeeId]
          );
          notificationService.create({
            user_id: approverUserResult.rows[0].id,
            employee_id: finalEmployeeId,
            type: "leave_request_pending",
            title: "New Leave Request - Level 1 Approval",
            message: `${employeeResult.rows[0].full_name} has submitted a leave request for ${calculatedDays} day(s) - Level 1 approval required`,
            link: `/leave?requestId=${leaveRequestId}`,
            sendEmail: true,
          }).catch(console.error);
        }
      }
    }

    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("[POST /leave/requests] Create leave request error:", error);
    console.error("[POST /leave/requests] Error message:", error.message);
    console.error("[POST /leave/requests] Error stack:", error.stack);
    const statusCode = error.statusCode || (error.message?.includes("not found") ? 404 : 500);
    res.status(statusCode).json({ 
      error: error.message || "Failed to create leave request",
      details: error.detail || undefined
    });
  } finally {
    client.release();
  }
});

// Update leave request status - MUST be before /requests/:id/approve-level/:level to ensure correct matching
router.put("/requests/:id/status", authenticate, requireLeaveApprovalPermission, async (req: AuthRequest, res) => {
  let client;
  try {
    devLog(`[PUT /leave/requests/:id/status] ===== REQUEST START =====`);
    devLog(`[PUT /leave/requests/:id/status] Request received for ID: ${req.params.id}`);
    devLog(`[PUT /leave/requests/:id/status] Request body:`, JSON.stringify(req.body, null, 2));
    devLog(`[PUT /leave/requests/:id/status] User role:`, req.user?.role);
    devLog(`[PUT /leave/requests/:id/status] User ID:`, req.userId);
    
    client = await pool.connect();
    devLog(`[PUT /leave/requests/:id/status] Database client connected`);
    
    await client.query("BEGIN");
    devLog(`[PUT /leave/requests/:id/status] Transaction started`);
    const { status, approver_id, rejection_reason } = req.body;
    const finalStatus = status || "approved";
    
    if (!finalStatus || (finalStatus !== "approved" && finalStatus !== "rejected")) {
      await client.query("ROLLBACK");
      console.error(`[PUT /leave/requests/:id/status] Invalid status: ${finalStatus}`);
      return res.status(400).json({ error: "Status must be 'approved' or 'rejected'" });
    }
    
    // Get leave request
    const requestResult = await client.query(
      `SELECT lr.*, e.user_id as employee_user_id, e.full_name as employee_name
       FROM leave_requests lr
       JOIN employees e ON lr.employee_id = e.id
       WHERE lr.id = $1`,
      [req.params.id]
    );

    if (requestResult.rows.length === 0) {
      await client.query("ROLLBACK");
      console.error(`[PUT /leave/requests/:id/status] Leave request not found: ${req.params.id}`);
      return res.status(404).json({ error: "Leave request not found" });
    }

    const request = requestResult.rows[0];
    
    // Get approver employee ID
    const currentEmployeeResult = await client.query(
      "SELECT id FROM employees WHERE user_id = $1",
      [req.userId]
    );
    const approverEmployeeId = currentEmployeeResult.rows.length > 0 ? currentEmployeeResult.rows[0].id : approver_id;
    
    if (!approverEmployeeId) {
      await client.query("ROLLBACK");
      console.error(`[PUT /leave/requests/:id/status] Approver employee ID not found for user: ${req.userId}`);
      return res.status(400).json({ error: "Approver employee ID not found" });
    }

    if (finalStatus === "rejected") {
      await client.query(
        `UPDATE leave_requests SET status = 'rejected', approver_id = $1, rejection_reason = $2 WHERE id = $3`,
        [approverEmployeeId, rejection_reason || "Rejected", req.params.id]
      );
      await client.query("COMMIT");
      devLog(`[PUT /leave/requests/:id/status] Successfully rejected leave request ${req.params.id}`);
      return res.json({ message: "Leave request rejected", status: "rejected" });
    }

    // For approval - admin can always approve, otherwise check approval level
    const isOverride = req.user?.role === "admin";
    const approvalRequiredLevels = request.approval_required_levels || 1;
    const currentApprovalLevel = request.current_approval_level || 0;
    
    devLog(`[PUT /leave/requests/:id/status] Approval check - isOverride: ${isOverride}, currentLevel: ${currentApprovalLevel}, requiredLevels: ${approvalRequiredLevels}`);
    
    if (isOverride || currentApprovalLevel >= approvalRequiredLevels - 1) {
      // Final approval - update leave balance and status
      const startDate = new Date(request.start_date);
      const currentYear = startDate.getFullYear();
      
      devLog(`[PUT /leave/requests/:id/status] Updating leave balance - employee: ${request.employee_id}, leave_type: ${request.leave_type_id}, year: ${currentYear}, days: ${request.days}`);
      
      const balanceUpdateResult = await client.query(
        `UPDATE leave_balances 
         SET used_days = used_days + $1, remaining_days = remaining_days - $1
         WHERE employee_id = $2 AND leave_type_id = $3 AND year = $4
         RETURNING *`,
        [request.days, request.employee_id, request.leave_type_id, currentYear]
      );
      
      if (balanceUpdateResult.rows.length === 0) {
        console.error(`[PUT /leave/requests/:id/status] Leave balance not found for employee ${request.employee_id}, leave_type ${request.leave_type_id}, year ${currentYear}`);
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "Leave balance not found. Please contact administrator." });
      }
      
      devLog(`[PUT /leave/requests/:id/status] Leave balance updated successfully`);
      
      await client.query(
        `UPDATE leave_requests SET status = 'approved', approver_id = $1 WHERE id = $2`,
        [approverEmployeeId, req.params.id]
      );
      
      devLog(`[PUT /leave/requests/:id/status] Leave request status updated to approved`);
    } else {
      // Increment approval level
      const newLevel = currentApprovalLevel + 1;
      await client.query(
        `UPDATE leave_requests SET current_approval_level = $1 WHERE id = $2`,
        [newLevel, req.params.id]
      );
      devLog(`[PUT /leave/requests/:id/status] Approval level incremented to ${newLevel}`);
    }

    await client.query("COMMIT");
    devLog(`[PUT /leave/requests/:id/status] Successfully updated leave request ${req.params.id} to ${finalStatus}`);
    res.json({ message: "Leave request updated", status: finalStatus });
  } catch (error: any) {
    console.error(`[PUT /leave/requests/:id/status] ===== ERROR OCCURRED =====`);
    console.error(`[PUT /leave/requests/:id/status] Error:`, error);
    console.error(`[PUT /leave/requests/:id/status] Error message:`, error?.message);
    console.error(`[PUT /leave/requests/:id/status] Error stack:`, error?.stack);
    
    if (client) {
      try {
        await client.query("ROLLBACK");
        devLog(`[PUT /leave/requests/:id/status] Transaction rolled back`);
      } catch (rollbackError: any) {
        console.error(`[PUT /leave/requests/:id/status] Rollback error:`, rollbackError);
      }
    }
    
    if (!res.headersSent) {
      res.status(500).json({ 
        error: error?.message || "Failed to update leave request",
        details: process.env.NODE_ENV === "development" ? error?.stack : undefined
      });
    }
  } finally {
    if (client) {
      try {
        client.release();
        devLog(`[PUT /leave/requests/:id/status] Database client released`);
      } catch (releaseError: any) {
        console.error(`[PUT /leave/requests/:id/status] Client release error:`, releaseError);
      }
    }
    devLog(`[PUT /leave/requests/:id/status] ===== REQUEST END =====`);
  }
});

// Approve/reject at specific level (3-layer workflow)
router.put("/requests/:id/approve-level/:level", authenticate, requireLeaveApprovalPermission, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const userRole = (req.user?.role || "employee") as string;
    const approvalLevel = parseInt(getParamAsString(req.params.level), 10);
    const { status, comments, is_admin_override } = req.body;

    if (!status || !["approved", "rejected"].includes(status)) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Status must be 'approved' or 'rejected'" });
    }

    if (approvalLevel < 1 || approvalLevel > 3) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Approval level must be between 1 and 3" });
    }

    // Get leave request
    const requestResult = await client.query(
      `SELECT lr.*, e.user_id as employee_user_id, e.full_name as employee_name, lt.name as leave_type_name
       FROM leave_requests lr
       JOIN employees e ON lr.employee_id = e.id
       JOIN leave_types lt ON lr.leave_type_id = lt.id
       WHERE lr.id = $1`,
      [req.params.id]
    );

    if (requestResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Leave request not found" });
    }

    const request = requestResult.rows[0];

    // Get current user's employee ID
    const currentEmployeeResult = await client.query(
      "SELECT id FROM employees WHERE user_id = $1",
      [req.userId]
    );

    if (currentEmployeeResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(403).json({ error: "Employee record not found for approver" });
    }

    const approverEmployeeId = currentEmployeeResult.rows[0].id;

    // Check if user is assigned as approver for this employee at this level (unless admin override)
    if (!is_admin_override && userRole !== "admin" && userRole !== "manager") {
      const approverCheck = await client.query(
        `SELECT id FROM employee_approvers 
         WHERE employee_id = $1 AND approver_id = $2 AND approval_level = $3 AND can_approve_leave = true`,
        [request.employee_id, approverEmployeeId, approvalLevel]
      );

      if (approverCheck.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(403).json({ 
          error: "You are not assigned as an approver for this employee at this level" 
        });
      }
    }

    // Check if this level can be approved (must have all previous levels approved)
    if (approvalLevel > 1 && !is_admin_override) {
      const previousLevelsCheck = await client.query(
        `SELECT COUNT(*) as count FROM leave_approvals
         WHERE leave_request_id = $1 AND approval_level < $2 AND status != 'approved'`,
        [req.params.id, approvalLevel]
      );

      if (parseInt(previousLevelsCheck.rows[0].count) > 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({ 
          error: `Cannot approve level ${approvalLevel}. Previous levels must be approved first.` 
        });
      }
    }

    // Get or create approval record for this level
    let approvalResult = await client.query(
      `SELECT * FROM leave_approvals 
       WHERE leave_request_id = $1 AND approver_id = $2 AND approval_level = $3`,
      [req.params.id, approverEmployeeId, approvalLevel]
    );

    if (approvalResult.rows.length === 0) {
      // Create approval record
      await client.query(
        `INSERT INTO leave_approvals 
         (leave_request_id, approver_id, approver_user_id, approval_level, status, comments)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [req.params.id, approverEmployeeId, req.userId, approvalLevel, status, comments || null]
      );
    } else {
      // Update existing approval record
      await client.query(
        `UPDATE leave_approvals 
         SET status = $1, comments = $2, approved_at = NOW(), updated_at = NOW()
         WHERE leave_request_id = $3 AND approver_id = $4 AND approval_level = $5`,
        [status, comments || null, req.params.id, approverEmployeeId, approvalLevel]
      );
    }

    // If rejected, reject the entire request
    if (status === "rejected") {
      await client.query(
        `UPDATE leave_requests 
         SET status = 'rejected', approver_id = $1, rejection_reason = $2, updated_at = NOW()
         WHERE id = $3`,
        [approverEmployeeId, comments || "Rejected", req.params.id]
      );

      await client.query("COMMIT");

      // Notify employee
      if (request.employee_user_id) {
        notificationService.create({
          user_id: request.employee_user_id,
          employee_id: request.employee_id,
          type: "leave_request_rejected",
          title: "Leave Request Rejected",
          message: `Your leave request has been rejected at level ${approvalLevel}${comments ? `: ${comments}` : ""}`,
          link: `/leave`,
          sendEmail: true,
        }).catch(console.error);
      }

      // Audit log
      const metadata = getRequestMetadata(req);
      await auditService.log({
        user_id: req.userId,
        employee_id: request.employee_id,
        action: "LEAVE_REQUEST_REJECTED",
        entity_type: "leave_request",
        entity_id: getParamAsString(req.params.id),
        new_values: { status: "rejected", approval_level: approvalLevel, comments, is_admin_override },
        ...metadata,
      });

      return res.json({ message: "Leave request rejected", status: "rejected" });
    }

    // If approved, check if all levels are approved
    const allLevelsApproved = await client.query(
      `SELECT COUNT(*) as approved_count, 
              (SELECT approval_required_levels FROM leave_requests WHERE id = $1) as required_levels
       FROM leave_approvals
       WHERE leave_request_id = $1 AND status = 'approved'`,
      [req.params.id]
    );

    const approvedCount = parseInt(allLevelsApproved.rows[0].approved_count);
    const requiredLevels = request.approval_required_levels || 1;

    // Update current approval level
    await client.query(
      `UPDATE leave_requests 
       SET current_approval_level = $1, updated_at = NOW()
       WHERE id = $2`,
      [approvalLevel, req.params.id]
    );

    // If all required levels are approved, finalize the approval
    if (approvedCount >= requiredLevels || is_admin_override) {
      // Update leave balance
      const currentYear = new Date(request.start_date).getFullYear();
      const balanceResult = await client.query(
        `SELECT remaining_days 
         FROM leave_balances 
         WHERE employee_id = $1 AND leave_type_id = $2 AND year = $3`,
        [request.employee_id, request.leave_type_id, currentYear]
      );

      if (balanceResult.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "Leave balance not found" });
      }

      if (balanceResult.rows[0].remaining_days < request.days) {
        await client.query("ROLLBACK");
        return res.status(400).json({ 
          error: `Insufficient leave balance. Available: ${balanceResult.rows[0].remaining_days} days, Requested: ${request.days} days` 
        });
      }

      // Update balance
      await client.query(
        `UPDATE leave_balances 
         SET used_days = used_days + $1, 
             remaining_days = remaining_days - $1,
             updated_at = NOW()
         WHERE employee_id = $2 AND leave_type_id = $3 AND year = $4`,
        [request.days, request.employee_id, request.leave_type_id, currentYear]
      );

      // Update request status
      await client.query(
        `UPDATE leave_requests 
         SET status = 'approved', approver_id = $1, updated_at = NOW()
         WHERE id = $2`,
        [approverEmployeeId, req.params.id]
      );

      // Cancel or mark shifts as 'on-leave' for the leave period
      // Only cancel scheduled shifts (not active or completed)
      await client.query(
        `UPDATE shifts 
         SET status = 'cancelled', updated_at = NOW()
         WHERE employee_id = $1 
         AND shift_date BETWEEN $2 AND $3
         AND status = 'scheduled'`,
        [request.employee_id, request.start_date, request.end_date]
      );

      // Create attendance records with status = 'leave' for the leave period
      const leaveStartDate = new Date(request.start_date);
      const leaveEndDate = new Date(request.end_date);
      for (let d = new Date(leaveStartDate); d <= leaveEndDate; d.setDate(d.getDate() + 1)) {
        const dateStr = d.toISOString().split("T")[0];
        await client.query(
          `INSERT INTO attendance (employee_id, date, status)
           VALUES ($1, $2, 'leave')
           ON CONFLICT (employee_id, date) 
           DO UPDATE SET status = 'leave', updated_at = NOW()`,
          [request.employee_id, dateStr]
        );
      }

      // Notify employee
      if (request.employee_user_id) {
        notificationService.create({
          user_id: request.employee_user_id,
          employee_id: request.employee_id,
          type: "leave_request_approved",
          title: "Leave Request Approved",
          message: `Your leave request for ${request.days} day(s) has been approved`,
          link: `/leave`,
          sendEmail: true,
        }).catch(console.error);
      }
    } else {
      // Notify next level approvers
      const nextLevel = approvalLevel + 1;
      const nextLevelApprovers = await client.query(
        `SELECT ea.approver_id, e.user_id as approver_user_id
         FROM employee_approvers ea
         JOIN employees e ON ea.approver_id = e.id
         WHERE ea.employee_id = $1 AND ea.approval_level = $2 AND ea.can_approve_leave = true`,
        [request.employee_id, nextLevel]
      );

      for (const approver of nextLevelApprovers.rows) {
        // Create approval record for next level
        await client.query(
          `INSERT INTO leave_approvals 
           (leave_request_id, approver_id, approver_user_id, approval_level, status)
           VALUES ($1, $2, $3, $4, 'pending')
           ON CONFLICT (leave_request_id, approver_id, approval_level) DO NOTHING`,
          [req.params.id, approver.approver_id, approver.approver_user_id, nextLevel]
        );

        // Notify approver
        notificationService.create({
          user_id: approver.approver_user_id,
          employee_id: request.employee_id,
          type: "leave_request_pending",
          title: `Leave Request - Level ${nextLevel} Approval Required`,
          message: `${request.employee_name}'s leave request requires level ${nextLevel} approval`,
          link: `/leave?requestId=${req.params.id}`,
          sendEmail: true,
        }).catch(console.error);
      }
    }

    await client.query("COMMIT");

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      employee_id: request.employee_id,
      action: status === "approved" ? "LEAVE_REQUEST_APPROVED" : "LEAVE_REQUEST_REJECTED",
      entity_type: "leave_request",
      entity_id: getParamAsString(req.params.id),
      new_values: { 
        status, 
        approval_level: approvalLevel, 
        comments,
        is_admin_override: is_admin_override || false,
        final_approval: approvedCount >= requiredLevels || is_admin_override,
      },
      ...metadata,
    });

    res.json({ 
      message: status === "approved" ? "Leave request approved at this level" : "Leave request rejected",
      status: approvedCount >= requiredLevels || is_admin_override ? "approved" : "pending",
      current_level: approvalLevel,
      required_levels: requiredLevels,
    });
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Approve leave request error:", error);
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

// Admin override - approve/reject directly (bypasses workflow)
router.put("/requests/:id/override", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { status, rejection_reason } = req.body;

    if (!status || !["approved", "rejected"].includes(status)) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Status must be 'approved' or 'rejected'" });
    }

    // Get leave request
    const requestResult = await client.query(
      `SELECT lr.*, e.user_id as employee_user_id, e.full_name as employee_name, lt.name as leave_type_name
       FROM leave_requests lr
       JOIN employees e ON lr.employee_id = e.id
       JOIN leave_types lt ON lr.leave_type_id = lt.id
       WHERE lr.id = $1`,
      [req.params.id]
    );

    if (requestResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Leave request not found" });
    }

    const request = requestResult.rows[0];

    // Get current user's employee ID
    const currentEmployeeResult = await client.query(
      "SELECT id FROM employees WHERE user_id = $1",
      [req.userId]
    );

    const approverEmployeeId = currentEmployeeResult.rows.length > 0 
      ? currentEmployeeResult.rows[0].id 
      : null;

    // Update request status
    await client.query(
      `UPDATE leave_requests 
       SET status = $1, approver_id = $2, rejection_reason = $3, updated_at = NOW()
       WHERE id = $4`,
      [status, approverEmployeeId, rejection_reason || null, req.params.id]
    );

    // If approved, update balance
    if (status === "approved") {
      const currentYear = new Date(request.start_date).getFullYear();
      const balanceResult = await client.query(
        `SELECT remaining_days 
         FROM leave_balances 
         WHERE employee_id = $1 AND leave_type_id = $2 AND year = $3`,
        [request.employee_id, request.leave_type_id, currentYear]
      );

      if (balanceResult.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "Leave balance not found" });
      }

      if (balanceResult.rows[0].remaining_days < request.days) {
        await client.query("ROLLBACK");
        return res.status(400).json({ 
          error: `Insufficient leave balance. Available: ${balanceResult.rows[0].remaining_days} days, Requested: ${request.days} days` 
        });
      }

      // Update balance
      await client.query(
        `UPDATE leave_balances 
         SET used_days = used_days + $1, 
             remaining_days = remaining_days - $1,
             updated_at = NOW()
         WHERE employee_id = $2 AND leave_type_id = $3 AND year = $4`,
        [request.days, request.employee_id, request.leave_type_id, currentYear]
      );

      // Cancel shifts for approved leave period
      await client.query(
        `UPDATE shifts 
         SET status = 'cancelled', updated_at = NOW()
         WHERE employee_id = $1 
         AND shift_date BETWEEN $2 AND $3
         AND status = 'scheduled'`,
        [request.employee_id, request.start_date, request.end_date]
      );

      // Create attendance records with status = 'leave' for the leave period
      const leaveStartDate = new Date(request.start_date);
      const leaveEndDate = new Date(request.end_date);
      for (let d = new Date(leaveStartDate); d <= leaveEndDate; d.setDate(d.getDate() + 1)) {
        const dateStr = d.toISOString().split("T")[0];
        await client.query(
          `INSERT INTO attendance (employee_id, date, status)
           VALUES ($1, $2, 'leave')
           ON CONFLICT (employee_id, date) 
           DO UPDATE SET status = 'leave', updated_at = NOW()`,
          [request.employee_id, dateStr]
        );
      }
    }

    // Mark all pending approvals as approved/rejected (admin override)
    await client.query(
      `UPDATE leave_approvals 
       SET status = $1, comments = 'Admin override', approved_at = NOW(), updated_at = NOW()
       WHERE leave_request_id = $2 AND status = 'pending'`,
      [status, req.params.id]
    );

    await client.query("COMMIT");

    // Notify employee
    if (request.employee_user_id) {
      const statusMessage = status === "approved" 
        ? `Your leave request for ${request.days} day(s) has been approved by admin (override)`
        : `Your leave request has been rejected by admin (override)${rejection_reason ? `: ${rejection_reason}` : ""}`;

      notificationService.create({
        user_id: request.employee_user_id,
        employee_id: request.employee_id,
        type: `leave_request_${status}`,
        title: `Leave Request ${status === "approved" ? "Approved" : "Rejected"} (Admin Override)`,
        message: statusMessage,
        link: `/leave`,
        sendEmail: true,
      }).catch(console.error);
    }

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      employee_id: request.employee_id,
      action: `LEAVE_REQUEST_${status.toUpperCase()}_OVERRIDE`,
      entity_type: "leave_request",
      entity_id: getParamAsString(req.params.id),
      old_values: { status: request.status },
      new_values: { status, rejection_reason, is_admin_override: true },
      ...metadata,
    });

    res.json({ 
      message: `Leave request ${status} by admin override`,
      status,
      is_admin_override: true,
    });
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Admin override leave request error:", error);
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

// Catch-all PUT route for debugging
router.put("*", (req, res, next) => {
  devLog(`[PUT /leave/*] Catch-all route hit for: ${req.path}`);
  devLog(`[PUT /leave/*] Method: ${req.method}, Path: ${req.path}, Original URL: ${req.originalUrl}`);
  next();
});

export default router;
