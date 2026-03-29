import express from "express";
import { pool } from "../db/connection.js";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { requireAttendanceReconciliationPermission, requireAdmin } from "../middleware/authorize.js";
import { auditService, getRequestMetadata } from "../services/audit.js";
import { notificationService } from "./notifications.js";

const router = express.Router();
const getParamAsString = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0] || "";
  return value || "";
};

// Get reconciliation requests (Admin/Manager see all, Approvers see assigned employees, Employees see own)
router.get("/", authenticate, async (req: AuthRequest, res) => {
  try {
    const userRole = (req.user?.role || "employee") as string;
    const { employeeId, status, startDate, endDate } = req.query;
    let query = `
      SELECT ar.*, 
             e.full_name as employee_name,
             e.employee_id as employee_code,
             st.name as shift_name
      FROM attendance_reconciliations ar
      JOIN employees e ON ar.employee_id = e.id
      LEFT JOIN shifts s ON ar.shift_id = s.id
      LEFT JOIN shift_templates st ON s.shift_template_id = st.id
      WHERE 1=1
    `;
    const params: any[] = [];

    // If employee role, only show their own
    if (userRole === "employee" && !employeeId) {
      const employeeResult = await pool.query(
        "SELECT id FROM employees WHERE user_id = $1",
        [req.userId]
      );
      if (employeeResult.rows.length > 0) {
        params.push(employeeResult.rows[0].id);
        query += ` AND ar.employee_id = $${params.length}`;
      } else {
        return res.json([]);
      }
    } else if (userRole !== "admin" && userRole !== "manager") {
      // Approver: Only show requests for assigned employees
      const employeeResult = await pool.query(
        "SELECT id FROM employees WHERE user_id = $1",
        [req.userId]
      );
      if (employeeResult.rows.length > 0) {
        const approverEmployeeId = employeeResult.rows[0].id;
        // Get assigned employees
        const assignedResult = await pool.query(
          "SELECT employee_id FROM employee_approvers WHERE approver_id = $1 AND can_reconcile_attendance = true",
          [approverEmployeeId]
        );
        if (assignedResult.rows.length > 0) {
          const assignedIds = assignedResult.rows.map(r => r.employee_id);
          params.push(assignedIds);
          query += ` AND ar.employee_id = ANY($${params.length})`;
        } else {
          return res.json([]);
        }
      } else {
        return res.json([]);
      }
    } else if (employeeId) {
      params.push(employeeId);
      query += ` AND ar.employee_id = $${params.length}`;
    }

    if (status) {
      params.push(status);
      query += ` AND ar.status = $${params.length}`;
    }

    if (startDate) {
      params.push(startDate);
      query += ` AND ar.date >= $${params.length}`;
    }
    if (endDate) {
      params.push(endDate);
      query += ` AND ar.date <= $${params.length}`;
    }

    query += " ORDER BY ar.created_at DESC";

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error: any) {
    console.error("Get reconciliation requests error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get reconciliation by ID
router.get("/:id", authenticate, async (req: AuthRequest, res) => {
  try {
    const result = await pool.query(
      `SELECT ar.*, 
              e.full_name as employee_name,
              e.employee_id as employee_code,
              a.date as attendance_date,
              st.name as shift_name
       FROM attendance_reconciliations ar
       JOIN employees e ON ar.employee_id = e.id
       LEFT JOIN attendance a ON ar.attendance_id = a.id
       LEFT JOIN shifts s ON ar.shift_id = s.id
       LEFT JOIN shift_templates st ON s.shift_template_id = st.id
       WHERE ar.id = $1`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Reconciliation request not found" });
    }

    res.json(result.rows[0]);
  } catch (error: any) {
    console.error("Get reconciliation error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Submit attendance reconciliation request (Employees can submit for themselves)
router.post("/", authenticate, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const userRole = (req.user?.role || "employee") as string;
    const {
      attendance_id,
      employee_id,
      reason,
      new_clock_in,
      new_clock_out,
      new_hours_worked,
      new_status,
    } = req.body;

    if (!reason) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Reason is required for reconciliation" });
    }

    // Employees can only create for themselves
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
    } else if (!employee_id) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "employee_id is required" });
    }

    // Get existing attendance record
    let attendanceRecord = null;
    if (attendance_id) {
      const attendanceResult = await client.query(
        "SELECT * FROM attendance WHERE id = $1 AND employee_id = $2",
        [attendance_id, finalEmployeeId]
      );
      if (attendanceResult.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "Attendance record not found" });
      }
      attendanceRecord = attendanceResult.rows[0];
    } else {
      // Get latest attendance for employee if no ID provided
      const latestResult = await client.query(
        "SELECT * FROM attendance WHERE employee_id = $1 ORDER BY date DESC LIMIT 1",
        [finalEmployeeId]
      );
      if (latestResult.rows.length > 0) {
        attendanceRecord = latestResult.rows[0];
      }
    }

    if (!attendanceRecord) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "No attendance record found to reconcile" });
    }

    // Get shift information from attendance record (auto-fill)
    const shiftId = attendanceRecord.shift_id;
    const reconciliationDate = attendanceRecord.date;

    // Get current user's employee ID for reconciled_by
    const currentEmployeeResult = await client.query(
      "SELECT id FROM employees WHERE user_id = $1",
      [req.userId]
    );
    const reconciledByEmployeeId = currentEmployeeResult.rows.length > 0 
      ? currentEmployeeResult.rows[0].id 
      : null;

    // Get attachment if provided
    const { attachment_url, attachment_file_id } = req.body;

    // Create reconciliation request with date and shift_id (auto-filled)
    const result = await client.query(
      `INSERT INTO attendance_reconciliations 
       (attendance_id, employee_id, date, shift_id, reconciled_by, reconciled_by_user_id, reason,
        old_clock_in, new_clock_in, old_clock_out, new_clock_out,
        old_hours_worked, new_hours_worked, old_status, new_status, status,
        attachment_url, attachment_file_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'pending', $16, $17)
       RETURNING *`,
      [
        attendanceRecord.id,
        finalEmployeeId,
        reconciliationDate,
        shiftId,
        reconciledByEmployeeId,
        req.userId,
        reason,
        attendanceRecord.clock_in,
        new_clock_in || attendanceRecord.clock_in,
        attendanceRecord.clock_out,
        new_clock_out || attendanceRecord.clock_out,
        attendanceRecord.hours_worked,
        new_hours_worked !== undefined ? new_hours_worked : attendanceRecord.hours_worked,
        attendanceRecord.status,
        new_status || attendanceRecord.status,
        attachment_url || null,
        attachment_file_id || null,
      ]
    );

    await client.query("COMMIT");

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      employee_id: finalEmployeeId,
      action: "ATTENDANCE_RECONCILIATION_REQUESTED",
      entity_type: "attendance_reconciliation",
      entity_id: result.rows[0].id,
      new_values: {
        attendance_id: attendanceRecord.id,
        reason,
        changes: {
          clock_in: new_clock_in ? "changed" : "unchanged",
          clock_out: new_clock_out ? "changed" : "unchanged",
          hours_worked: new_hours_worked !== undefined ? "changed" : "unchanged",
          status: new_status ? "changed" : "unchanged",
        },
      },
      ...metadata,
    });

    // Notify approvers
    const approversResult = await client.query(
      `SELECT ea.approver_id, e.user_id as approver_user_id, e.full_name as approver_name
       FROM employee_approvers ea
       JOIN employees e ON ea.approver_id = e.id
       WHERE ea.employee_id = $1 AND ea.can_reconcile_attendance = true`,
      [finalEmployeeId]
    );

    const employeeResult = await client.query(
      "SELECT full_name FROM employees WHERE id = $1",
      [finalEmployeeId]
    );

    for (const approver of approversResult.rows) {
      notificationService.create({
        user_id: approver.approver_user_id,
        employee_id: finalEmployeeId,
        type: "attendance_reconciliation_pending",
        title: "Attendance Reconciliation Request",
        message: `${employeeResult.rows[0].full_name} has requested attendance reconciliation`,
        link: `/attendance/reconciliation/${result.rows[0].id}`,
        sendEmail: true,
      }).catch(console.error);
    }

    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Create reconciliation request error:", error);
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

