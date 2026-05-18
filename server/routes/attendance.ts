import express from "express";
import { pool } from "../db/connection.js";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { auditService, getRequestMetadata } from "../services/audit.js";
import { attendanceDateInAppTz, hoursBetweenClock } from "../lib/attendance-time.js";
import {
  ATTENDANCE_SHIFT_JOINS_SQL,
  ATTENDANCE_SHIFT_SELECT_SQL,
  evaluateAttendanceStatus,
  getWorkHoursSettings,
  resolveEmployeeShift,
  type WorkHoursSettings,
} from "../lib/attendance-shift.js";

function enrichAttendanceRow(row: Record<string, any>, settings?: WorkHoursSettings) {
  if (row.date != null) {
    row = { ...row, date: attendanceDateInAppTz(row.date) };
  }
  const hours =
    row.hours_worked != null && row.hours_worked !== ""
      ? Number(row.hours_worked)
      : hoursBetweenClock(row.clock_in, row.clock_out);

  const shift =
    row.shift_start_time && row.shift_end_time
      ? {
          shift_id: row.resolved_shift_id || row.shift_id || null,
          shift_name: row.shift_name || null,
          start_time: new Date(row.shift_start_time),
          end_time: new Date(row.shift_end_time),
          shift_date: String(row.date).slice(0, 10),
        }
      : null;

  const status =
    row.status === "leave"
      ? "leave"
      : evaluateAttendanceStatus({
          shift,
          clockIn: row.clock_in,
          clockOut: row.clock_out,
          currentStatus: row.status,
          gracePeriodMinutes: settings?.lateGracePeriod ?? 15,
          earlyLeaveMarginMinutes: settings?.earlyLeaveMargin ?? 15,
        });

  const { resolved_shift_id: _rs, ...rest } = row;
  return {
    ...rest,
    shift_id: row.shift_id || row.resolved_shift_id || null,
    hours_worked: hours != null && !Number.isNaN(hours) ? hours : row.hours_worked,
    status,
  };
}

const router = express.Router();

const devLog = (...args: any[]) => {
  if (process.env.NODE_ENV !== "production") console.log(...args);
};
type RowContainer = { rows: any[] };

