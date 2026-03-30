import express from "express";
import { pool } from "../db/connection.js";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { requireManagerOrAdmin } from "../middleware/authorize.js";
import { attendanceCorrectionService } from "../services/attendanceCorrection.js";
import { auditService, getRequestMetadata } from "../services/audit.js";

const router = express.Router();

const devLog = (...args: any[]) => {
  if (process.env.NODE_ENV !== "production") console.log(...args);
};
const getParamAsString = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0] || "";
  return value || "";
};

// Debug: Log that this route file is being loaded
devLog("✅ [ATTENDANCE-CORRECTIONS] Route file loaded successfully");

/**
 * POST /api/attendance-corrections
 * Create a new attendance correction request (Employee only)
 */
router.post("/", authenticate, async (req: AuthRequest, res) => {
  devLog("✅ [ATTENDANCE-CORRECTIONS] POST / route hit");
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    // Get employee ID
    const employeeResult = await pool.query(
      "SELECT id FROM employees WHERE user_id = $1",
      [userId]
    );

    if (employeeResult.rows.length === 0) {
      return res.status(404).json({ error: "Employee record not found" });
    }

    const employeeId = employeeResult.rows[0].id;
    const { 
      attendance_id, 
      request_date, 
      correction_type,
      corrected_time,
      current_status, 
      requested_status, 
      reason, 
      supporting_notes 
    } = req.body;

    // Validation
    if (!request_date || !reason) {
      return res.status(400).json({
        error: "Missing required fields: request_date, reason",
      });
    }

    // Validate correction type
    const validCorrectionType = correction_type || "status";
    if (!["in_time", "out_time", "status"].includes(validCorrectionType)) {
      return res.status(400).json({
        error: "Invalid correction_type. Must be: in_time, out_time, or status",
      });
    }

    // Validate based on correction type
    if (validCorrectionType === "in_time" || validCorrectionType === "out_time") {
      if (!corrected_time) {
        return res.status(400).json({
          error: `corrected_time is required for ${validCorrectionType} corrections`,
        });
      }
      // Validate time format (HH:mm)
      const timeRegex = /^([0-1][0-9]|2[0-3]):[0-5][0-9]$/;
      if (!timeRegex.test(corrected_time)) {
        return res.status(400).json({
          error: "corrected_time must be in HH:mm format (e.g., 09:30)",
        });
      }
    } else if (validCorrectionType === "status") {
      if (!current_status || !requested_status) {
        return res.status(400).json({
          error: "Missing required fields for status correction: current_status, requested_status",
        });
      }
      if (current_status === requested_status) {
        return res.status(400).json({
          error: "Requested status must be different from current status",
        });
      }
    }

    // Check if date is in the future
    const requestDate = new Date(request_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (requestDate > today) {
      return res.status(400).json({ error: "Cannot request correction for future dates" });
    }

    // Check if date is too old (e.g., more than 30 days)
    const daysDiff = Math.floor((today.getTime() - requestDate.getTime()) / (1000 * 60 * 60 * 24));
    if (daysDiff > 30) {
      return res.status(400).json({ error: "Cannot request correction for dates older than 30 days" });
    }

    // Check if already has pending request for this date
    const hasPending = await attendanceCorrectionService.hasPendingRequestForDate(
      employeeId,
      request_date
    );
    if (hasPending) {
      return res.status(400).json({
        error: "You already have a pending correction request for this date",
      });
    }

    // Get current status from attendance record if not provided
    let finalCurrentStatus = current_status;
    let finalRequestedStatus = requested_status;

    if (validCorrectionType === "in_time" || validCorrectionType === "out_time") {
      // For time corrections, get status from attendance record or default to "present"
      if (attendance_id) {
        const attendanceResult = await pool.query(
          "SELECT status FROM attendance WHERE id = $1",
          [attendance_id]
        );
        if (attendanceResult.rows.length > 0) {
          finalCurrentStatus = attendanceResult.rows[0].status || "present";
        } else {
          finalCurrentStatus = "present";
        }
      } else {
        finalCurrentStatus = "present";
      }
      finalRequestedStatus = finalCurrentStatus; // Status remains the same for time corrections
    }

    // Create the request
    const request = await attendanceCorrectionService.createRequest({
      employeeId,
      attendanceId: attendance_id || undefined,
      requestDate: request_date,
      correctionType: validCorrectionType as "in_time" | "out_time" | "status",
      correctedTime: corrected_time,
      currentStatus: finalCurrentStatus,
      requestedStatus: finalRequestedStatus,
      reason,
      supportingNotes: supporting_notes,
    });

    // Audit log
    await auditService.log({
      action: "attendance_correction_request_created",
      entity_type: "attendance_correction_request",
      entity_id: request.id,
      user_id: userId,
      new_values: {
        request_date,
        correction_type: validCorrectionType,
        corrected_time,
        current_status: finalCurrentStatus,
        requested_status: finalRequestedStatus,
      },
      ...getRequestMetadata(req),
    });

    res.status(201).json(request);
  } catch (error: any) {
    console.error("Create attendance correction request error:", error);
    res.status(500).json({
      error: process.env.NODE_ENV === "development" ? error.message : "Internal server error",
    });
  }
});