// Approve/reject reconciliation request
router.put("/:id/status", authenticate, requireAttendanceReconciliationPermission, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const userRole = (req.user?.role || "employee") as string;
    const { status, approval_comments, is_admin_override } = req.body;

    if (!status || !["approved", "rejected"].includes(status)) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Status must be 'approved' or 'rejected'" });
    }

    // Get reconciliation request
    const reconResult = await client.query(
      `SELECT ar.*, e.user_id as employee_user_id, e.full_name as employee_name
       FROM attendance_reconciliations ar
       JOIN employees e ON ar.employee_id = e.id
       WHERE ar.id = $1`,
      [req.params.id]
    );

    if (reconResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Reconciliation request not found" });
    }

    const reconciliation = reconResult.rows[0];

    if (reconciliation.status !== "pending") {
      await client.query("ROLLBACK");
      return res.status(400).json({ 
        error: `Reconciliation request is already ${reconciliation.status}` 
      });
    }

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

    // Check if user is assigned as approver for this employee (unless admin override)
    if (!is_admin_override && userRole !== "admin" && userRole !== "manager") {
      const approverCheck = await client.query(
        `SELECT id FROM employee_approvers 
         WHERE employee_id = $1 AND approver_id = $2 AND can_reconcile_attendance = true`,
        [reconciliation.employee_id, approverEmployeeId]
      );

      if (approverCheck.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(403).json({ 
          error: "You are not assigned as an approver for this employee" 
        });
      }
    }

    // Update reconciliation status
    await client.query(
      `UPDATE attendance_reconciliations 
       SET status = $1, approver_id = $2, approver_user_id = $3, 
           approval_comments = $4, approved_at = NOW(), updated_at = NOW()
       WHERE id = $5`,
      [status, approverEmployeeId, req.userId, approval_comments || null, req.params.id]
    );

    // If approved, update attendance record
    if (status === "approved" && reconciliation.attendance_id) {
      const updates: string[] = [];
      const values: any[] = [];
      let paramIndex = 1;

      if (reconciliation.new_clock_in !== reconciliation.old_clock_in) {
        updates.push(`clock_in = $${paramIndex}`);
        values.push(reconciliation.new_clock_in);
        paramIndex++;
      }

      if (reconciliation.new_clock_out !== reconciliation.old_clock_out) {
        updates.push(`clock_out = $${paramIndex}`);
        values.push(reconciliation.new_clock_out);
        paramIndex++;
      }

      if (reconciliation.new_hours_worked !== reconciliation.old_hours_worked) {
        updates.push(`hours_worked = $${paramIndex}`);
        values.push(reconciliation.new_hours_worked);
        paramIndex++;
      }

      if (reconciliation.new_status !== reconciliation.old_status) {
        updates.push(`status = $${paramIndex}`);
        values.push(reconciliation.new_status);
        paramIndex++;
      }

      if (updates.length > 0) {
        updates.push(`updated_at = NOW()`);
        values.push(reconciliation.attendance_id);
        const idParam = `$${paramIndex}`;

        await client.query(
          `UPDATE attendance SET ${updates.join(", ")} WHERE id = ${idParam}`,
          values
        );
      }
    }

    await client.query("COMMIT");

    // Notify employee
    if (reconciliation.employee_user_id) {
      const statusMessage = status === "approved" 
        ? "Your attendance reconciliation request has been approved"
        : `Your attendance reconciliation request has been rejected${approval_comments ? `: ${approval_comments}` : ""}`;

      notificationService.create({
        user_id: reconciliation.employee_user_id,
        employee_id: reconciliation.employee_id,
        type: `attendance_reconciliation_${status}`,
        title: `Attendance Reconciliation ${status === "approved" ? "Approved" : "Rejected"}`,
        message: statusMessage,
        link: `/attendance`,
        sendEmail: true,
      }).catch(console.error);
    }

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      employee_id: reconciliation.employee_id,
      action: `ATTENDANCE_RECONCILIATION_${status.toUpperCase()}`,
      entity_type: "attendance_reconciliation",
      entity_id: getParamAsString(req.params.id),
      old_values: { status: reconciliation.status },
      new_values: { status, approval_comments, is_admin_override },
      ...metadata,
    });

    res.json({ 
      message: `Reconciliation request ${status}`,
      status,
      is_admin_override: is_admin_override || false,
    });
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Approve reconciliation error:", error);
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