// Get attendance by date (role-based filtering)
router.get("/date/:date", authenticate, async (req: AuthRequest, res) => {
  try {
    const userRole = (req.user?.role || "employee") as string;
    const date = req.params.date;
    
    // Employees can only see their own attendance
    if (userRole === "employee") {
      const employeeResult = await pool.query(
        "SELECT id FROM employees WHERE user_id = $1",
        [req.userId]
      );
      
      if (employeeResult.rows.length === 0) {
        return res.json([]);
      }
      
      const employeeId = employeeResult.rows[0].id;
      
      // Get attendance records
      const attendanceResult = await pool.query(
        "SELECT * FROM attendance WHERE date = $1 AND employee_id = $2 ORDER BY clock_in ASC",
        [date, employeeId]
      );
      
      // Check if employee is on approved leave (if no attendance record exists)
      if (attendanceResult.rows.length === 0) {
        const leaveResult = await pool.query(
          `SELECT lr.id, lr.employee_id, lr.start_date, lr.end_date, lr.is_partial
           FROM leave_requests lr
           WHERE lr.employee_id = $1
           AND $2 BETWEEN lr.start_date AND lr.end_date
           AND lr.status = 'approved'
           AND lr.is_partial = false`,
          [employeeId, date]
        );
        
        if (leaveResult.rows.length > 0) {
          // Create a virtual attendance record for leave
          return res.json([{
            id: `leave-${leaveResult.rows[0].id}`,
            employee_id: employeeId,
            shift_id: null,
            date: date,
            clock_in: null,
            clock_out: null,
            location_latitude: null,
            location_longitude: null,
            status: 'leave',
            hours_worked: null,
            notes: 'On approved leave',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          }]);
        }
      }
      
      return res.json(attendanceResult.rows);
    }
    
    // Admin and Manager can see all attendance
    // Get current user's employee record to check if they're a manager
    let managerEmployeeId: string | null = null;
    if (userRole === "manager" || userRole === "admin") {
      const managerResult = await pool.query(
        "SELECT id FROM employees WHERE user_id = $1",
        [req.userId]
      );
      if (managerResult.rows.length > 0) {
        managerEmployeeId = managerResult.rows[0].id;
        // For admin, we don't filter by subordinates, so set to null
        if (userRole === "admin") {
          managerEmployeeId = null;
        }
      }
    }
    
    const workHours = await getWorkHoursSettings(pool);

    // Get all attendance records for the date with employee details + resolved shift
    let attendanceQuery = `SELECT a.*, 
                                 e.full_name as employee_name,
                                 e.employee_id as employee_code,
                                 e.department,
                                 e.email as employee_email,
                                 ${ATTENDANCE_SHIFT_SELECT_SQL}
                          FROM attendance a
                          LEFT JOIN employees e ON a.employee_id = e.id
                          ${ATTENDANCE_SHIFT_JOINS_SQL}
                          WHERE a.date = $1`;
    const attendanceParams: any[] = [date];
    
    // If manager, filter by subordinates
    if (userRole === "manager" && managerEmployeeId) {
      attendanceQuery += ` AND a.employee_id IN (
        SELECT id FROM employees WHERE manager_id = $2
      )`;
      attendanceParams.push(managerEmployeeId);
    }
    
    attendanceQuery += " ORDER BY a.clock_in ASC";
    const attendanceResult = await pool.query(attendanceQuery, attendanceParams);
    
    // Get all employees who are on approved leave for this date (full-day leaves only)
    // Note: is_partial might be NULL for old records, so we check for false or NULL
    let leaveQuery = `SELECT DISTINCT lr.employee_id, lr.id as leave_request_id, lr.start_date, lr.end_date
       FROM leave_requests lr
       WHERE $1::date BETWEEN lr.start_date AND lr.end_date
       AND lr.status = 'approved'
       AND (lr.is_partial = false OR lr.is_partial IS NULL)
       AND NOT EXISTS (
         SELECT 1 FROM attendance a 
         WHERE a.employee_id = lr.employee_id 
         AND a.date = $1::date
       )`;
    const leaveParams: any[] = [date];
    
    // If manager, filter by subordinates
    if (userRole === "manager" && managerEmployeeId) {
      leaveQuery += ` AND lr.employee_id IN (
        SELECT id FROM employees WHERE manager_id = $2
      )`;
      leaveParams.push(managerEmployeeId);
    }
    
    devLog(`[Attendance] Querying leaves for date: ${date}, role: ${userRole}, managerEmployeeId: ${managerEmployeeId}`);
    devLog(`[Attendance] Leave query: ${leaveQuery}`);
    devLog(`[Attendance] Leave params:`, leaveParams);
    
    const leaveResult = await pool.query(leaveQuery, leaveParams);
    
    devLog(`[Attendance] Found ${leaveResult.rows.length} employees on leave`);
    
    // Create virtual attendance records for employees on leave
    const leaveAttendanceRecords = leaveResult.rows.map(leave => ({
      id: `leave-${leave.leave_request_id}`,
      employee_id: leave.employee_id,
      shift_id: null,
      date: date,
      clock_in: null,
      clock_out: null,
      location_latitude: null,
      location_longitude: null,
      status: 'leave',
      hours_worked: null,
      notes: 'On approved leave',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    }));

    // Employees with a rostered shift but no attendance row yet (show shift + absent)
    let scheduledQuery = `
      SELECT s.id AS shift_id,
             s.employee_id,
             s.shift_date AS date,
             s.start_time AS shift_start_time,
             s.end_time AS shift_end_time,
             st.name AS shift_name,
             e.full_name AS employee_name,
             e.employee_id AS employee_code,
             e.department,
             e.email AS employee_email
      FROM shifts s
      JOIN shift_templates st ON st.id = s.shift_template_id
      JOIN employees e ON e.id = s.employee_id
      WHERE s.shift_date = $1::date
        AND s.status <> 'cancelled'
        AND e.status = 'active'
        AND NOT EXISTS (
          SELECT 1 FROM attendance a
          WHERE a.employee_id = s.employee_id AND a.date = $1::date
        )
        AND NOT EXISTS (
          SELECT 1 FROM leave_requests lr
          WHERE lr.employee_id = s.employee_id
            AND $1::date BETWEEN lr.start_date AND lr.end_date
            AND lr.status = 'approved'
            AND (lr.is_partial = false OR lr.is_partial IS NULL)
        )`;
    const scheduledParams: any[] = [date];
    if (userRole === "manager" && managerEmployeeId) {
      scheduledQuery += ` AND s.employee_id IN (
        SELECT id FROM employees WHERE manager_id = $2
      )`;
      scheduledParams.push(managerEmployeeId);
    }
    const scheduledResult = await pool.query(scheduledQuery, scheduledParams);
    const scheduledAttendanceRecords = scheduledResult.rows.map((row) =>
      enrichAttendanceRow(
        {
          id: `scheduled-${row.shift_id}`,
          employee_id: row.employee_id,
          shift_id: row.shift_id,
          date: row.date,
          clock_in: null,
          clock_out: null,
          status: "absent",
          hours_worked: null,
          employee_name: row.employee_name,
          employee_code: row.employee_code,
          department: row.department,
          employee_email: row.employee_email,
          shift_name: row.shift_name,
          shift_start_time: row.shift_start_time,
          shift_end_time: row.shift_end_time,
        },
        workHours
      )
    );
    
    // Merge attendance records with leave records
    const allRecords: Record<string, any>[] = [
      ...attendanceResult.rows.map((r) => enrichAttendanceRow(r, workHours)),
      ...leaveAttendanceRecords,
      ...scheduledAttendanceRecords,
    ];
    
    // Sort by employee_id and clock_in
    allRecords.sort((a, b) => {
      if (a.employee_id !== b.employee_id) {
        return a.employee_id.localeCompare(b.employee_id);
      }
      if (a.clock_in && b.clock_in) {
        return new Date(a.clock_in).getTime() - new Date(b.clock_in).getTime();
      }
      return 0;
    });
    
    res.json(allRecords);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get employee attendance
router.get("/employee/:employeeId", authenticate, async (req: AuthRequest, res) => {
  try {
    const userRole = (req.user?.role || "employee") as string;
    const { startDate, endDate } = req.query;
    
    // Employees can only view their own attendance
    if (userRole === "employee") {
      const employeeResult = await pool.query(
        "SELECT id FROM employees WHERE user_id = $1",
        [req.userId]
      );
      if (employeeResult.rows.length === 0 || employeeResult.rows[0].id !== req.params.employeeId) {
        return res.status(403).json({ error: "You can only view your own attendance" });
      }
    }

    const workHours = await getWorkHoursSettings(pool);
    let query = `SELECT a.*,
                        ${ATTENDANCE_SHIFT_SELECT_SQL}
                 FROM attendance a
                 LEFT JOIN employees e ON e.id = a.employee_id
                 ${ATTENDANCE_SHIFT_JOINS_SQL}
                 WHERE a.employee_id = $1`;
    const params: any[] = [req.params.employeeId];

    if (startDate) {
      query += " AND a.date >= $2";
      params.push(startDate);
      if (endDate) {
        query += " AND a.date <= $3";
        params.push(endDate);
      }
    } else if (endDate) {
      query += " AND a.date <= $2";
      params.push(endDate);
    }

    query += " ORDER BY a.date DESC";

    const result = await pool.query(query, params);
    res.json(result.rows.map((r) => enrichAttendanceRow(r, workHours)));
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Clock in
router.post("/clock-in", authenticate, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { employeeId, latitude, longitude } = req.body;

    if (!employeeId) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "employeeId is required" });
    }

    // SECURITY: Verify employee belongs to authenticated user
    const employeeResult = await client.query(
      "SELECT id, status, user_id FROM employees WHERE id = $1",
      [employeeId]
    );

    if (employeeResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Employee not found" });
    }

    const employee = employeeResult.rows[0];

    // Employees can only clock in for themselves
    const userRole = (req.user?.role || "employee") as string;
    if (userRole === "employee" && employee.user_id !== req.userId) {
      await client.query("ROLLBACK");
      return res.status(403).json({ error: "You can only clock in for yourself" });
    }

    // Check if employee is active
    if (employee.status !== "active") {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Cannot clock in for inactive employee" });
    }

    const now = new Date();
    const date = now.toISOString().split("T")[0];

    // Check if already clocked in today
    const existingAttendance = await client.query(
      "SELECT clock_in, clock_out FROM attendance WHERE employee_id = $1 AND date = $2",
      [employeeId, date]
    );

    if (existingAttendance.rows.length > 0 && existingAttendance.rows[0].clock_in) {
      await client.query("ROLLBACK");
      return res.status(400).json({ 
        error: "Already clocked in today. Please clock out first.",
        existing_clock_in: existingAttendance.rows[0].clock_in,
      });
    }

    // Check if employee is on approved leave for this date
    const leaveCheck = await client.query(
      `SELECT id, is_partial, partial_start_time, partial_end_time
       FROM leave_requests 
       WHERE employee_id = $1 
       AND $2 BETWEEN start_date AND end_date
       AND status = 'approved'`,
      [employeeId, date]
    );

    if (leaveCheck.rows.length > 0 && !leaveCheck.rows[0].is_partial) {
      await client.query("ROLLBACK");
      return res.status(400).json({ 
        error: "Employee is on approved leave for this date. Cannot clock in." 
      });
    }

    // Get employee's shift for today to determine if late
    // First try assigned shift, then fall back to default shift
    let shiftResult: RowContainer = await client.query(
      `SELECT s.id as shift_id, s.start_time, s.end_time, s.shift_date, st.name as shift_name, st.expected_working_hours
       FROM shifts s
       LEFT JOIN shift_templates st ON s.shift_template_id = st.id
       WHERE s.employee_id = $1 AND s.shift_date = $2 AND s.status != 'cancelled'
       ORDER BY s.start_time ASC
       LIMIT 1`,
      [employeeId, date]
    );

    let shiftId: string | null = null;
    let attendanceDate = date; // Use shift_date for overnight shifts

    // If no shift assigned, check for default shift
    if (shiftResult.rows.length === 0) {
      const defaultShiftResult = await client.query(
        `SELECT e.default_shift_template_id, st.start_time, st.end_time, st.name, st.expected_working_hours
         FROM employees e
         LEFT JOIN shift_templates st ON e.default_shift_template_id = st.id
         WHERE e.id = $1 AND e.default_shift_template_id IS NOT NULL`,
        [employeeId]
      );

      if (defaultShiftResult.rows.length > 0) {
        const defaultShift = defaultShiftResult.rows[0];
        // Create a virtual shift for today using default template
        const shiftStart = new Date(`${date}T${defaultShift.start_time}`);
        const shiftEnd = new Date(`${date}T${defaultShift.end_time}`);
        if (shiftEnd <= shiftStart) {
          shiftEnd.setDate(shiftEnd.getDate() + 1);
        }
        shiftResult = {
          rows: [{
            shift_id: null, // No actual shift record for default
            start_time: shiftStart,
            end_time: shiftEnd,
            shift_date: date,
            shift_name: defaultShift.name,
            expected_working_hours: defaultShift.expected_working_hours
          }]
        };
      }
    } else {
      shiftId = shiftResult.rows[0].shift_id;
      // For overnight shifts, use shift_date instead of clock-in date
      const shiftDate = shiftResult.rows[0].shift_date;
      const shiftStart = new Date(shiftResult.rows[0].start_time);
      const shiftEnd = new Date(shiftResult.rows[0].end_time);
      
      // Check if shift crosses midnight
      if (shiftEnd > shiftStart && (shiftEnd.getTime() - shiftStart.getTime()) > 12 * 60 * 60 * 1000) {
        // Likely overnight shift, use shift_date
        attendanceDate = shiftDate;
      } else if (shiftEnd <= shiftStart) {
        // Definitely overnight shift, use shift_date
        attendanceDate = shiftDate;
      }
    }

    let status = "present";
    let isLate = false;
    let lateMinutes: number | null = null;

    if (shiftResult.rows.length > 0) {
      const shift = shiftResult.rows[0];
      const shiftStart = new Date(shift.start_time);
      
      // Get grace period from settings
      const settingsResult = await client.query(
        "SELECT value FROM settings WHERE key = 'work_hours'"
      );
      const gracePeriod = settingsResult.rows.length > 0 
        ? (settingsResult.rows[0].value?.lateGracePeriod || 15)
        : 15;
      
      const minutesLate = (now.getTime() - shiftStart.getTime()) / (1000 * 60);

      if (minutesLate > gracePeriod) {
        status = "late";
        isLate = true;
        lateMinutes = Math.round(minutesLate);
      }
    }

    // Create punch record
    const punchResult = await client.query(
      `INSERT INTO punch_records (employee_id, punch_type, punch_time, location_latitude, location_longitude, device_info)
       VALUES ($1, 'in', $2, $3, $4, $5) RETURNING *`,
      [employeeId, now, latitude || null, longitude || null, req.headers["user-agent"] || null]
    );

    // Upsert attendance record with shift_id and late_minutes
    const attendanceResult = await client.query(
      `INSERT INTO attendance (employee_id, date, clock_in, shift_id, location_latitude, location_longitude, status, late_minutes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (employee_id, date) 
       DO UPDATE SET clock_in = $3, shift_id = $4, location_latitude = $5, location_longitude = $6, status = $7, late_minutes = $8, updated_at = NOW()
       RETURNING *`,
      [employeeId, attendanceDate, now, shiftId, latitude || null, longitude || null, status, lateMinutes]
    );

    await client.query("COMMIT");

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      employee_id: employeeId,
      action: "CLOCK_IN",
      entity_type: "attendance",
      entity_id: attendanceResult.rows[0].id,
      new_values: {
        clock_in: now,
        status,
        is_late: isLate,
      },
      ...metadata,
    });

    res.json({
      attendance: attendanceResult.rows[0],
      punchRecord: punchResult.rows[0],
      isLate,
    });
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Clock in error:", error);
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

// Clock out
router.post("/clock-out", authenticate, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { employeeId, latitude, longitude } = req.body;

    if (!employeeId) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "employeeId is required" });
    }

    // SECURITY: Verify employee belongs to authenticated user
    const employeeResult = await client.query(
      "SELECT id, user_id FROM employees WHERE id = $1",
      [employeeId]
    );

    if (employeeResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Employee not found" });
    }

    const employee = employeeResult.rows[0];

    // Employees can only clock out for themselves
    const userRole = (req.user?.role || "employee") as string;
    if (userRole === "employee" && employee.user_id !== req.userId) {
      await client.query("ROLLBACK");
      return res.status(403).json({ error: "You can only clock out for yourself" });
    }

    const now = new Date();
    const date = now.toISOString().split("T")[0];

    // Get clock in time
    const attendanceResult = await client.query(
      "SELECT clock_in, clock_out FROM attendance WHERE employee_id = $1 AND date = $2",
      [employeeId, date]
    );

    if (attendanceResult.rows.length === 0 || !attendanceResult.rows[0].clock_in) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Must clock in before clocking out" });
    }

    if (attendanceResult.rows[0].clock_out) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Already clocked out today" });
    }

    const clockIn = new Date(attendanceResult.rows[0].clock_in);
    
    // Validate clock out is after clock in
    if (now <= clockIn) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Clock out time must be after clock in time" });
    }

    // Check if employee is on approved leave (partial leave allowed)
    const leaveCheck = await client.query(
      `SELECT id, is_partial FROM leave_requests 
       WHERE employee_id = $1 
       AND $2 BETWEEN start_date AND end_date
       AND status = 'approved'`,
      [employeeId, date]
    );

    if (leaveCheck.rows.length > 0 && !leaveCheck.rows[0].is_partial) {
      await client.query("ROLLBACK");
      return res.status(400).json({ 
        error: "Employee is on approved leave for this date. Cannot clock out." 
      });
    }

    // Get employee's shift for today to check for early leave
    let shiftId: string | null = null;
    let attendanceDate = date;
    let shiftResult: RowContainer = await client.query(
      `SELECT s.end_time, st.name as shift_name
       FROM shifts s
       LEFT JOIN shift_templates st ON s.shift_template_id = st.id
       WHERE s.employee_id = $1 AND s.shift_date = $2 AND s.status != 'cancelled'
       ORDER BY s.start_time ASC
       LIMIT 1`,
      [employeeId, date]
    );

    // If no shift assigned, check for default shift
    if (shiftResult.rows.length === 0) {
      const defaultShiftResult = await client.query(
        `SELECT e.default_shift_template_id, st.end_time, st.name
         FROM employees e
         LEFT JOIN shift_templates st ON e.default_shift_template_id = st.id
         WHERE e.id = $1 AND e.default_shift_template_id IS NOT NULL`,
        [employeeId]
      );

      if (defaultShiftResult.rows.length > 0) {
        const defaultShift = defaultShiftResult.rows[0];
        const shiftEnd = new Date(`${date}T${defaultShift.end_time}`);
        if (shiftEnd <= new Date(`${date}T00:00:00`)) {
          shiftEnd.setDate(shiftEnd.getDate() + 1);
        }
        shiftResult = {
          rows: [{
            end_time: shiftEnd,
            shift_name: defaultShift.name
          }]
        };
      }
    } else {
      shiftId = shiftResult.rows[0].shift_id || null;
      attendanceDate = shiftResult.rows[0].shift_date || date;
    }

    // Calculate hours worked
    const diffMs = now.getTime() - clockIn.getTime();
    const hoursWorked = Math.round((diffMs / (1000 * 60 * 60)) * 100) / 100; // Round to 2 decimals

    // Validate reasonable hours (not negative, not > 24)
    if (hoursWorked < 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Invalid hours calculation" });
    }

    if (hoursWorked > 24) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Hours worked exceeds 24 hours. Please verify times." });
    }

    // Check for early leave
    let isEarlyLeave = false;
    let earlyLeaveMinutes: number | null = null;
    if (shiftResult.rows.length > 0) {
      const shiftEnd = new Date(shiftResult.rows[0].end_time);
      
      // Get early leave margin from settings
      const settingsResult = await client.query(
        "SELECT value FROM settings WHERE key = 'work_hours'"
      );
      const earlyLeaveMargin = settingsResult.rows.length > 0 
        ? (settingsResult.rows[0].value?.earlyLeaveMargin || 15)
        : 15;
      
      const earlyThreshold = new Date(shiftEnd.getTime() - earlyLeaveMargin * 60 * 1000);
      
      if (now < earlyThreshold) {
        isEarlyLeave = true;
        earlyLeaveMinutes = Math.round((shiftEnd.getTime() - now.getTime()) / (1000 * 60));
      }
    }

    // Create punch record
    const punchResult = await client.query(
      `INSERT INTO punch_records (employee_id, punch_type, punch_time, location_latitude, location_longitude, device_info)
       VALUES ($1, 'out', $2, $3, $4, $5) RETURNING *`,
      [employeeId, now, latitude || null, longitude || null, req.headers["user-agent"] || null]
    );

    // Determine status (early-leave if applicable)
    let finalStatus = attendanceResult.rows[0].status || "present";
    if (isEarlyLeave && finalStatus !== "late") {
      finalStatus = "early-leave";
    }

    // Update attendance record with shift_id and early_leave_minutes
    const updateResult = await client.query(
      `UPDATE attendance 
       SET clock_out = $1, hours_worked = $2, status = $3, shift_id = COALESCE($4, shift_id),
           early_leave_minutes = $5,
           location_latitude = COALESCE($6, location_latitude), 
           location_longitude = COALESCE($7, location_longitude), updated_at = NOW()
       WHERE employee_id = $8 AND date = $9
       RETURNING *`,
      [now, hoursWorked, finalStatus, shiftId, earlyLeaveMinutes, latitude || null, longitude || null, employeeId, attendanceDate]
    );

    await client.query("COMMIT");

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      employee_id: employeeId,
      action: "CLOCK_OUT",
      entity_type: "attendance",
      entity_id: updateResult.rows[0].id,
      new_values: {
        clock_out: now,
        hours_worked: hoursWorked,
      },
      ...metadata,
    });

    res.json({
      attendance: updateResult.rows[0],
      punchRecord: punchResult.rows[0],
      isEarlyLeave,
    });
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Clock out error:", error);
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

