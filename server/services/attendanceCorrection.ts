import { pool } from "../db/connection.js";

export interface AttendanceCorrectionRequest {
  id: string;
  employee_id: string;
  attendance_id?: string;
  request_date: string;
  correction_type?: "in_time" | "out_time" | "status";
  corrected_time?: string;
  current_status: string;
  requested_status: string;
  reason: string;
  supporting_notes?: string;
  status: "pending" | "approved" | "rejected" | "cancelled";
  reviewed_by?: string;
  reviewed_at?: string;
  review_notes?: string;
  created_at: string;
  updated_at: string;
}

export const attendanceCorrectionService = {
  /**
   * Create a new attendance correction request
   */
  async createRequest(data: {
    employeeId: string;
    attendanceId?: string;
    requestDate: string;
    correctionType?: "in_time" | "out_time" | "status";
    correctedTime?: string;
    currentStatus: string;
    requestedStatus: string;
    reason: string;
    supportingNotes?: string;
  }): Promise<AttendanceCorrectionRequest> {
    const result = await pool.query(
      `INSERT INTO attendance_correction_requests 
       (employee_id, attendance_id, request_date, correction_type, corrected_time, current_status, requested_status, reason, supporting_notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        data.employeeId,
        data.attendanceId || null,
        data.requestDate,
        data.correctionType || "status",
        data.correctedTime || null,
        data.currentStatus,
        data.requestedStatus,
        data.reason,
        data.supportingNotes || null,
      ]
    );
    return result.rows[0];
  },

  /**
   * Get all requests for a specific employee
   */
  async getRequestsByEmployee(employeeId: string): Promise<AttendanceCorrectionRequest[]> {
    const result = await pool.query(
      `SELECT * FROM attendance_correction_requests 
       WHERE employee_id = $1 
       ORDER BY created_at DESC`,
      [employeeId]
    );
    return result.rows;
  },

  /**
   * Get pending requests for a manager's subordinates
   */
  async getPendingRequestsForManager(managerId: string): Promise<AttendanceCorrectionRequest[]> {
    const result = await pool.query(
      `SELECT acr.*, e.full_name as employee_name, e.employee_id as employee_code
       FROM attendance_correction_requests acr
       JOIN employees e ON acr.employee_id = e.id
       WHERE acr.status = 'pending'
       AND e.manager_id = $1
       ORDER BY acr.created_at ASC`,
      [managerId]
    );
    return result.rows;
  },

  /**
   * Get all pending requests (for admins)
   */
  async getAllPendingRequests(): Promise<AttendanceCorrectionRequest[]> {
    const result = await pool.query(
      `SELECT acr.*, e.full_name as employee_name, e.employee_id as employee_code
       FROM attendance_correction_requests acr
       JOIN employees e ON acr.employee_id = e.id
       WHERE acr.status = 'pending'
       ORDER BY acr.created_at ASC`
    );
    return result.rows;
  },

  /**
   * Get a specific request by ID
   */
  async getRequestById(requestId: string): Promise<AttendanceCorrectionRequest | null> {
    const result = await pool.query(
      `SELECT acr.*, e.full_name as employee_name, e.employee_id as employee_code
       FROM attendance_correction_requests acr
       JOIN employees e ON acr.employee_id = e.id
       WHERE acr.id = $1`,
      [requestId]
    );
    return result.rows[0] || null;
  },

  /**
   * Approve a correction request and update the attendance record
   */
  async approveRequest(
    requestId: string,
    reviewerId: string,
    reviewNotes?: string
  ): Promise<{ request: AttendanceCorrectionRequest; attendance: any }> {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      // Get the request
      const requestResult = await client.query(
        `SELECT * FROM attendance_correction_requests WHERE id = $1`,
        [requestId]
      );

      if (requestResult.rows.length === 0) {
        throw new Error("Request not found");
      }

      const request = requestResult.rows[0];

      if (request.status !== "pending") {
        throw new Error("Request is not pending");
      }

      // Update the request status
      await client.query(
        `UPDATE attendance_correction_requests 
         SET status = 'approved', 
             reviewed_by = $1, 
             reviewed_at = NOW(), 
             review_notes = $2,
             updated_at = NOW()
         WHERE id = $3`,
        [reviewerId, reviewNotes || null, requestId]
      );

      // Update or create attendance record
      let attendance;
      const correctionType = request.correction_type || "status";
      const correctedTime = request.corrected_time;

      // Validate and normalize requested_status to match attendance status constraint
      // Allowed values: 'present', 'absent', 'late', 'leave', 'half-day', 'early-leave', 'holiday', 'weekly-off'
      const validAttendanceStatuses = ['present', 'absent', 'late', 'leave', 'half-day', 'early-leave', 'holiday', 'weekly-off'];
      let normalizedStatus = request.requested_status?.toLowerCase().trim();
      
      // Map common variations to valid statuses
      const statusMap: Record<string, string> = {
        // present-like
        'on-time': 'present',
        'ontime': 'present',
        'on time': 'present',
        'on-duty': 'present',
        'onduty': 'present',
        'on duty': 'present',
        'wfh': 'present',
        'work from home': 'present',
        'work-from-home': 'present',
        'remote': 'present',
        'office': 'present',
        // half day
        'halfday': 'half-day',
        'half day': 'half-day',
        // early leave
        'earlyleave': 'early-leave',
        'early leave': 'early-leave',
        'early': 'early-leave',
        // weekly off / holiday
        'weeklyoff': 'weekly-off',
        'weekly off': 'weekly-off',
        'weekend': 'weekly-off',
        'public holiday': 'holiday',
        'holiday': 'holiday',
        // absent/leave variants
        'unpaid leave': 'leave',
        'without pay': 'leave',
        'sick': 'leave',
        'sl': 'leave',
        'al': 'leave',
        'pl': 'leave',
        'lop': 'leave', // loss of pay
        'awol': 'absent',
      };
      
      if (normalizedStatus && statusMap[normalizedStatus]) {
        normalizedStatus = statusMap[normalizedStatus];
      }
      
      // Default to 'present' if status is invalid (strict allow-list)
      if (!normalizedStatus || !validAttendanceStatuses.includes(normalizedStatus)) {
        console.warn(`[AttendanceCorrection] Invalid requested_status: "${request.requested_status}", defaulting to "present"`);
        normalizedStatus = 'present';
      }

      if (request.attendance_id) {
        // Update existing attendance record
        if (correctionType === "in_time" && correctedTime) {
          // Update clock_in time
          const requestDate = new Date(request.request_date + "T00:00:00Z");
          const timeParts = correctedTime.split(":");
          const hours = parseInt(timeParts[0]) || 0;
          const minutes = parseInt(timeParts[1]) || 0;
          const clockInDateTime = new Date(requestDate);
          clockInDateTime.setUTCHours(hours, minutes, 0, 0);

          // Get current clock_out to recalculate hours_worked
          const currentRecord = await client.query(
            "SELECT clock_out FROM attendance WHERE id = $1",
            [request.attendance_id]
          );
          const clockOut = currentRecord.rows[0]?.clock_out;

          let updateQuery = `UPDATE attendance 
             SET clock_in = $1,
                 is_adjusted = true,
                 adjusted_by = $2,
                 adjusted_at = NOW(),
                 correction_request_id = $3,
                 updated_at = NOW()`;

          const updateParams: any[] = [
            clockInDateTime.toISOString(),
            reviewerId,
            requestId,
            request.attendance_id,
          ];

          // Recalculate hours_worked if clock_out exists
          if (clockOut) {
            const clockOutDate = new Date(clockOut);
            const hoursWorked = (clockOutDate.getTime() - clockInDateTime.getTime()) / (1000 * 60 * 60);
            updateQuery += `, hours_worked = $5`;
            updateParams.push(Math.max(0, hoursWorked));
          }

          updateQuery += ` WHERE id = $4 RETURNING *`;

          const updateResult = await client.query(updateQuery, updateParams);
          attendance = updateResult.rows[0];
        } else if (correctionType === "out_time" && correctedTime) {
          // Update clock_out time
          const requestDate = new Date(request.request_date + "T00:00:00Z");
          const timeParts = correctedTime.split(":");
          const hours = parseInt(timeParts[0]) || 0;
          const minutes = parseInt(timeParts[1]) || 0;
          const clockOutDateTime = new Date(requestDate);
          clockOutDateTime.setUTCHours(hours, minutes, 0, 0);

          // Get current clock_in to recalculate hours_worked
          const currentRecord = await client.query(
            "SELECT clock_in FROM attendance WHERE id = $1",
            [request.attendance_id]
          );
          const clockIn = currentRecord.rows[0]?.clock_in;

          let updateQuery = `UPDATE attendance 
             SET clock_out = $1,
                 is_adjusted = true,
                 adjusted_by = $2,
                 adjusted_at = NOW(),
                 correction_request_id = $3,
                 updated_at = NOW()`;

          const updateParams: any[] = [
            clockOutDateTime.toISOString(),
            reviewerId,
            requestId,
            request.attendance_id,
          ];

          // Recalculate hours_worked if clock_in exists
          if (clockIn) {
            const clockInDate = new Date(clockIn);
            const hoursWorked = (clockOutDateTime.getTime() - clockInDate.getTime()) / (1000 * 60 * 60);
            updateQuery += `, hours_worked = $5`;
            updateParams.push(Math.max(0, hoursWorked));
          }

          updateQuery += ` WHERE id = $4 RETURNING *`;

          const updateResult = await client.query(updateQuery, updateParams);
          attendance = updateResult.rows[0];
        } else {
          // Update status only
          const updateResult = await client.query(
            `UPDATE attendance 
             SET status = $1,
                 is_adjusted = true,
                 adjusted_by = $2,
                 adjusted_at = NOW(),
                 correction_request_id = $3,
                 updated_at = NOW()
             WHERE id = $4
             RETURNING *`,
            [
              normalizedStatus,
              reviewerId,
              requestId,
              request.attendance_id,
            ]
          );
          attendance = updateResult.rows[0];
        }
      } else {
        // Create new attendance record if it doesn't exist
        if (correctionType === "in_time" && correctedTime) {
          // Create with clock_in time
          const requestDate = new Date(request.request_date + "T00:00:00Z");
          const timeParts = correctedTime.split(":");
          const hours = parseInt(timeParts[0]) || 0;
          const minutes = parseInt(timeParts[1]) || 0;
          const clockInDateTime = new Date(requestDate);
          clockInDateTime.setUTCHours(hours, minutes, 0, 0);

          const insertResult = await client.query(
            `INSERT INTO attendance 
             (employee_id, date, clock_in, status, is_adjusted, adjusted_by, adjusted_at, correction_request_id)
             VALUES ($1, $2, $3, $4, true, $5, NOW(), $6)
             ON CONFLICT (employee_id, date) 
             DO UPDATE SET 
               clock_in = $3,
               is_adjusted = true,
               adjusted_by = $5,
               adjusted_at = NOW(),
               correction_request_id = $6,
               updated_at = NOW()
             RETURNING *`,
            [
              request.employee_id,
              request.request_date,
              clockInDateTime.toISOString(),
              normalizedStatus,
              reviewerId,
              requestId,
            ]
          );
          attendance = insertResult.rows[0];
        } else if (correctionType === "out_time" && correctedTime) {
          // Create with clock_out time
          const requestDate = new Date(request.request_date + "T00:00:00Z");
          const timeParts = correctedTime.split(":");
          const hours = parseInt(timeParts[0]) || 0;
          const minutes = parseInt(timeParts[1]) || 0;
          const clockOutDateTime = new Date(requestDate);
          clockOutDateTime.setUTCHours(hours, minutes, 0, 0);

          const insertResult = await client.query(
            `INSERT INTO attendance 
             (employee_id, date, clock_out, status, is_adjusted, adjusted_by, adjusted_at, correction_request_id)
             VALUES ($1, $2, $3, $4, true, $5, NOW(), $6)
             ON CONFLICT (employee_id, date) 
             DO UPDATE SET 
               clock_out = $3,
               is_adjusted = true,
               adjusted_by = $5,
               adjusted_at = NOW(),
               correction_request_id = $6,
               updated_at = NOW()
             RETURNING *`,
            [
              request.employee_id,
              request.request_date,
              clockOutDateTime.toISOString(),
              normalizedStatus,
              reviewerId,
              requestId,
            ]
          );
          attendance = insertResult.rows[0];
        } else {
          // Create with status only
          const insertResult = await client.query(
            `INSERT INTO attendance 
             (employee_id, date, status, is_adjusted, adjusted_by, adjusted_at, correction_request_id)
             VALUES ($1, $2, $3, true, $4, NOW(), $5)
             ON CONFLICT (employee_id, date) 
             DO UPDATE SET 
               status = $3,
               is_adjusted = true,
               adjusted_by = $4,
               adjusted_at = NOW(),
               correction_request_id = $5,
               updated_at = NOW()
             RETURNING *`,
            [
              request.employee_id,
              request.request_date,
              normalizedStatus,
              reviewerId,
              requestId,
            ]
          );
          attendance = insertResult.rows[0];
        }
      }

      await client.query("COMMIT");

      // Get updated request with employee info
      const updatedRequest = await attendanceCorrectionService.getRequestById(requestId);

      return {
        request: updatedRequest!,
        attendance,
      };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  },

  /**
   * Reject a correction request
   */
  async rejectRequest(
    requestId: string,
    reviewerId: string,
    reviewNotes: string
  ): Promise<AttendanceCorrectionRequest> {
    const result = await pool.query(
      `UPDATE attendance_correction_requests 
       SET status = 'rejected', 
           reviewed_by = $1, 
           reviewed_at = NOW(), 
           review_notes = $2,
           updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [reviewerId, reviewNotes, requestId]
    );

    if (result.rows.length === 0) {
      throw new Error("Request not found");
    }

    return result.rows[0];
  },

  /**
   * Cancel a pending request (by employee)
   */
  async cancelRequest(requestId: string, employeeId: string): Promise<AttendanceCorrectionRequest> {
    const result = await pool.query(
      `UPDATE attendance_correction_requests 
       SET status = 'cancelled', 
           updated_at = NOW()
       WHERE id = $1 AND employee_id = $2 AND status = 'pending'
       RETURNING *`,
      [requestId, employeeId]
    );

    if (result.rows.length === 0) {
      throw new Error("Request not found or cannot be cancelled");
    }

    return result.rows[0];
  },

  /**
   * Check if employee already has a pending request for a specific date
   */
  async hasPendingRequestForDate(employeeId: string, date: string): Promise<boolean> {
    const result = await pool.query(
      `SELECT 1 FROM attendance_correction_requests 
       WHERE employee_id = $1 
       AND request_date = $2 
       AND status = 'pending'
       LIMIT 1`,
      [employeeId, date]
    );
    return result.rows.length > 0;
  },
};