// Admin override - approve/reject directly
router.put("/:id/override", authenticate, requireAdmin, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { status, approval_comments } = req.body;

    if (!status || !["approved", "rejected"].includes(status)) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Status must be 'approved' or 'rejected'" });
    }

    // Get reconciliation request
    const reconResult = await client.query(
      `SELECT * FROM attendance_reconciliations WHERE id = $1`,
      [req.params.id]
    );

    if (reconResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Reconciliation request not found" });
    }

    const reconciliation = reconResult.rows[0];

    // Get current user's employee ID
    const currentEmployeeResult = await client.query(
      "SELECT id FROM employees WHERE user_id = $1",
      [req.userId]
    );
    const approverEmployeeId = currentEmployeeResult.rows.length > 0 
      ? currentEmployeeResult.rows[0].id 
      : null;

    // Update reconciliation status
    await client.query(
      `UPDATE attendance_reconciliations 
       SET status = $1, approver_id = $2, approver_user_id = $3, 
           approval_comments = $4, approved_at = NOW(), updated_at = NOW()
       WHERE id = $5`,
      [status, approverEmployeeId, req.userId, approval_comments || "Admin override", req.params.id]
    );

    // If approved, update attendance record and recalculate based on shift (same logic as regular approval)
    if (status === "approved" && reconciliation.attendance_id) {
      // Get shift information for recalculation
      let shiftInfo = null;
      if (reconciliation.shift_id) {
        const shiftResult = await client.query(
          `SELECT s.start_time, s.end_time, st.name as shift_name
           FROM shifts s
           LEFT JOIN shift_templates st ON s.shift_template_id = st.id
           WHERE s.id = $1`,
          [reconciliation.shift_id]
        );
        if (shiftResult.rows.length > 0) {
          shiftInfo = shiftResult.rows[0];
        }
      }

      // If no shift_id, try to get from attendance record
      if (!shiftInfo) {
        const attendanceShiftResult = await client.query(
          `SELECT s.start_time, s.end_time, st.name as shift_name
           FROM attendance a
           LEFT JOIN shifts s ON a.shift_id = s.id
           LEFT JOIN shift_templates st ON s.shift_template_id = st.id
           WHERE a.id = $1`,
          [reconciliation.attendance_id]
        );
        if (attendanceShiftResult.rows.length > 0) {
          shiftInfo = attendanceShiftResult.rows[0];
        }
      }

      // Recalculate hours_worked from new times
      let recalculatedHoursWorked = reconciliation.new_hours_worked;
      let recalculatedLateMinutes: number | null = null;
      let recalculatedEarlyLeaveMinutes: number | null = null;
      let recalculatedStatus = reconciliation.new_status || reconciliation.old_status;

      if (reconciliation.new_clock_in && reconciliation.new_clock_out) {
        const clockIn = new Date(reconciliation.new_clock_in);
        const clockOut = new Date(reconciliation.new_clock_out);
        
        // Recalculate hours_worked
        const diffMs = clockOut.getTime() - clockIn.getTime();
        recalculatedHoursWorked = Math.round((diffMs / (1000 * 60 * 60)) * 100) / 100;

        // Recalculate late_minutes and early_leave_minutes based on shift
        if (shiftInfo) {
          const shiftStart = new Date(shiftInfo.start_time);
          const shiftEnd = new Date(shiftInfo.end_time);
          
          // Get grace period and early leave margin from settings
          const settingsResult = await client.query(
            "SELECT value FROM settings WHERE key = 'work_hours'"
          );
          const gracePeriod = settingsResult.rows.length > 0 
            ? (settingsResult.rows[0].value?.lateGracePeriod || 15)
            : 15;
          const earlyLeaveMargin = settingsResult.rows.length > 0 
            ? (settingsResult.rows[0].value?.earlyLeaveMargin || 15)
            : 15;

          // Calculate late_minutes
          const minutesLate = (clockIn.getTime() - shiftStart.getTime()) / (1000 * 60);
          if (minutesLate > gracePeriod) {
            recalculatedLateMinutes = Math.round(minutesLate);
            if (recalculatedStatus === "present" || recalculatedStatus === reconciliation.old_status) {
              recalculatedStatus = "late";
            }
          }

          // Calculate early_leave_minutes
          const earlyThreshold = new Date(shiftEnd.getTime() - earlyLeaveMargin * 60 * 1000);
          if (clockOut < earlyThreshold) {
            recalculatedEarlyLeaveMinutes = Math.round((shiftEnd.getTime() - clockOut.getTime()) / (1000 * 60));
            if (recalculatedStatus !== "late") {
              recalculatedStatus = "early-leave";
            }
          }
        }
      }

      // Update attendance record with recalculated values
      const updates: string[] = [];
      const values: any[] = [];
      let paramIndex = 1;

      if (reconciliation.new_clock_in !== reconciliation.old_clock_in) {
        updates.push(`clock_in = $${paramIndex}`);
        values.push(reconciliation.new_clock_in);
        paramIndex++;
      }

      if (reconciliation.new_clock_out !== reconciliation.old_clock_out) {
        updates.push(`clock_out = $${paramIndex}`);
        values.push(reconciliation.new_clock_out);
        paramIndex++;
      }

      // Always update hours_worked with recalculated value
      if (recalculatedHoursWorked !== null) {
        updates.push(`hours_worked = $${paramIndex}`);
        values.push(recalculatedHoursWorked);
        paramIndex++;
      }

      // Update late_minutes if recalculated
      if (recalculatedLateMinutes !== null) {
        updates.push(`late_minutes = $${paramIndex}`);
        values.push(recalculatedLateMinutes);
        paramIndex++;
      } else if (reconciliation.new_clock_in !== reconciliation.old_clock_in) {
        // If clock_in changed but no late, clear late_minutes
        updates.push(`late_minutes = NULL`);
      }

      // Update early_leave_minutes if recalculated
      if (recalculatedEarlyLeaveMinutes !== null) {
        updates.push(`early_leave_minutes = $${paramIndex}`);
        values.push(recalculatedEarlyLeaveMinutes);
        paramIndex++;
      } else if (reconciliation.new_clock_out !== reconciliation.old_clock_out) {
        // If clock_out changed but no early leave, clear early_leave_minutes
        updates.push(`early_leave_minutes = NULL`);
      }

      // Update status with recalculated value
      if (recalculatedStatus !== reconciliation.old_status) {
        updates.push(`status = $${paramIndex}`);
        values.push(recalculatedStatus);
        paramIndex++;
      }

      if (updates.length > 0) {
        updates.push(`updated_at = NOW()`);
        values.push(reconciliation.attendance_id);
        const idParam = `$${paramIndex}`;

        await client.query(
          `UPDATE attendance SET ${updates.join(", ")} WHERE id = ${idParam}`,
          values
        );
      }
    }

    await client.query("COMMIT");

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      employee_id: reconciliation.employee_id,
      action: `ATTENDANCE_RECONCILIATION_${status.toUpperCase()}_OVERRIDE`,
      entity_type: "attendance_reconciliation",
      entity_id: getParamAsString(req.params.id),
      old_values: { status: reconciliation.status },
      new_values: { status, approval_comments, is_admin_override: true },
      ...metadata,
    });

    res.json({ 
      message: `Reconciliation request ${status} by admin override`,
      status,
      is_admin_override: true,
    });
  } catch (error: any) {
    await client.query("ROLLBACK");
    console.error("Admin override reconciliation error:", error);
    res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
});