// Get punch records
router.get("/punch-records/:employeeId", authenticate, async (req: AuthRequest, res) => {
  try {
    const userRole = (req.user?.role || "employee") as string;
    
    // Employees can only view their own punch records
    if (userRole === "employee") {
      const employeeResult = await pool.query(
        "SELECT id FROM employees WHERE user_id = $1",
        [req.userId]
      );
      if (employeeResult.rows.length === 0 || employeeResult.rows[0].id !== req.params.employeeId) {
        return res.status(403).json({ error: "You can only view your own punch records" });
      }
    }

    const { date } = req.query;
    let query = "SELECT * FROM punch_records WHERE employee_id = $1";
    const params: any[] = [req.params.employeeId];

    if (date) {
      query += " AND DATE(punch_time) = $2";
      params.push(date);
    }

    query += " ORDER BY punch_time DESC";

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Update attendance record (Admin and Manager only)
router.put("/:id", authenticate, async (req: AuthRequest, res) => {
  const userRole = (req.user?.role || "employee") as string;
  if (userRole !== "admin" && userRole !== "manager") {
    return res.status(403).json({ error: "Only admins and managers can update attendance records" });
  }
  
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Get existing record for audit
    const existingResult = await client.query(
      "SELECT * FROM attendance WHERE id = $1",
      [req.params.id]
    );

    if (existingResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Attendance record not found" });
    }

    const existing = existingResult.rows[0];
    const { ALLOWED_ATTENDANCE_FIELDS } = await import("../middleware/validation.js");
    const { clock_in, clock_out, status, hours_worked, notes } = req.body;
    
    // Validate allowed fields
    const updates: any = {};
    const allowedFields = ["clock_in", "clock_out", "status", "hours_worked", "notes"];
    
    if (clock_in !== undefined && allowedFields.includes("clock_in")) {
      updates.clock_in = clock_in;
    }
    if (clock_out !== undefined && allowedFields.includes("clock_out")) {
      updates.clock_out = clock_out;
    }
    if (status !== undefined && allowedFields.includes("status")) {
      if (!["present", "absent", "late", "leave", "half-day", "early-leave", "holiday", "weekly-off"].includes(status)) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "Invalid status" });
      }
      updates.status = status;
    }
    if (notes !== undefined && allowedFields.includes("notes")) {
      updates.notes = notes;
    }

    // Calculate hours_worked if both clock_in and clock_out are provided
    if (clock_in && clock_out) {
      const clockInTime = new Date(clock_in);
      const clockOutTime = new Date(clock_out);
      
      if (clockOutTime <= clockInTime) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "Clock out must be after clock in" });
      }
      
      const diffMs = clockOutTime.getTime() - clockInTime.getTime();
      const hoursWorked = Math.round((diffMs / (1000 * 60 * 60)) * 100) / 100;
      
      if (hoursWorked < 0 || hoursWorked > 24) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "Invalid hours calculation" });
      }
      
      updates.hours_worked = hoursWorked;
    } else if (hours_worked !== undefined && allowedFields.includes("hours_worked")) {
      if (hours_worked < 0 || hours_worked > 24) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "Hours worked must be between 0 and 24" });
      }
      updates.hours_worked = hours_worked;
    }

    if (Object.keys(updates).length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "No valid fields to update" });
    }

    // Build safe parameterized query
    const fields: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    for (const [key, value] of Object.entries(updates)) {
      if (allowedFields.includes(key)) {
        fields.push(`${key} = $${paramIndex}`);
        values.push(value);
        paramIndex++;
      }
    }

    values.push(req.params.id);
    const idParam = `$${paramIndex}`;

    const result = await client.query(
      `UPDATE attendance SET ${fields.join(", ")}, updated_at = NOW() WHERE id = ${idParam} RETURNING *`,
      values
    );

    await client.query("COMMIT");

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      employee_id: result.rows[0].employee_id,
      action: "ATTENDANCE_UPDATED",
      entity_type: "attendance",
      entity_id: result.rows[0].id,
      old_values: existing,
      new_values: result.rows[0],
      ...metadata,
    });

    res.json(result.rows[0]);
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Update attendance error:", error);
    res.status(500).json({ 
      error: process.env.NODE_ENV === "development" ? error.message : "Internal server error" 
    });
  } finally {
    client.release();
  }
});

