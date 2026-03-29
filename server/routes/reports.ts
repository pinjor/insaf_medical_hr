import express, { Response } from "express";
import { pool } from "../db/connection.js";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { requireManagerOrAdmin } from "../middleware/authorize.js";
import { validationRules, handleValidationErrors } from "../middleware/validation.js";
import { generatePDFReport, formatDateForPDF, formatCurrencyForPDF } from "../services/pdfGenerator.js";

const router = express.Router();

// Helper function to convert data to CSV
const toCSV = (data: any[], headers: string[]): string => {
  const csvRows = [headers.join(",")];
  data.forEach((row) => {
    const values = headers.map((header) => {
      const value = row[header] || "";
      // Escape commas and quotes
      return `"${String(value).replace(/"/g, '""')}"`;
    });
    csvRows.push(values.join(","));
  });
  return csvRows.join("\n");
};

// Get attendance report (Manager/Admin only)
router.get(
  "/attendance",
  authenticate,
  requireManagerOrAdmin,
  validationRules.getReports,
  handleValidationErrors,
  async (req: AuthRequest, res: Response) => {
    try {
      const { startDate, endDate, employeeId, department, shiftId, groupBy, format } = req.query;

      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate and endDate are required" });
      }

      // Determine grouping: 'day' or 'month' (default: month)
      const groupByClause = groupBy === 'day' 
        ? 'a.date' 
        : "DATE_TRUNC('month', a.date)";

      let query = `
        SELECT 
          e.employee_id,
          e.full_name,
          e.department,
          ${groupByClause} as period,
          COUNT(*) FILTER (WHERE a.status = 'present') as present_days,
          COUNT(*) FILTER (WHERE a.status = 'absent') as absent_days,
          COUNT(*) FILTER (WHERE a.status = 'late') as late_days,
          COUNT(*) FILTER (WHERE a.status = 'leave') as leave_days,
          COUNT(*) as total_days,
          AVG(a.hours_worked) as avg_hours_worked,
          SUM(a.hours_worked) as total_hours_worked
        FROM attendance a
        JOIN employees e ON a.employee_id = e.id
        WHERE a.date >= $1 AND a.date <= $2
      `;

      const params: any[] = [startDate, endDate];

      if (employeeId) {
        params.push(employeeId);
        query += ` AND a.employee_id = $${params.length}`;
      }

      if (department) {
        params.push(department);
        query += ` AND e.department = $${params.length}`;
      }

      if (shiftId) {
        params.push(shiftId);
        query += ` AND a.shift_id = $${params.length}`;
      }

      query += ` GROUP BY e.employee_id, e.full_name, e.department, ${groupByClause} ORDER BY period ASC, e.full_name ASC`;

      const result = await pool.query(query, params);
      const data = result.rows.map((row) => ({
        employeeId: row.employee_id,
        employeeName: row.full_name,
        department: row.department,
        period: new Date(row.period).toISOString().split("T")[0],
        presentDays: parseInt(row.present_days) || 0,
        absentDays: parseInt(row.absent_days) || 0,
        lateDays: parseInt(row.late_days) || 0,
        leaveDays: parseInt(row.leave_days) || 0,
        totalDays: parseInt(row.total_days) || 0,
        avgHoursWorked: parseFloat(row.avg_hours_worked) || 0,
        totalHoursWorked: parseFloat(row.total_hours_worked) || 0,
      }));

      // Export as CSV if requested
      if (format === "csv") {
        const periodLabel = groupBy === 'day' ? 'Date' : 'Month';
        const headers = [
          "Employee ID",
          "Employee Name",
          "Department",
          periodLabel,
          "Present Days",
          "Absent Days",
          "Late Days",
          "Leave Days",
          "Total Days",
          "Avg Hours Worked",
          "Total Hours Worked",
        ];
        const csv = toCSV(data, [
          "employeeId",
          "employeeName",
          "department",
          "period",
          "presentDays",
          "absentDays",
          "lateDays",
          "leaveDays",
          "totalDays",
          "avgHoursWorked",
          "totalHoursWorked",
        ]);
        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", `attachment; filename=attendance-report-${startDate}-to-${endDate}.csv`);
        return res.send(csv);
      }

      // Export as PDF if requested
      if (format === "pdf") {
        const pdfData = {
          title: "Attendance Report",
          subtitle: `From ${formatDateForPDF(startDate as string)} to ${formatDateForPDF(endDate as string)}`,
          headers: [
            "Employee ID",
            "Employee Name",
            "Department",
            groupBy === 'day' ? "Date" : "Month",
            "Present",
            "Absent",
            "Late",
            "Leave",
            "Total Days",
            "Avg Hours",
            "Total Hours",
          ],
          rows: data.map((row) => [
            row.employeeId,
            row.employeeName,
            row.department || "N/A",
            formatDateForPDF(row.period),
            row.presentDays.toString(),
            row.absentDays.toString(),
            row.lateDays.toString(),
            row.leaveDays.toString(),
            row.totalDays.toString(),
            row.avgHoursWorked.toFixed(2),
            row.totalHoursWorked.toFixed(2),
          ]),
          summary: {
            "Total Employees": new Set(data.map((d) => d.employeeId)).size,
            "Total Present Days": data.reduce((sum, d) => sum + d.presentDays, 0),
            "Total Absent Days": data.reduce((sum, d) => sum + d.absentDays, 0),
            "Average Hours Worked": (data.reduce((sum, d) => sum + d.avgHoursWorked, 0) / data.length || 0).toFixed(2),
          },
        };

        const pdfBuffer = await generatePDFReport(pdfData);
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename=attendance-report-${startDate}-to-${endDate}.pdf`);
        return res.send(pdfBuffer);
      }

      res.json(data);
    } catch (error: any) {
      console.error("Get attendance report error:", error);
      res.status(500).json({ error: error.message });
    }
  }
);

// Get latecomer summary report (Manager/Admin only)
router.get(
  "/attendance/latecomers",
  authenticate,
  requireManagerOrAdmin,
  validationRules.getReports,
  handleValidationErrors,
  async (req: AuthRequest, res: Response) => {
    try {
      const { startDate, endDate, employeeId, department, minLateCount, format } = req.query;

      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate and endDate are required" });
      }

      let query = `
        SELECT 
          e.employee_id,
          e.full_name,
          e.department,
          COUNT(*) FILTER (WHERE a.status = 'late') as late_count,
          SUM(a.late_minutes) as total_late_minutes,
          AVG(a.late_minutes) FILTER (WHERE a.status = 'late') as avg_late_minutes,
          MAX(a.late_minutes) as max_late_minutes,
          COUNT(*) as total_days
        FROM attendance a
        JOIN employees e ON a.employee_id = e.id
        WHERE a.date >= $1 AND a.date <= $2
          AND a.status = 'late'
      `;

      const params: any[] = [startDate, endDate];

      if (employeeId) {
        params.push(employeeId);
        query += ` AND a.employee_id = $${params.length}`;
      }

      if (department) {
        params.push(department);
        query += ` AND e.department = $${params.length}`;
      }

      query += ` GROUP BY e.employee_id, e.full_name, e.department`;

      if (minLateCount) {
        params.push(parseInt(minLateCount as string));
        query += ` HAVING COUNT(*) FILTER (WHERE a.status = 'late') >= $${params.length}`;
      }

      query += ` ORDER BY late_count DESC, total_late_minutes DESC`;

      const result = await pool.query(query, params);
      const data = result.rows.map((row) => ({
        employeeId: row.employee_id,
        employeeName: row.full_name,
        department: row.department,
        lateCount: parseInt(row.late_count) || 0,
        totalLateMinutes: parseInt(row.total_late_minutes) || 0,
        avgLateMinutes: parseFloat(row.avg_late_minutes) || 0,
        maxLateMinutes: parseInt(row.max_late_minutes) || 0,
        totalDays: parseInt(row.total_days) || 0,
        frequency: row.total_days > 0 ? ((parseInt(row.late_count) || 0) / parseInt(row.total_days) * 100).toFixed(2) : "0.00",
      }));

      // Export as CSV if requested
      if (format === "csv") {
        const csv = toCSV(data, [
          "employeeId",
          "employeeName",
          "department",
          "lateCount",
          "totalLateMinutes",
          "avgLateMinutes",
          "maxLateMinutes",
          "frequency",
        ]);
        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", `attachment; filename=latecomer-summary-${startDate}-to-${endDate}.csv`);
        return res.send(csv);
      }

      // Export as PDF if requested
      if (format === "pdf") {
        const pdfData = {
          title: "Latecomer Summary Report",
          subtitle: `From ${formatDateForPDF(startDate as string)} to ${formatDateForPDF(endDate as string)}`,
          headers: [
            "Employee ID",
            "Employee Name",
            "Department",
            "Late Count",
            "Total Late (min)",
            "Avg Late (min)",
            "Max Late (min)",
            "Frequency %",
          ],
          rows: data.map((row) => [
            row.employeeId,
            row.employeeName,
            row.department || "N/A",
            row.lateCount.toString(),
            row.totalLateMinutes.toString(),
            row.avgLateMinutes.toFixed(2),
            row.maxLateMinutes.toString(),
            row.frequency + "%",
          ]),
          summary: {
            "Total Latecomers": data.length,
            "Total Late Days": data.reduce((sum, d) => sum + d.lateCount, 0),
            "Average Late Minutes": (data.reduce((sum, d) => sum + d.avgLateMinutes, 0) / data.length || 0).toFixed(2),
          },
        };

        const pdfBuffer = await generatePDFReport(pdfData);
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename=latecomer-summary-${startDate}-to-${endDate}.pdf`);
        return res.send(pdfBuffer);
      }

      res.json(data);
    } catch (error: any) {
      console.error("Get latecomer summary error:", error);
      res.status(500).json({ error: error.message });
    }
  }
);