/**
 * GET /api/attendance-corrections/my-requests
 * Get current employee's correction requests
 */
router.get("/my-requests", authenticate, async (req: AuthRequest, res) => {
  devLog("✅ [ATTENDANCE-CORRECTIONS] GET /my-requests route hit");
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    // Get employee ID
    const employeeResult = await pool.query(
      "SELECT id FROM employees WHERE user_id = $1",
      [userId]
    );

    if (employeeResult.rows.length === 0) {
      return res.json([]);
    }

    const employeeId = employeeResult.rows[0].id;
    const requests = await attendanceCorrectionService.getRequestsByEmployee(employeeId);

    res.json(requests);
  } catch (error: any) {
    console.error("Get my correction requests error:", error);
    res.status(500).json({
      error: process.env.NODE_ENV === "development" ? error.message : "Internal server error",
    });
  }
});

/**
 * GET /api/attendance-corrections/pending
 * Get pending correction requests (Manager/Admin only)
 */
router.get("/pending", authenticate, requireManagerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId;
    const userRole = (req.user?.role || "employee") as string;

    // Get current user's employee ID
    const employeeResult = await pool.query(
      "SELECT id FROM employees WHERE user_id = $1",
      [userId]
    );

    if (employeeResult.rows.length === 0) {
      return res.status(404).json({ error: "Employee record not found" });
    }

    const currentEmployeeId = employeeResult.rows[0].id;

    let requests;
    if (userRole === "admin") {
      // Admin sees all pending requests
      requests = await attendanceCorrectionService.getAllPendingRequests();
    } else {
      // Manager sees only their subordinates' requests
      requests = await attendanceCorrectionService.getPendingRequestsForManager(currentEmployeeId);
    }

    res.json(requests);
  } catch (error: any) {
    console.error("Get pending correction requests error:", error);
    res.status(500).json({
      error: process.env.NODE_ENV === "development" ? error.message : "Internal server error",
    });
  }
});

/**
 * PUT /api/attendance-corrections/:id/approve
 * Approve a correction request (Manager/Admin only)
 */
router.put("/:id/approve", authenticate, requireManagerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId;
    const requestId = getParamAsString(req.params.id);
    const { review_notes } = req.body;

    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    // Get current user's employee ID
    const employeeResult = await pool.query(
      "SELECT id FROM employees WHERE user_id = $1",
      [userId]
    );

    if (employeeResult.rows.length === 0) {
      return res.status(404).json({ error: "Employee record not found" });
    }

    const reviewerId = employeeResult.rows[0].id;

    // Get the request to check permissions
    const request = await attendanceCorrectionService.getRequestById(requestId);
    if (!request) {
      return res.status(404).json({ error: "Request not found" });
    }

    // Check if user has permission to approve this request
    const userRole = (req.user?.role || "employee") as string;
    if (userRole !== "admin") {
      // Manager can approve if:
      // 1) Direct manager of the employee, OR
      // 2) Listed as an approver in employee_approvers
      const directManager = await pool.query(
        "SELECT 1 FROM employees WHERE id = $1 AND manager_id = $2",
        [request.employee_id, reviewerId]
      );
      let approver = { rows: [] as any[] };
      try {
        approver = await pool.query(
          "SELECT 1 FROM employee_approvers WHERE employee_id = $1 AND approver_id = $2",
          [request.employee_id, reviewerId]
        );
      } catch {}

      if (directManager.rows.length === 0 && approver.rows.length === 0) {
        return res.status(403).json({
          error: "You can only approve correction requests for employees you manage or approve",
        });
      }
    }

    // Approve the request
    const result = await attendanceCorrectionService.approveRequest(
      requestId,
      reviewerId,
      review_notes
    );

    // Audit log
    await auditService.log({
      action: "attendance_correction_request_approved",
      entity_type: "attendance_correction_request",
      entity_id: requestId,
      user_id: userId,
      new_values: {
        employee_id: request.employee_id,
        request_date: request.request_date,
      },
      ...getRequestMetadata(req),
    });

    res.json(result);
  } catch (error: any) {
    console.error("Approve correction request error:", error);
    res.status(500).json({
      error: process.env.NODE_ENV === "development" ? error.message : "Internal server error",
    });
  }
});

/**
 * PUT /api/attendance-corrections/:id/reject
 * Reject a correction request (Manager/Admin only)
 */