// Mark absent employees for a date (Admin and Manager only)
router.post("/mark-absent/:date", authenticate, async (req: AuthRequest, res) => {
  const userRole = (req.user?.role || "employee") as string;
  if (userRole !== "admin" && userRole !== "manager") {
    return res.status(403).json({ error: "Only admins and managers can mark absent employees" });
  }

  try {
    const result = await pool.query("SELECT mark_absent_employees($1) as marked_count", [req.params.date]);
    const markedCount = result.rows[0].marked_count;
    res.json({ 
      message: `Marked ${markedCount} employees as absent for ${req.params.date}`,
      marked_count: markedCount 
    });
  } catch (error: any) {
    console.error("Mark absent error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Mark holidays and weekly off for a date (Admin and Manager only)
router.post("/mark-holidays-weekly-off/:date", authenticate, async (req: AuthRequest, res) => {
  const userRole = (req.user?.role || "employee") as string;
  if (userRole !== "admin" && userRole !== "manager") {
    return res.status(403).json({ error: "Only admins and managers can mark holidays/weekly off" });
  }

  try {
    const result = await pool.query("SELECT mark_holidays_and_weekly_off($1) as marked_count", [req.params.date]);
    const markedCount = result.rows[0].marked_count;
    res.json({ 
      message: `Marked ${markedCount} employees as holiday/weekly-off for ${req.params.date}`,
      marked_count: markedCount 
    });
  } catch (error: any) {
    console.error("Mark holidays/weekly off error:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