// Get absence report (Manager/Admin only)
router.get(
  "/attendance/absence",
  authenticate,
  requireManagerOrAdmin,
  validationRules.getReports,
  handleValidationErrors,
  async (req: AuthRequest, res: Response) => {
    try {
      const { startDate, endDate, employeeId, department, minAbsenceDays, format } = req.query;

      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate and endDate are required" });
      }

      let query = `
        SELECT 
          e.employee_id,
          e.full_name,
          e.department,
          COUNT(*) FILTER (WHERE a.status = 'absent') as absent_days,
          COUNT(*) as total_days,
          ROUND(COUNT(*) FILTER (WHERE a.status = 'absent') * 100.0 / NULLIF(COUNT(*), 0), 2) as absence_rate
        FROM attendance a
        JOIN employees e ON a.employee_id = e.id
        WHERE a.date >= $1 AND a.date <= $2
      `;

      const params: any[] = [startDate, endDate];

      if (employeeId) {
        params.push(employeeId);
        query += ` AND a.employee_id = $${params.length}`;
      }

      if (department) {
        params.push(department);
        query += ` AND e.department = $${params.length}`;
      }

      query += ` GROUP BY e.employee_id, e.full_name, e.department`;

      if (minAbsenceDays) {
        params.push(parseInt(minAbsenceDays as string));
        query += ` HAVING COUNT(*) FILTER (WHERE a.status = 'absent') >= $${params.length}`;
      }

      query += ` ORDER BY absent_days DESC, absence_rate DESC`;

      const result = await pool.query(query, params);
      const data = result.rows.map((row) => ({
        employeeId: row.employee_id,
        employeeName: row.full_name,
        department: row.department,
        absentDays: parseInt(row.absent_days) || 0,
        totalDays: parseInt(row.total_days) || 0,
        absenceRate: parseFloat(row.absence_rate) || 0,
        pattern: parseFloat(row.absence_rate) >= 20 ? "High" : parseFloat(row.absence_rate) >= 10 ? "Medium" : "Low",
      }));

      // Export as CSV if requested
      if (format === "csv") {
        const csv = toCSV(data, [
          "employeeId",
          "employeeName",
          "department",
          "absentDays",
          "totalDays",
          "absenceRate",
          "pattern",
        ]);
        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", `attachment; filename=absence-report-${startDate}-to-${endDate}.csv`);
        return res.send(csv);
      }

      // Export as PDF if requested
      if (format === "pdf") {
        const pdfData = {
          title: "Absence Report",
          subtitle: `From ${formatDateForPDF(startDate as string)} to ${formatDateForPDF(endDate as string)}`,
          headers: [
            "Employee ID",
            "Employee Name",
            "Department",
            "Absent Days",
            "Total Days",
            "Absence Rate %",
            "Pattern",
          ],
          rows: data.map((row) => [
            row.employeeId,
            row.employeeName,
            row.department || "N/A",
            row.absentDays.toString(),
            row.totalDays.toString(),
            row.absenceRate.toFixed(2) + "%",
            row.pattern,
          ]),
          summary: {
            "Total Employees": data.length,
            "Total Absent Days": data.reduce((sum, d) => sum + d.absentDays, 0),
            "Average Absence Rate": (data.reduce((sum, d) => sum + d.absenceRate, 0) / data.length || 0).toFixed(2) + "%",
          },
        };

        const pdfBuffer = await generatePDFReport(pdfData);
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename=absence-report-${startDate}-to-${endDate}.pdf`);
        return res.send(pdfBuffer);
      }

      res.json(data);
    } catch (error: any) {
      console.error("Get absence report error:", error);
      res.status(500).json({ error: error.message });
    }
  }
);

// Get expense report (Manager/Admin only)
router.get(
  "/expenses",
  authenticate,
  requireManagerOrAdmin,
  validationRules.getReports,
  handleValidationErrors,
  async (req: AuthRequest, res: Response) => {
    try {
      const { startDate, endDate, employeeId, categoryId, department, format } = req.query;

      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate and endDate are required" });
      }

      let query = `
        SELECT 
          e.employee_id,
          e.full_name,
          e.department,
          ec.name as category_name,
          DATE_TRUNC('month', ex.expense_date) as month,
          COUNT(*) as expense_count,
          SUM(ex.amount) FILTER (WHERE ex.status IN ('approved', 'paid')) as total_approved,
          SUM(ex.amount) FILTER (WHERE ex.status = 'pending') as total_pending,
          SUM(ex.amount) FILTER (WHERE ex.status = 'rejected') as total_rejected,
          SUM(ex.amount) as total_amount,
          COUNT(*) FILTER (WHERE ex.status IN ('approved', 'paid')) as approved_count,
          COUNT(*) FILTER (WHERE ex.status = 'pending') as pending_count,
          COUNT(*) FILTER (WHERE ex.status = 'rejected') as rejected_count
        FROM expenses ex
        JOIN employees e ON ex.employee_id = e.id
        JOIN expense_categories ec ON ex.category_id = ec.id
        WHERE ex.expense_date >= $1 AND ex.expense_date <= $2
      `;

      const params: any[] = [startDate, endDate];

      if (employeeId) {
        params.push(employeeId);
        query += ` AND ex.employee_id = $${params.length}`;
      }

      if (categoryId) {
        params.push(categoryId);
        query += ` AND ex.category_id = $${params.length}`;
      }

      if (department) {
        params.push(department);
        query += ` AND e.department = $${params.length}`;
      }

      query += ` GROUP BY e.employee_id, e.full_name, e.department, ec.name, DATE_TRUNC('month', ex.expense_date) ORDER BY month ASC, e.full_name ASC`;

      const result = await pool.query(query, params);
      const data = result.rows.map((row) => ({
        employeeId: row.employee_id,
        employeeName: row.full_name,
        department: row.department,
        category: row.category_name,
        month: new Date(row.month).toISOString().split("T")[0],
        expenseCount: parseInt(row.expense_count) || 0,
        totalApproved: parseFloat(row.total_approved) || 0,
        totalPending: parseFloat(row.total_pending) || 0,
        totalRejected: parseFloat(row.total_rejected) || 0,
        totalAmount: parseFloat(row.total_amount) || 0,
        approvedCount: parseInt(row.approved_count) || 0,
        pendingCount: parseInt(row.pending_count) || 0,
        rejectedCount: parseInt(row.rejected_count) || 0,
      }));

      // Export as CSV if requested
      if (format === "csv") {
        const csv = toCSV(data, [
          "employeeId",
          "employeeName",
          "department",
          "category",
          "month",
          "expenseCount",
          "totalApproved",
          "totalPending",
          "totalRejected",
          "totalAmount",
          "approvedCount",
          "pendingCount",
          "rejectedCount",
        ]);
        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", `attachment; filename=expense-report-${startDate}-to-${endDate}.csv`);
        return res.send(csv);
      }

      // Export as PDF if requested
      if (format === "pdf") {
        const pdfData = {
          title: "Expense Report",
          subtitle: `From ${formatDateForPDF(startDate as string)} to ${formatDateForPDF(endDate as string)}`,
          headers: [
            "Employee ID",
            "Employee Name",
            "Department",
            "Category",
            "Month",
            "Count",
            "Approved",
            "Pending",
            "Rejected",
            "Total Amount",
          ],
          rows: data.map((row) => [
            row.employeeId,
            row.employeeName,
            row.department || "N/A",
            row.category,
            formatDateForPDF(row.month),
            row.expenseCount.toString(),
            formatCurrencyForPDF(row.totalApproved),
            formatCurrencyForPDF(row.totalPending),
            formatCurrencyForPDF(row.totalRejected),
            formatCurrencyForPDF(row.totalAmount),
          ]),
          summary: {
            "Total Expenses": data.reduce((sum, d) => sum + d.expenseCount, 0),
            "Total Approved": formatCurrencyForPDF(data.reduce((sum, d) => sum + d.totalApproved, 0)),
            "Total Pending": formatCurrencyForPDF(data.reduce((sum, d) => sum + d.totalPending, 0)),
            "Total Amount": formatCurrencyForPDF(data.reduce((sum, d) => sum + d.totalAmount, 0)),
          },
        };

        const pdfBuffer = await generatePDFReport(pdfData);
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename=expense-report-${startDate}-to-${endDate}.pdf`);
        return res.send(pdfBuffer);
      }

      res.json(data);
    } catch (error: any) {
      console.error("Get expense report error:", error);
      res.status(500).json({ error: error.message });
    }
  }
);

