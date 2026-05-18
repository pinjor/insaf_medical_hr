import express from "express";
import { attendanceDateInAppTz } from "../lib/attendance-time.js";
import { pool } from "../db/connection.js";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { auditService, getRequestMetadata } from "../services/audit.js";

const router = express.Router();
const getParamAsString = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0] || "";
  return value || "";
};

// Get shift templates
router.get("/templates", authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM shift_templates ORDER BY start_time ASC"
    );
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create shift template (Admin and Manager only)
router.post("/templates", authenticate, async (req: AuthRequest, res) => {
  const userRole = (req.user?.role || "employee") as string;
  if (userRole !== "admin" && userRole !== "manager") {
    return res.status(403).json({ error: "Only admins and managers can create shift templates" });
  }
  
  try {
    const { name, start_time, end_time, color, break_duration_minutes } = req.body;

    if (!name || !start_time || !end_time) {
      return res.status(400).json({ error: "Name, start_time, and end_time are required" });
    }

    // Validate time format
    const timeRegex = /^([0-1][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/;
    if (!timeRegex.test(start_time) || !timeRegex.test(end_time)) {
      return res.status(400).json({ error: "Invalid time format. Use HH:MM:SS" });
    }

    // Validate end_time > start_time (handle overnight shifts)
    const [startHour, startMin] = start_time.split(":").map(Number);
    const [endHour, endMin] = end_time.split(":").map(Number);
    const startMinutes = startHour * 60 + startMin;
    const endMinutes = endHour * 60 + endMin;
    
    // Allow overnight shifts (end < start means it goes past midnight)
    // But validate that it's not exactly the same
    if (startMinutes === endMinutes) {
      return res.status(400).json({ error: "Start time and end time cannot be the same" });
    }

    const result = await pool.query(
      `INSERT INTO shift_templates (name, start_time, end_time, color, break_duration_minutes)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [name, start_time, end_time, color || null, break_duration_minutes || 0]
    );

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      action: "SHIFT_TEMPLATE_CREATED",
      entity_type: "shift_template",
      entity_id: result.rows[0].id,
      new_values: { name, start_time, end_time },
      ...metadata,
    });

    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    console.error("Create shift template error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Update shift template (Admin and Manager only)
router.put("/templates/:id", authenticate, async (req: AuthRequest, res) => {
  const userRole = (req.user?.role || "employee") as string;
  if (userRole !== "admin" && userRole !== "manager") {
    return res.status(403).json({ error: "Only admins and managers can update shift templates" });
  }

  try {
    const { name, start_time, end_time, color, break_duration_minutes } = req.body;
    if (!name || !start_time || !end_time) {
      return res.status(400).json({ error: "Name, start_time, and end_time are required" });
    }

    const timeRegex = /^([0-1][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/;
    if (!timeRegex.test(start_time) || !timeRegex.test(end_time)) {
      return res.status(400).json({ error: "Invalid time format. Use HH:MM:SS" });
    }

    const [startHour, startMin] = start_time.split(":").map(Number);
    const [endHour, endMin] = end_time.split(":").map(Number);
    if (startHour * 60 + startMin === endHour * 60 + endMin) {
      return res.status(400).json({ error: "Start time and end time cannot be the same" });
    }

    const result = await pool.query(
      `UPDATE shift_templates
       SET name = $1, start_time = $2, end_time = $3, color = $4, break_duration_minutes = $5
       WHERE id = $6
       RETURNING *`,
      [name, start_time, end_time, color || null, break_duration_minutes || 0, getParamAsString(req.params.id as any)]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Shift template not found" });
    }

    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      action: "SHIFT_TEMPLATE_UPDATED",
      entity_type: "shift_template",
      entity_id: getParamAsString(req.params.id as any),
      new_values: { name, start_time, end_time, color },
      ...metadata,
    });

    res.json(result.rows[0]);
  } catch (error: any) {
    console.error("Update shift template error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Delete shift template (Admin and Manager only)
router.delete("/templates/:id", authenticate, async (req: AuthRequest, res) => {
  const userRole = (req.user?.role || "employee") as string;
  if (userRole !== "admin" && userRole !== "manager") {
    return res.status(403).json({ error: "Only admins and managers can delete shift templates" });
  }

  try {
    const inUse = await pool.query(
      "SELECT COUNT(*)::int AS count FROM shifts WHERE shift_template_id = $1",
      [getParamAsString(req.params.id as any)]
    );
    if ((inUse.rows[0]?.count || 0) > 0) {
      return res.status(400).json({ error: "Cannot delete template that is assigned to shifts" });
    }

    const result = await pool.query(
      "DELETE FROM shift_templates WHERE id = $1 RETURNING id",
      [getParamAsString(req.params.id as any)]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Shift template not found" });
    }

    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      action: "SHIFT_TEMPLATE_DELETED",
      entity_type: "shift_template",
      entity_id: getParamAsString(req.params.id as any),
      ...metadata,
    });

    res.status(204).send();
  } catch (error: any) {
    console.error("Delete shift template error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get employee shifts (must be before generic routes)
router.get("/employee/:employeeId", authenticate, async (req, res) => {
  try {
    const startDate = getParamAsString(req.query.startDate as any);
    const endDate = getParamAsString(req.query.endDate as any);
    let query = "SELECT * FROM shifts WHERE employee_id = $1";
    const params: any[] = [req.params.employeeId];

    if (startDate) {
      params.push(startDate);
      query += ` AND shift_date >= $${params.length}`;
    }
    if (endDate) {
      params.push(endDate);
      query += ` AND shift_date <= $${params.length}`;
    }

    query += " ORDER BY shift_date ASC";

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create multiple shifts (bulk assignment) - Admin and Manager only
router.post("/bulk", authenticate, async (req: AuthRequest, res) => {
  const userRole = (req.user?.role || "employee") as string;
  if (userRole !== "admin" && userRole !== "manager") {
    return res.status(403).json({ error: "Only admins and managers can assign shifts" });
  }
  
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { employee_ids, shift_template_id, start_date, end_date } = req.body;

    if (!employee_ids || !Array.isArray(employee_ids) || employee_ids.length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "employee_ids array is required" });
    }

    if (!shift_template_id || !start_date || !end_date) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "shift_template_id, start_date, and end_date are required" });
    }

    // Validate dates
    const startDate = new Date(start_date);
    const endDate = new Date(end_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (startDate > endDate) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Start date must be before or equal to end date" });
    }

    // Get template
    const templateResult = await client.query(
      "SELECT start_time, end_time FROM shift_templates WHERE id = $1",
      [shift_template_id]
    );

    if (templateResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Shift template not found" });
    }

    const template = templateResult.rows[0];
    const createdShifts = [];
    const errors = [];

    // Get weekend days and holidays from settings
    const settingsResult = await client.query(
      "SELECT key, value FROM settings WHERE key IN ('weekend_days', 'work_hours')"
    );
    const weekendDaysSetting = settingsResult.rows.find(r => r.key === 'weekend_days');
    const weekendDays = weekendDaysSetting?.value?.days || [0, 6];
    
    const holidaysResult = await client.query(
      `SELECT date FROM holidays 
       WHERE is_active = true 
       AND (date BETWEEN $1 AND $2 OR (is_recurring = true AND EXTRACT(MONTH FROM date) BETWEEN EXTRACT(MONTH FROM $1::date) AND EXTRACT(MONTH FROM $2::date)))`,
      [start_date, end_date]
    );
    const holidayDates = new Set(holidaysResult.rows.map(r => r.date.toISOString().split("T")[0]));

    // Generate shifts for each day in the range
    for (let date = new Date(startDate); date <= endDate; date.setDate(date.getDate() + 1)) {
      const dateStr = attendanceDateInAppTz(date);
      
      // Skip past dates
      if (date < today) {
        continue;
      }

      // Check if date is weekend or holiday
      const dayOfWeek = date.getDay();
      const isWeekend = weekendDays.includes(dayOfWeek);
      const isHoliday = holidayDates.has(dateStr);

      for (const employeeId of employee_ids) {
        try {
          // Check for overlaps
          const overlapCheck = await client.query(
            `SELECT id FROM shifts 
             WHERE employee_id = $1 
             AND shift_date = $2 
             AND status != 'cancelled'`,
            [employeeId, dateStr]
          );

          if (overlapCheck.rows.length > 0) {
            // Shift already exists for this date, skip or update
            const shiftStartUpd = new Date(`${dateStr}T${template.start_time}`);
            const shiftEndUpd = new Date(`${dateStr}T${template.end_time}`);
            if (shiftEndUpd <= shiftStartUpd) {
              shiftEndUpd.setDate(shiftEndUpd.getDate() + 1);
            }
            const updateResult = await client.query(
              `UPDATE shifts 
               SET shift_template_id = $1, start_time = $2, end_time = $3, status = 'scheduled', updated_at = NOW()
               WHERE id = $4
               RETURNING *`,
              [shift_template_id, shiftStartUpd, shiftEndUpd, overlapCheck.rows[0].id]
            );
            createdShifts.push(updateResult.rows[0]);
            continue;
          }

          // Check for special shift (holiday/weekend)
          let specialShift = false;
          let specialReason = null;
          if (isHoliday) {
            specialShift = true;
            specialReason = "holiday";
          } else if (isWeekend) {
            specialShift = true;
            specialReason = "weekend";
          }

          // Create shift
          const shiftStart = new Date(`${dateStr}T${template.start_time}`);
          const shiftEnd = new Date(`${dateStr}T${template.end_time}`);
          
          // Handle overnight shifts
          if (shiftEnd <= shiftStart) {
            shiftEnd.setDate(shiftEnd.getDate() + 1);
          }

          const result = await client.query(
            `INSERT INTO shifts (employee_id, shift_template_id, shift_date, start_time, end_time, status, is_special_shift, special_reason)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING *`,
            [employeeId, shift_template_id, dateStr, shiftStart, shiftEnd, "scheduled", specialShift, specialReason]
          );
          createdShifts.push(result.rows[0]);
        } catch (err: any) {
          errors.push({ employeeId, date: dateStr, error: err.message });
        }
      }
    }

    await client.query("COMMIT");

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      action: "SHIFTS_BULK_CREATED",
      entity_type: "shift",
      new_values: {
        employee_count: employee_ids.length,
        shift_count: createdShifts.length,
        start_date,
        end_date,
      },
      ...metadata,
    });

    res.status(201).json({ 
      message: `Created ${createdShifts.length} shifts`,
      shifts: createdShifts,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Bulk create shifts error:", error);
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

// Get shifts (role-based filtering)
router.get("/", authenticate, async (req: AuthRequest, res) => {
  try {
    const userRole = (req.user?.role || "employee") as string;
    const startDate = getParamAsString(req.query.startDate as any);
    const endDate = getParamAsString(req.query.endDate as any);
    
    let query = "SELECT * FROM shifts WHERE 1=1";
    const params: any[] = [];

    // Employees can only see their own shifts
    if (userRole === "employee") {
      const employeeResult = await pool.query(
        "SELECT id FROM employees WHERE user_id = $1",
        [req.userId]
      );
      
      if (employeeResult.rows.length === 0) {
        return res.json([]);
      }
      
      const employeeId = employeeResult.rows[0].id;
      params.push(employeeId);
      query += ` AND employee_id = $${params.length}`;
    } else if (userRole === "manager") {
      // Managers see only their subordinates' shifts
      const managerResult = await pool.query(
        "SELECT id FROM employees WHERE user_id = $1",
        [req.userId]
      );
      
      if (managerResult.rows.length > 0) {
        const managerEmployeeId = managerResult.rows[0].id;
        params.push(managerEmployeeId);
        query += ` AND employee_id IN (
          SELECT id FROM employees WHERE manager_id = $${params.length}
        )`;
      } else {
        // Manager has no employee record, return empty
        return res.json([]);
      }
    }
    // Admin sees all shifts (no additional filter)

    if (startDate) {
      params.push(startDate);
      query += ` AND shift_date >= $${params.length}`;
    }
    if (endDate) {
      params.push(endDate);
      query += ` AND shift_date <= $${params.length}`;
    }

    query += " ORDER BY shift_date ASC";

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get roster by date (all employees with their shifts for a specific date)
router.get("/by-date/:date", authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT s.*, 
              e.full_name as employee_name,
              e.employee_id as employee_code,
              e.department,
              st.name as shift_template_name,
              st.start_time as template_start_time,
              st.end_time as template_end_time,
              st.expected_working_hours
       FROM shifts s
       JOIN employees e ON s.employee_id = e.id
       LEFT JOIN shift_templates st ON s.shift_template_id = st.id
       WHERE s.shift_date = $1 AND s.status != 'cancelled'
       ORDER BY e.full_name ASC, s.start_time ASC`,
      [req.params.date]
    );
    res.json(result.rows);
  } catch (error: any) {
    console.error("Get roster by date error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get roster by shift template and date (who is on this shift today)
router.get("/by-template/:templateId", authenticate, async (req, res) => {
  try {
    const date = getParamAsString(req.query.date as any);
    const targetDate = date || new Date().toISOString().split("T")[0];
    
    const result = await pool.query(
      `SELECT s.*, 
              e.full_name as employee_name,
              e.employee_id as employee_code,
              e.department,
              e.designation,
              st.name as shift_template_name,
              st.expected_working_hours
       FROM shifts s
       JOIN employees e ON s.employee_id = e.id
       LEFT JOIN shift_templates st ON s.shift_template_id = st.id
       WHERE s.shift_template_id = $1 
       AND s.shift_date = $2 
       AND s.status != 'cancelled'
       ORDER BY e.full_name ASC`,
      [req.params.templateId, targetDate]
    );
    res.json(result.rows);
  } catch (error: any) {
    console.error("Get roster by template error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Create shift (Admin and Manager only)
router.post("/", authenticate, async (req: AuthRequest, res) => {
  const userRole = (req.user?.role || "employee") as string;
  if (userRole !== "admin" && userRole !== "manager") {
    return res.status(403).json({ error: "Only admins and managers can create shifts" });
  }
  
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { employee_id, shift_template_id, shift_date, start_time, end_time, status } = req.body;

    if (!employee_id || !shift_template_id || !shift_date) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "employee_id, shift_template_id, and shift_date are required" });
    }

    // Validate date is not in past
    const shiftDate = new Date(shift_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (shiftDate < today) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Cannot assign shifts in the past" });
    }

    // Validate employee exists and is active
    const employeeResult = await client.query(
      "SELECT id, status FROM employees WHERE id = $1",
      [employee_id]
    );
    if (employeeResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Employee not found" });
    }
    if (employeeResult.rows[0].status !== "active") {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Cannot assign shift to inactive employee" });
    }

    // Get template to get start_time and end_time if not provided
    let finalStartTime = start_time;
    let finalEndTime = end_time;

    if (!finalStartTime || !finalEndTime) {
      const templateResult = await client.query(
        "SELECT start_time, end_time FROM shift_templates WHERE id = $1",
        [shift_template_id]
      );

      if (templateResult.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "Shift template not found" });
      }

      finalStartTime = finalStartTime || templateResult.rows[0].start_time;
      finalEndTime = finalEndTime || templateResult.rows[0].end_time;
    }

    // Build datetime for start and end
    const shiftStart = new Date(`${shift_date}T${finalStartTime}`);
    const shiftEnd = new Date(`${shift_date}T${finalEndTime}`);
    
    // Handle overnight shifts
    if (shiftEnd <= shiftStart) {
      shiftEnd.setDate(shiftEnd.getDate() + 1);
    }

    // Check for overlapping shifts
    const overlapCheck = await client.query(
      `SELECT id, shift_date, start_time, end_time 
       FROM shifts 
       WHERE employee_id = $1 
       AND shift_date = $2 
       AND status != 'cancelled'
       AND (
         (start_time <= $3 AND end_time > $3) OR
         (start_time < $4 AND end_time >= $4) OR
         (start_time >= $3 AND end_time <= $4)
       )`,
      [employee_id, shift_date, shiftStart, shiftEnd]
    );

    if (overlapCheck.rows.length > 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ 
        error: "Shift overlaps with existing shift on the same date",
        existing_shift: overlapCheck.rows[0],
      });
    }

    // Create shift
    const result = await client.query(
      `INSERT INTO shifts (employee_id, shift_template_id, shift_date, start_time, end_time, status)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [employee_id, shift_template_id, shift_date, shiftStart, shiftEnd, status || "scheduled"]
    );

    await client.query("COMMIT");

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      employee_id: employee_id,
      action: "SHIFT_CREATED",
      entity_type: "shift",
      entity_id: result.rows[0].id,
      new_values: {
        shift_date,
        start_time: shiftStart,
        end_time: shiftEnd,
        status: status || "scheduled",
      },
      ...metadata,
    });

    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Create shift error:", error);
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

// Update shift (Admin and Manager only)
router.put("/:id", authenticate, async (req: AuthRequest, res) => {
  const userRole = (req.user?.role || "employee") as string;
  if (userRole !== "admin" && userRole !== "manager") {
    return res.status(403).json({ error: "Only admins and managers can update shifts" });
  }
  
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Get existing shift
    const existingResult = await client.query(
      "SELECT * FROM shifts WHERE id = $1",
      [getParamAsString(req.params.id as any)]
    );

    if (existingResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Shift not found" });
    }

    const existing = existingResult.rows[0];
    const { employee_id, shift_template_id, shift_date, start_time, end_time, status } = req.body;

    // Validate status transition
    if (status !== undefined) {
      const validTransitions: Record<string, string[]> = {
        scheduled: ["active", "cancelled"],
        active: ["completed", "cancelled"],
        completed: [], // Cannot change from completed
        cancelled: [], // Cannot change from cancelled
      };

      const allowedStatuses = validTransitions[existing.status] || [];
      if (allowedStatuses.length > 0 && !allowedStatuses.includes(status)) {
        await client.query("ROLLBACK");
        return res.status(400).json({ 
          error: `Cannot change status from ${existing.status} to ${status}. Valid transitions: ${allowedStatuses.join(", ")}` 
        });
      }
    }

    // Build update query dynamically
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (employee_id !== undefined) {
      updates.push(`employee_id = $${paramIndex}`);
      values.push(employee_id);
      paramIndex++;
    }
    if (shift_template_id !== undefined) {
      updates.push(`shift_template_id = $${paramIndex}`);
      values.push(shift_template_id);
      paramIndex++;
    }
    if (shift_date !== undefined) {
      // Validate date is not in past
      const shiftDate = new Date(shift_date);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (shiftDate < today) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "Cannot assign shifts in the past" });
      }
      updates.push(`shift_date = $${paramIndex}`);
      values.push(shift_date);
      paramIndex++;
    }
    if (start_time !== undefined) {
      updates.push(`start_time = $${paramIndex}`);
      values.push(start_time);
      paramIndex++;
    }
    if (end_time !== undefined) {
      updates.push(`end_time = $${paramIndex}`);
      values.push(end_time);
      paramIndex++;
    }
    if (status !== undefined) {
      updates.push(`status = $${paramIndex}`);
      values.push(status);
      paramIndex++;
    }

    if (updates.length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "No fields to update" });
    }

    // Check for overlaps if date or times changed
    if (shift_date || start_time || end_time) {
      const finalDate = shift_date || existing.shift_date;
      const finalStart = start_time || existing.start_time;
      const finalEnd = end_time || existing.end_time;
      const finalEmployee = employee_id || existing.employee_id;

      const overlapCheck = await client.query(
        `SELECT id FROM shifts 
         WHERE employee_id = $1 
         AND shift_date = $2 
         AND id != $3
         AND status != 'cancelled'
         AND (
           (start_time <= $4 AND end_time > $4) OR
           (start_time < $5 AND end_time >= $5) OR
           (start_time >= $4 AND end_time <= $5)
         )`,
        [finalEmployee, finalDate, req.params.id, finalStart, finalEnd]
      );

      if (overlapCheck.rows.length > 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "Updated shift would overlap with existing shift" });
      }
    }

    updates.push(`updated_at = NOW()`);
    values.push(req.params.id);
    const idParam = `$${paramIndex}`;

    const result = await client.query(
      `UPDATE shifts SET ${updates.join(", ")} WHERE id = ${idParam} RETURNING *`,
      values
    );

    await client.query("COMMIT");

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      employee_id: result.rows[0].employee_id,
      action: "SHIFT_UPDATED",
      entity_type: "shift",
      entity_id: result.rows[0].id,
      old_values: existing,
      new_values: result.rows[0],
      ...metadata,
    });

    res.json(result.rows[0]);
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Update shift error:", error);
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

// Delete shift (Admin and Manager only)
router.delete("/:id", authenticate, async (req: AuthRequest, res) => {
  const userRole = (req.user?.role || "employee") as string;
  if (userRole !== "admin" && userRole !== "manager") {
    return res.status(403).json({ error: "Only admins and managers can delete shifts" });
  }
  
  try {
    // Get shift before deletion for audit
    const existingResult = await pool.query("SELECT * FROM shifts WHERE id = $1", [req.params.id]);
    
    const result = await pool.query("DELETE FROM shifts WHERE id = $1 RETURNING *", [
      getParamAsString(req.params.id as any),
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Shift not found" });
    }

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      employee_id: result.rows[0].employee_id,
      action: "SHIFT_DELETED",
      entity_type: "shift",
      entity_id: getParamAsString(req.params.id),
      old_values: existingResult.rows[0],
      ...metadata,
    });

    res.json({ message: "Shift deleted successfully" });
  } catch (error: any) {
    console.error("Delete shift error:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