// Export reconciliation log (Admin and Manager only)
router.get("/export", authenticate, async (req: AuthRequest, res) => {
  const userRole = (req.user?.role || "employee") as string;
  if (userRole !== "admin" && userRole !== "manager") {
    return res.status(403).json({ error: "Only admins and managers can export reconciliation logs" });
  }

  try {
    const { startDate, endDate, employeeId, status, format } = req.query;
    let query = `
      SELECT ar.*, 
             e.full_name as employee_name,
             e.employee_id as employee_code,
             a.date as attendance_date,
             st.name as shift_name,
             approver.full_name as approver_name
      FROM attendance_reconciliations ar
      JOIN employees e ON ar.employee_id = e.id
      LEFT JOIN attendance a ON ar.attendance_id = a.id
      LEFT JOIN shifts s ON ar.shift_id = s.id
      LEFT JOIN shift_templates st ON s.shift_template_id = st.id
      LEFT JOIN employees approver ON ar.approver_id = approver.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (startDate) {
      params.push(startDate);
      query += ` AND ar.date >= $${params.length}`;
    }
    if (endDate) {
      params.push(endDate);
      query += ` AND ar.date <= $${params.length}`;
    }
    if (employeeId) {
      params.push(employeeId);
      query += ` AND ar.employee_id = $${params.length}`;
    }
    if (status) {
      params.push(status);
      query += ` AND ar.status = $${params.length}`;
    }

    query += " ORDER BY ar.created_at DESC";

    const result = await pool.query(query, params);
    const records = result.rows;

    const exportFormat = format || "csv";

    if (exportFormat === "csv") {
      // Generate CSV
      const headers = [
        "Date",
        "Employee",
        "Employee Code",
        "Shift",
        "Status",
        "Old Clock In",
        "New Clock In",
        "Old Clock Out",
        "New Clock Out",
        "Old Hours",
        "New Hours",
        "Reason",
        "Approver",
        "Approved At",
        "Comments"
      ];

      const rows = records.map(record => [
        record.date || record.attendance_date || "",
        record.employee_name || "",
        record.employee_code || "",
        record.shift_name || "",
        record.status || "",
        record.old_clock_in ? new Date(record.old_clock_in).toLocaleString() : "",
        record.new_clock_in ? new Date(record.new_clock_in).toLocaleString() : "",
        record.old_clock_out ? new Date(record.old_clock_out).toLocaleString() : "",
        record.new_clock_out ? new Date(record.new_clock_out).toLocaleString() : "",
        record.old_hours_worked || "",
        record.new_hours_worked || "",
        record.reason || "",
        record.approver_name || "",
        record.approved_at ? new Date(record.approved_at).toLocaleString() : "",
        record.approval_comments || ""
      ]);

      const csvContent = [
        headers.join(","),
        ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      ].join("\n");

      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", `attachment; filename="reconciliation-log-${new Date().toISOString().split("T")[0]}.csv"`);
      res.send(csvContent);
    } else if (exportFormat === "json") {
      res.json(records);
    } else {
      res.status(400).json({ error: "Invalid format. Use 'csv' or 'json'" });
    }
  } catch (error: any) {
    console.error("Export reconciliation log error:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