// Get leave report (Manager/Admin only)
router.get(
  "/leave",
  authenticate,
  requireManagerOrAdmin,
  validationRules.getReports,
  handleValidationErrors,
  async (req: AuthRequest, res: Response) => {
    try {
      const { startDate, endDate, employeeId, leaveTypeId, department, groupBy, format } = req.query;

      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate and endDate are required" });
      }

      // Determine grouping: 'type', 'department', or 'employee' (default: employee)
      let groupByClause = "e.employee_id, e.full_name, e.department, lt.name, DATE_TRUNC('month', lr.start_date)";
      let selectClause = `
        e.employee_id,
        e.full_name,
        e.department,
        lt.name as leave_type,
        DATE_TRUNC('month', lr.start_date) as month,
      `;

      if (groupBy === 'type') {
        groupByClause = "lt.name, DATE_TRUNC('month', lr.start_date)";
        selectClause = `
          lt.name as leave_type,
          DATE_TRUNC('month', lr.start_date) as month,
          NULL::UUID as employee_id,
          NULL::VARCHAR as full_name,
          NULL::VARCHAR as department,
        `;
      } else if (groupBy === 'department') {
        groupByClause = "e.department, DATE_TRUNC('month', lr.start_date)";
        selectClause = `
          e.department,
          DATE_TRUNC('month', lr.start_date) as month,
          NULL::UUID as employee_id,
          NULL::VARCHAR as full_name,
          NULL::VARCHAR as leave_type,
        `;
      }

      let query = `
        SELECT 
          ${selectClause}
          COUNT(*) as request_count,
          COUNT(*) FILTER (WHERE lr.status = 'approved') as approved_count,
          COUNT(*) FILTER (WHERE lr.status = 'pending') as pending_count,
          COUNT(*) FILTER (WHERE lr.status = 'rejected') as rejected_count,
          SUM(lr.days) FILTER (WHERE lr.status = 'approved') as approved_days,
          SUM(lr.days) FILTER (WHERE lr.status = 'pending') as pending_days,
          SUM(lr.days) as total_days
        FROM leave_requests lr
        JOIN employees e ON lr.employee_id = e.id
        JOIN leave_types lt ON lr.leave_type_id = lt.id
        WHERE lr.start_date >= $1 AND lr.end_date <= $2
      `;

      const params: any[] = [startDate, endDate];

      if (employeeId) {
        params.push(employeeId);
        query += ` AND lr.employee_id = $${params.length}`;
      }

      if (leaveTypeId) {
        params.push(leaveTypeId);
        query += ` AND lr.leave_type_id = $${params.length}`;
      }

      if (department) {
        params.push(department);
        query += ` AND e.department = $${params.length}`;
      }

      query += ` GROUP BY ${groupByClause} ORDER BY month ASC`;

      if (groupBy !== 'type' && groupBy !== 'department') {
        query += `, e.full_name ASC`;
      }

      const result = await pool.query(query, params);
      const data = result.rows.map((row) => ({
        employeeId: row.employee_id || null,
        employeeName: row.full_name || null,
        department: row.department || null,
        leaveType: row.leave_type || null,
        month: new Date(row.month).toISOString().split("T")[0],
        requestCount: parseInt(row.request_count) || 0,
        approvedCount: parseInt(row.approved_count) || 0,
        pendingCount: parseInt(row.pending_count) || 0,
        rejectedCount: parseInt(row.rejected_count) || 0,
        approvedDays: parseInt(row.approved_days) || 0,
        pendingDays: parseInt(row.pending_days) || 0,
        totalDays: parseInt(row.total_days) || 0,
      }));

      // Export as CSV if requested
      if (format === "csv") {
        const csv = toCSV(data, [
          "employeeId",
          "employeeName",
          "department",
          "leaveType",
          "month",
          "requestCount",
          "approvedCount",
          "pendingCount",
          "rejectedCount",
          "approvedDays",
          "pendingDays",
          "totalDays",
        ]);
        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", `attachment; filename=leave-report-${startDate}-to-${endDate}.csv`);
        return res.send(csv);
      }

      // Export as PDF if requested
      if (format === "pdf") {
        const pdfData = {
          title: "Leave Report",
          subtitle: `From ${formatDateForPDF(startDate as string)} to ${formatDateForPDF(endDate as string)}`,
          headers: [
            "Employee ID",
            "Employee Name",
            "Department",
            "Leave Type",
            "Month",
            "Requests",
            "Approved",
            "Pending",
            "Rejected",
            "Approved Days",
            "Pending Days",
            "Total Days",
          ],
          rows: data.map((row) => [
            row.employeeId,
            row.employeeName,
            row.department || "N/A",
            row.leaveType,
            formatDateForPDF(row.month),
            row.requestCount.toString(),
            row.approvedCount.toString(),
            row.pendingCount.toString(),
            row.rejectedCount.toString(),
            row.approvedDays.toString(),
            row.pendingDays.toString(),
            row.totalDays.toString(),
          ]),
          summary: {
            "Total Requests": data.reduce((sum, d) => sum + d.requestCount, 0),
            "Total Approved Days": data.reduce((sum, d) => sum + d.approvedDays, 0),
            "Total Pending Days": data.reduce((sum, d) => sum + d.pendingDays, 0),
            "Total Days": data.reduce((sum, d) => sum + d.totalDays, 0),
          },
        };

        const pdfBuffer = await generatePDFReport(pdfData);
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename=leave-report-${startDate}-to-${endDate}.pdf`);
        return res.send(pdfBuffer);
      }

      res.json(data);
    } catch (error: any) {
      console.error("Get leave report error:", error);
      res.status(500).json({ error: error.message });
    }
  }
);

// Get leave balance report (Manager/Admin only)
router.get(
  "/leave/balance",
  authenticate,
  requireManagerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const { year, department, format } = req.query;

      const reportYear = year ? parseInt(year as string) : new Date().getFullYear();

      let query = `
        SELECT 
          e.employee_id,
          e.full_name,
          e.department,
          lt.name as leave_type,
          lb.opening_balance,
          lb.used_days,
          lb.remaining_days
        FROM leave_balances lb
        JOIN employees e ON lb.employee_id = e.id
        JOIN leave_types lt ON lb.leave_type_id = lt.id
        WHERE lb.year = $1
      `;

      const params: any[] = [reportYear];

      if (department) {
        params.push(department);
        query += ` AND e.department = $${params.length}`;
      }

      query += ` ORDER BY e.full_name ASC, lt.name ASC`;

      const result = await pool.query(query, params);
      const data = result.rows.map((row) => ({
        employeeId: row.employee_id,
        employeeName: row.full_name,
        department: row.department,
        leaveType: row.leave_type,
        openingBalance: parseInt(row.opening_balance) || 0,
        usedDays: parseInt(row.used_days) || 0,
        remainingDays: parseInt(row.remaining_days) || 0,
      }));

      // Export as CSV if requested
      if (format === "csv") {
        const csv = toCSV(data, [
          "employeeId",
          "employeeName",
          "department",
          "leaveType",
          "openingBalance",
          "usedDays",
          "remainingDays",
        ]);
        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", `attachment; filename=leave-balance-report-${reportYear}.csv`);
        return res.send(csv);
      }

      // Export as PDF if requested
      if (format === "pdf") {
        const pdfData = {
          title: "Leave Balance Report",
          subtitle: `Year ${reportYear}`,
          headers: [
            "Employee ID",
            "Employee Name",
            "Department",
            "Leave Type",
            "Opening Balance",
            "Used Days",
            "Remaining Days",
          ],
          rows: data.map((row) => [
            row.employeeId,
            row.employeeName,
            row.department || "N/A",
            row.leaveType,
            row.openingBalance.toString(),
            row.usedDays.toString(),
            row.remainingDays.toString(),
          ]),
          summary: {
            "Total Employees": new Set(data.map((d) => d.employeeId)).size,
            "Total Opening Balance": data.reduce((sum, d) => sum + d.openingBalance, 0),
            "Total Used Days": data.reduce((sum, d) => sum + d.usedDays, 0),
            "Total Remaining Days": data.reduce((sum, d) => sum + d.remainingDays, 0),
          },
        };

        const pdfBuffer = await generatePDFReport(pdfData);
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename=leave-balance-report-${reportYear}.pdf`);
        return res.send(pdfBuffer);
      }

      res.json(data);
    } catch (error: any) {
      console.error("Get leave balance report error:", error);
      res.status(500).json({ error: error.message });
    }
  }
);