router.put("/:id/reject", authenticate, requireManagerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId;
    const requestId = getParamAsString(req.params.id);
    const { review_notes } = req.body;

    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    if (!review_notes || review_notes.trim().length === 0) {
      return res.status(400).json({ error: "Review notes are required when rejecting a request" });
    }

    // Get current user's employee ID
    const employeeResult = await pool.query(
      "SELECT id FROM employees WHERE user_id = $1",
      [userId]
    );

    if (employeeResult.rows.length === 0) {
      return res.status(404).json({ error: "Employee record not found" });
    }

    const reviewerId = employeeResult.rows[0].id;

    // Get the request to check permissions
    const request = await attendanceCorrectionService.getRequestById(requestId);
    if (!request) {
      return res.status(404).json({ error: "Request not found" });
    }

    // Check if user has permission to reject this request
    const userRole = (req.user?.role || "employee") as string;
    if (userRole !== "admin") {
      const directManager = await pool.query(
        "SELECT 1 FROM employees WHERE id = $1 AND manager_id = $2",
        [request.employee_id, reviewerId]
      );
      let approver = { rows: [] as any[] };
      try {
        approver = await pool.query(
          "SELECT 1 FROM employee_approvers WHERE employee_id = $1 AND approver_id = $2",
          [request.employee_id, reviewerId]
        );
      } catch {}

      if (directManager.rows.length === 0 && approver.rows.length === 0) {
        return res.status(403).json({
          error: "You can only reject correction requests for employees you manage or approve",
        });
      }
    }

    // Reject the request
    const rejectedRequest = await attendanceCorrectionService.rejectRequest(
      requestId,
      reviewerId,
      review_notes
    );

    // Audit log
    await auditService.log({
      action: "attendance_correction_request_rejected",
      entity_type: "attendance_correction_request",
      entity_id: requestId,
      user_id: userId,
      new_values: {
        employee_id: request.employee_id,
        request_date: request.request_date,
        review_notes,
      },
      ...getRequestMetadata(req),
    });

    res.json(rejectedRequest);
  } catch (error: any) {
    console.error("Reject correction request error:", error);
    res.status(500).json({
      error: process.env.NODE_ENV === "development" ? error.message : "Internal server error",
    });
  }
});

/**
 * PUT /api/attendance-corrections/:id/cancel
 * Cancel a pending correction request (Employee only)
 */
router.put("/:id/cancel", authenticate, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId;
    const requestId = getParamAsString(req.params.id);

    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    // Get employee ID
    const employeeResult = await pool.query(
      "SELECT id FROM employees WHERE user_id = $1",
      [userId]
    );

    if (employeeResult.rows.length === 0) {
      return res.status(404).json({ error: "Employee record not found" });
    }

    const employeeId = employeeResult.rows[0].id;

    // Cancel the request
    const cancelledRequest = await attendanceCorrectionService.cancelRequest(requestId, employeeId);

    // Audit log
    await auditService.log({
      action: "attendance_correction_request_cancelled",
      entity_type: "attendance_correction_request",
      entity_id: requestId,
      user_id: userId,
      ...getRequestMetadata(req),
    });

    res.json(cancelledRequest);
  } catch (error: any) {
    console.error("Cancel correction request error:", error);
    if (error.message.includes("not found") || error.message.includes("cannot be cancelled")) {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({
      error: process.env.NODE_ENV === "development" ? error.message : "Internal server error",
    });
  }
});

/**
 * GET /api/attendance-corrections/:id
 * Get a specific correction request
 */
router.get("/:id", authenticate, async (req: AuthRequest, res) => {
  try {
    const userId = req.userId;
    const requestId = getParamAsString(req.params.id);

    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const request = await attendanceCorrectionService.getRequestById(requestId);
    if (!request) {
      return res.status(404).json({ error: "Request not found" });
    }

    // Check permissions - employee can see own requests, manager/admin can see subordinates/all
    const userRole = (req.user?.role || "employee") as string;
    const employeeResult = await pool.query(
      "SELECT id FROM employees WHERE user_id = $1",
      [userId]
    );

    if (employeeResult.rows.length === 0) {
      return res.status(404).json({ error: "Employee record not found" });
    }

    const currentEmployeeId = employeeResult.rows[0].id;

    if (userRole === "employee") {
      // Employee can only see own requests
      if (request.employee_id !== currentEmployeeId) {
        return res.status(403).json({ error: "Access denied" });
      }
    } else if (userRole !== "admin") {
      // Manager can only see requests from subordinates
      const subordinateCheck = await pool.query(
        "SELECT id FROM employees WHERE id = $1 AND manager_id = $2",
        [request.employee_id, currentEmployeeId]
      );

      if (subordinateCheck.rows.length === 0) {
        return res.status(403).json({ error: "Access denied" });
      }
    }

    res.json(request);
  } catch (error: any) {
    console.error("Get correction request error:", error);
    res.status(500).json({
      error: process.env.NODE_ENV === "development" ? error.message : "Internal server error",
    });
  }
});

export default router;