// Get upcoming leaves calendar (Manager/Admin only)
router.get(
  "/leave/calendar",
  authenticate,
  requireManagerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const { startDate, endDate, department, format } = req.query;

      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate and endDate are required" });
      }

      let query = `
        SELECT 
          lr.start_date,
          lr.end_date,
          e.employee_id,
          e.full_name,
          e.department,
          lt.name as leave_type,
          lr.days,
          lr.status
        FROM leave_requests lr
        JOIN employees e ON lr.employee_id = e.id
        JOIN leave_types lt ON lr.leave_type_id = lt.id
        WHERE lr.status IN ('pending', 'approved')
          AND lr.start_date >= $1
          AND lr.end_date <= $2
      `;

      const params: any[] = [startDate, endDate];

      if (department) {
        params.push(department);
        query += ` AND e.department = $${params.length}`;
      }

      query += ` ORDER BY lr.start_date ASC, e.full_name ASC`;

      const result = await pool.query(query, params);
      
      // Group by date for calendar view
      const calendarData: Record<string, any[]> = {};
      result.rows.forEach((row) => {
        const start = new Date(row.start_date);
        const end = new Date(row.end_date);
        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
          const dateKey = d.toISOString().split("T")[0];
          if (!calendarData[dateKey]) {
            calendarData[dateKey] = [];
          }
          calendarData[dateKey].push({
            employeeId: row.employee_id,
            employeeName: row.full_name,
            department: row.department,
            leaveType: row.leave_type,
            days: parseInt(row.days) || 0,
            status: row.status,
          });
        }
      });

      // Convert to array format
      const data = Object.keys(calendarData).map((date) => ({
        date,
        leaves: calendarData[date],
        count: calendarData[date].length,
      }));

      // Export as CSV if requested
      if (format === "csv") {
        const flatData: any[] = [];
        data.forEach((item) => {
          item.leaves.forEach((leave: any) => {
            flatData.push({
              date: item.date,
              employeeId: leave.employeeId,
              employeeName: leave.employeeName,
              department: leave.department,
              leaveType: leave.leaveType,
              status: leave.status,
            });
          });
        });
        const csv = toCSV(flatData, [
          "date",
          "employeeId",
          "employeeName",
          "department",
          "leaveType",
          "status",
        ]);
        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", `attachment; filename=leave-calendar-${startDate}-to-${endDate}.csv`);
        return res.send(csv);
      }

      res.json(data);
    } catch (error: any) {
      console.error("Get leave calendar error:", error);
      res.status(500).json({ error: error.message });
    }
  }
);

// Get shift roster report (who is on which shift per day) (Manager/Admin only)
router.get(
  "/shifts/roster",
  authenticate,
  requireManagerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const { startDate, endDate, shiftId, department, format } = req.query;

      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate and endDate are required" });
      }

      let query = `
        SELECT 
          s.shift_date,
          st.id as shift_template_id,
          st.name as shift_name,
          st.start_time,
          st.end_time,
          e.employee_id,
          e.full_name,
          e.department,
          s.status as shift_status
        FROM shifts s
        JOIN shift_templates st ON s.shift_template_id = st.id
        JOIN employees e ON s.employee_id = e.id
        WHERE s.shift_date >= $1 AND s.shift_date <= $2
      `;

      const params: any[] = [startDate, endDate];

      if (shiftId) {
        params.push(shiftId);
        query += ` AND st.id = $${params.length}`;
      }

      if (department) {
        params.push(department);
        query += ` AND e.department = $${params.length}`;
      }

      query += ` ORDER BY s.shift_date ASC, st.start_time ASC, e.full_name ASC`;

      const result = await pool.query(query, params);
      const data = result.rows.map((row) => ({
        date: new Date(row.shift_date).toISOString().split("T")[0],
        shiftTemplateId: row.shift_template_id,
        shiftName: row.shift_name,
        startTime: row.start_time,
        endTime: row.end_time,
        employeeId: row.employee_id,
        employeeName: row.full_name,
        department: row.department,
        shiftStatus: row.shift_status,
      }));

      // Export as CSV if requested
      if (format === "csv") {
        const csv = toCSV(data, [
          "date",
          "shiftName",
          "startTime",
          "endTime",
          "employeeId",
          "employeeName",
          "department",
          "shiftStatus",
        ]);
        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", `attachment; filename=shift-roster-${startDate}-to-${endDate}.csv`);
        return res.send(csv);
      }

      // Export as PDF if requested
      if (format === "pdf") {
        const pdfData = {
          title: "Shift Roster Report",
          subtitle: `From ${formatDateForPDF(startDate as string)} to ${formatDateForPDF(endDate as string)}`,
          headers: [
            "Date",
            "Shift Name",
            "Start Time",
            "End Time",
            "Employee ID",
            "Employee Name",
            "Department",
            "Status",
          ],
          rows: data.map((row) => [
            formatDateForPDF(row.date),
            row.shiftName,
            row.startTime,
            row.endTime,
            row.employeeId,
            row.employeeName,
            row.department || "N/A",
            row.shiftStatus,
          ]),
          summary: {
            "Total Shifts": data.length,
            "Unique Employees": new Set(data.map((d) => d.employeeId)).size,
            "Unique Shifts": new Set(data.map((d) => d.shiftTemplateId)).size,
          },
        };

        const pdfBuffer = await generatePDFReport(pdfData);
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename=shift-roster-${startDate}-to-${endDate}.pdf`);
        return res.send(pdfBuffer);
      }

      res.json(data);
    } catch (error: any) {
      console.error("Get shift roster error:", error);
      res.status(500).json({ error: error.message });
    }
  }
);

// Get shift coverage by department (Manager/Admin only)
router.get(
  "/shifts/coverage",
  authenticate,
  requireManagerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const { date, department, format } = req.query;

      if (!date) {
        return res.status(400).json({ error: "date is required" });
      }

      let query = `
        SELECT 
          e.department,
          st.id as shift_template_id,
          st.name as shift_name,
          st.start_time,
          st.end_time,
          COUNT(DISTINCT s.employee_id) as employee_count,
          COUNT(DISTINCT e.id) FILTER (WHERE e.department IS NOT NULL) as total_department_employees
        FROM shifts s
        JOIN shift_templates st ON s.shift_template_id = st.id
        JOIN employees e ON s.employee_id = e.id
        WHERE s.shift_date = $1
      `;

      const params: any[] = [date];

      if (department) {
        params.push(department);
        query += ` AND e.department = $${params.length}`;
      }

      query += ` GROUP BY e.department, st.id, st.name, st.start_time, st.end_time`;

      // Get total employees per department for coverage calculation
      const totalEmployeesQuery = `
        SELECT 
          department,
          COUNT(*) as total_employees
        FROM employees
        WHERE status = 'active'
      `;
      const totalEmployeesResult = await pool.query(totalEmployeesQuery);
      const departmentTotals = new Map(
        totalEmployeesResult.rows.map((row) => [row.department || "Other", parseInt(row.total_employees) || 0])
      );

      const result = await pool.query(query, params);
      const data = result.rows.map((row) => {
        const dept = row.department || "Other";
        const totalEmployees = departmentTotals.get(dept) || 0;
        const coverage = totalEmployees > 0 ? ((parseInt(row.employee_count) || 0) / totalEmployees * 100).toFixed(2) : "0.00";
        return {
          department: dept,
          shiftTemplateId: row.shift_template_id,
          shiftName: row.shift_name,
          startTime: row.start_time,
          endTime: row.end_time,
          employeeCount: parseInt(row.employee_count) || 0,
          totalDepartmentEmployees: totalEmployees,
          coveragePercentage: parseFloat(coverage),
        };
      });

      // Export as CSV if requested
      if (format === "csv") {
        const csv = toCSV(data, [
          "department",
          "shiftName",
          "startTime",
          "endTime",
          "employeeCount",
          "totalDepartmentEmployees",
          "coveragePercentage",
        ]);
        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", `attachment; filename=shift-coverage-${date}.csv`);
        return res.send(csv);
      }

      // Export as PDF if requested
      if (format === "pdf") {
        const pdfData = {
          title: "Shift Coverage by Department",
          subtitle: `Date: ${formatDateForPDF(date as string)}`,
          headers: [
            "Department",
            "Shift Name",
            "Start Time",
            "End Time",
            "Employees on Shift",
            "Total Employees",
            "Coverage %",
          ],
          rows: data.map((row) => [
            row.department || "N/A",
            row.shiftName,
            row.startTime,
            row.endTime,
            row.employeeCount.toString(),
            row.totalDepartmentEmployees.toString(),
            row.coveragePercentage.toFixed(2) + "%",
          ]),
          summary: {
            "Total Shifts": new Set(data.map((d) => d.shiftTemplateId)).size,
            "Total Employees on Shifts": data.reduce((sum, d) => sum + d.employeeCount, 0),
            "Average Coverage": (data.reduce((sum, d) => sum + d.coveragePercentage, 0) / data.length || 0).toFixed(2) + "%",
          },
        };

        const pdfBuffer = await generatePDFReport(pdfData);
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename=shift-coverage-${date}.pdf`);
        return res.send(pdfBuffer);
      }

      res.json(data);
    } catch (error: any) {
      console.error("Get shift coverage error:", error);
      res.status(500).json({ error: error.message });
    }
  }
);

// Get planned vs actual attendance per shift (Manager/Admin only)
router.get(
  "/shifts/planned-vs-actual",
  authenticate,
  requireManagerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const { startDate, endDate, shiftId, department, format } = req.query;

      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate and endDate are required" });
      }

      let query = `
        SELECT 
          s.shift_date,
          st.id as shift_template_id,
          st.name as shift_name,
          st.start_time,
          st.end_time,
          COUNT(DISTINCT s.employee_id) as planned_employees,
          COUNT(DISTINCT a.employee_id) FILTER (WHERE a.status IN ('present', 'late')) as actual_present,
          COUNT(DISTINCT a.employee_id) FILTER (WHERE a.status = 'absent') as actual_absent,
          COUNT(DISTINCT a.employee_id) FILTER (WHERE a.status = 'leave') as actual_leave,
          COUNT(DISTINCT s.employee_id) - COUNT(DISTINCT a.employee_id) FILTER (WHERE a.status IN ('present', 'late', 'leave')) as coverage_gap
        FROM shifts s
        JOIN shift_templates st ON s.shift_template_id = st.id
        LEFT JOIN attendance a ON s.employee_id = a.employee_id 
          AND s.shift_date = a.date 
          AND s.shift_template_id = (SELECT shift_template_id FROM shifts WHERE id = a.shift_id)
        WHERE s.shift_date >= $1 AND s.shift_date <= $2
      `;

      const params: any[] = [startDate, endDate];

      if (shiftId) {
        params.push(shiftId);
        query += ` AND st.id = $${params.length}`;
      }

      if (department) {
        params.push(department);
        query += ` AND EXISTS (
          SELECT 1 FROM employees e 
          WHERE e.id = s.employee_id AND e.department = $${params.length}
        )`;
      }

      query += ` GROUP BY s.shift_date, st.id, st.name, st.start_time, st.end_time 
                 ORDER BY s.shift_date ASC, st.start_time ASC`;

      const result = await pool.query(query, params);
      const data = result.rows.map((row) => {
        const planned = parseInt(row.planned_employees) || 0;
        const actual = parseInt(row.actual_present) || 0;
        const coverage = planned > 0 ? ((actual / planned) * 100).toFixed(2) : "0.00";
        return {
          date: new Date(row.shift_date).toISOString().split("T")[0],
          shiftTemplateId: row.shift_template_id,
          shiftName: row.shift_name,
          startTime: row.start_time,
          endTime: row.end_time,
          plannedEmployees: planned,
          actualPresent: actual,
          actualAbsent: parseInt(row.actual_absent) || 0,
          actualLeave: parseInt(row.actual_leave) || 0,
          coverageGap: parseInt(row.coverage_gap) || 0,
          coveragePercentage: parseFloat(coverage),
        };
      });

      // Export as CSV if requested
      if (format === "csv") {
        const csv = toCSV(data, [
          "date",
          "shiftName",
          "startTime",
          "endTime",
          "plannedEmployees",
          "actualPresent",
          "actualAbsent",
          "actualLeave",
          "coverageGap",
          "coveragePercentage",
        ]);
        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", `attachment; filename=planned-vs-actual-${startDate}-to-${endDate}.csv`);
        return res.send(csv);
      }

      // Export as PDF if requested
      if (format === "pdf") {
        const pdfData = {
          title: "Planned vs Actual Attendance per Shift",
          subtitle: `From ${formatDateForPDF(startDate as string)} to ${formatDateForPDF(endDate as string)}`,
          headers: [
            "Date",
            "Shift Name",
            "Start Time",
            "End Time",
            "Planned",
            "Actual Present",
            "Actual Absent",
            "Actual Leave",
            "Coverage Gap",
            "Coverage %",
          ],
          rows: data.map((row) => [
            formatDateForPDF(row.date),
            row.shiftName,
            row.startTime,
            row.endTime,
            row.plannedEmployees.toString(),
            row.actualPresent.toString(),
            row.actualAbsent.toString(),
            row.actualLeave.toString(),
            row.coverageGap.toString(),
            row.coveragePercentage.toFixed(2) + "%",
          ]),
          summary: {
            "Total Shifts": data.length,
            "Total Planned": data.reduce((sum, d) => sum + d.plannedEmployees, 0),
            "Total Actual Present": data.reduce((sum, d) => sum + d.actualPresent, 0),
            "Average Coverage": (data.reduce((sum, d) => sum + d.coveragePercentage, 0) / data.length || 0).toFixed(2) + "%",
          },
        };

        const pdfBuffer = await generatePDFReport(pdfData);
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename=planned-vs-actual-${startDate}-to-${endDate}.pdf`);
        return res.send(pdfBuffer);
      }

      res.json(data);
    } catch (error: any) {
      console.error("Get planned vs actual error:", error);
      res.status(500).json({ error: error.message });
    }
  }
);

// Get overview/dashboard statistics (Manager/Admin only)
router.get("/overview", authenticate, requireManagerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({ error: "startDate and endDate are required" });
    }

    // Get multiple statistics in parallel
    const [employeeStats, attendanceStats, expenseStats, leaveStats] = await Promise.all([
      // Employee statistics
      pool.query(`
        SELECT 
          COUNT(*) as total_employees,
          COUNT(*) FILTER (WHERE status = 'active') as active_employees,
          COUNT(*) FILTER (WHERE status = 'inactive') as inactive_employees,
          COUNT(*) FILTER (WHERE status = 'on-leave') as on_leave_employees
        FROM employees
      `),

      // Attendance statistics
      pool.query(
        `
        SELECT 
          COUNT(DISTINCT employee_id) as employees_with_attendance,
          COUNT(*) FILTER (WHERE status = 'present') as present_days,
          COUNT(*) FILTER (WHERE status = 'absent') as absent_days,
          AVG(hours_worked) as avg_hours_worked
        FROM attendance
        WHERE date >= $1 AND date <= $2
      `,
        [startDate, endDate]
      ),

      // Expense statistics
      pool.query(
        `
        SELECT 
          COUNT(*) as total_expenses,
          SUM(amount) FILTER (WHERE status IN ('approved', 'paid')) as total_approved_amount,
          SUM(amount) FILTER (WHERE status = 'pending') as total_pending_amount,
          COUNT(*) FILTER (WHERE status = 'pending') as pending_count
        FROM expenses
        WHERE expense_date >= $1 AND expense_date <= $2
      `,
        [startDate, endDate]
      ),

      // Leave statistics
      pool.query(
        `
        SELECT 
          COUNT(*) as total_requests,
          COUNT(*) FILTER (WHERE status = 'approved') as approved_requests,
          COUNT(*) FILTER (WHERE status = 'pending') as pending_requests,
          SUM(days) FILTER (WHERE status = 'approved') as approved_days
        FROM leave_requests
        WHERE start_date >= $1 AND end_date <= $2
      `,
        [startDate, endDate]
      ),
    ]);

    res.json({
      employees: {
        total: parseInt(employeeStats.rows[0].total_employees) || 0,
        active: parseInt(employeeStats.rows[0].active_employees) || 0,
        inactive: parseInt(employeeStats.rows[0].inactive_employees) || 0,
        onLeave: parseInt(employeeStats.rows[0].on_leave_employees) || 0,
      },
      attendance: {
        employeesWithAttendance: parseInt(attendanceStats.rows[0].employees_with_attendance) || 0,
        presentDays: parseInt(attendanceStats.rows[0].present_days) || 0,
        absentDays: parseInt(attendanceStats.rows[0].absent_days) || 0,
        avgHoursWorked: parseFloat(attendanceStats.rows[0].avg_hours_worked) || 0,
      },
      expenses: {
        total: parseInt(expenseStats.rows[0].total_expenses) || 0,
        totalApprovedAmount: parseFloat(expenseStats.rows[0].total_approved_amount) || 0,
        totalPendingAmount: parseFloat(expenseStats.rows[0].total_pending_amount) || 0,
        pendingCount: parseInt(expenseStats.rows[0].pending_count) || 0,
      },
      leave: {
        totalRequests: parseInt(leaveStats.rows[0].total_requests) || 0,
        approvedRequests: parseInt(leaveStats.rows[0].approved_requests) || 0,
        pendingRequests: parseInt(leaveStats.rows[0].pending_requests) || 0,
        approvedDays: parseInt(leaveStats.rows[0].approved_days) || 0,
      },
    });
  } catch (error: any) {
    console.error("Get overview report error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get department distribution (Manager/Admin only)
router.get("/departments", authenticate, requireManagerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        COALESCE(department, 'Other') as department,
        COUNT(*) as employee_count,
        ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM employees), 2) as percentage
      FROM employees
      GROUP BY department
      ORDER BY employee_count DESC
    `);

    res.json(
      result.rows.map((row) => ({
        name: row.department,
        count: parseInt(row.employee_count) || 0,
        value: parseFloat(row.percentage) || 0,
      }))
    );
  } catch (error: any) {
    console.error("Get department distribution error:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
