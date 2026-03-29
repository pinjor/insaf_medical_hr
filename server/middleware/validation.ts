import { Request, Response, NextFunction } from "express";
import { body, param, query, validationResult } from "express-validator";

/**
 * Input validation middleware
 */

// Allowed fields for employee updates (prevents SQL injection)
export const ALLOWED_EMPLOYEE_FIELDS = [
  "full_name",
  "email",
  "phone",
  "department",
  "designation",
  "location",
  "address",
  "manager_id",
  "emergency_contact",
  "join_date",
  "status",
  "avatar",
  "default_shift_template_id",
];

// Allowed fields for attendance updates
export const ALLOWED_ATTENDANCE_FIELDS = [
  "clock_in",
  "clock_out",
  "status",
  "hours_worked",
  "notes",
];

/**
 * Validation result handler
 */
export const handleValidationErrors = (req: Request, res: Response, next: NextFunction) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: "Validation failed",
      errors: errors.array(),
    });
  }
  next();
};

/**
 * Email validation
 */
export const validateEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

/**
 * Phone validation (supports international formats)
 */
export const validatePhone = (phone: string): boolean => {
  const phoneRegex = /^[\+]?[(]?[0-9]{1,4}[)]?[-\s\.]?[(]?[0-9]{1,4}[)]?[-\s\.]?[0-9]{1,9}$/;
  return phoneRegex.test(phone);
};

/**
 * UUID validation
 */
export const validateUUID = (uuid: string): boolean => {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
};

/**
 * Date validation
 */
export const validateDate = (date: string): boolean => {
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(date)) return false;
  const d = new Date(date);
  return d instanceof Date && !isNaN(d.getTime());
};

/**
 * Validate employee update fields
 */
export const validateEmployeeUpdate = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const updates = req.body;
  const invalidFields = Object.keys(updates).filter(
    (key) => !ALLOWED_EMPLOYEE_FIELDS.includes(key)
  );

  if (invalidFields.length > 0) {
    return res.status(400).json({
      error: `Invalid fields: ${invalidFields.join(", ")}`,
    });
  }

  // Validate email format if provided
  if (updates.email && !validateEmail(updates.email)) {
    return res.status(400).json({ error: "Invalid email format" });
  }

  // Validate phone format if provided
  if (updates.phone && !validatePhone(updates.phone)) {
    return res.status(400).json({ error: "Invalid phone format" });
  }

  // Validate status if provided
  if (updates.status && !["active", "inactive", "on-leave"].includes(updates.status)) {
    return res.status(400).json({ error: "Invalid status. Must be: active, inactive, or on-leave" });
  }

  // Validate date format if provided
  if (updates.join_date && !validateDate(updates.join_date)) {
    return res.status(400).json({ error: "Invalid date format. Use YYYY-MM-DD" });
  }

  next();
};

/**
 * Validate attendance update fields
 */
export const validateAttendanceUpdate = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const updates = req.body;
  const invalidFields = Object.keys(updates).filter(
    (key) => !ALLOWED_ATTENDANCE_FIELDS.includes(key)
  );

  if (invalidFields.length > 0) {
    return res.status(400).json({
      error: `Invalid fields: ${invalidFields.join(", ")}`,
    });
  }

  // Validate status if provided
  if (updates.status && !["present", "absent", "late", "leave", "half-day", "early-leave", "holiday", "weekly-off"].includes(updates.status)) {
    return res.status(400).json({
      error: "Invalid status. Must be: present, absent, late, leave, half-day, early-leave, holiday, or weekly-off",
    });
  }

  next();
};

/**
 * Validation rules for common endpoints
 */
export const validationRules = {
  // Auth
  register: [
    body("email").isEmail().normalizeEmail(),
    body("password").isLength({ min: 8 }).withMessage("Password must be at least 8 characters"),
    body("fullName").optional().isString().trim().isLength({ min: 1, max: 255 }),
  ],
  login: [
    body("email").isEmail().normalizeEmail(),
    body("password").notEmpty().withMessage("Password is required"),
  ],
  forgotPassword: [
    body("email").isEmail().normalizeEmail(),
  ],
  resetPassword: [
    body("token").notEmpty().withMessage("Token is required"),
    body("password").isLength({ min: 8 }).withMessage("Password must be at least 8 characters"),
  ],
  changePassword: [
    body("currentPassword").notEmpty().withMessage("Current password is required"),
    body("newPassword").isLength({ min: 8 }).withMessage("New password must be at least 8 characters"),
  ],

  // Employees
  createEmployee: [
    body("full_name").notEmpty().isString().trim().isLength({ min: 1, max: 255 }),
    body("email").isEmail().normalizeEmail(),
    body("phone").optional().isString().trim(),
    body("department").optional().isString().trim().isLength({ max: 100 }),
    body("designation").optional().isString().trim().isLength({ max: 100 }),
    body("status").optional().isIn(["active", "inactive", "on-leave"]),
    body("join_date").optional().isISO8601().toDate(),
  ],
  updateEmployee: [
    param("id").isUUID().withMessage("Invalid employee ID"),
    body("email").optional().isEmail().normalizeEmail(),
    body("phone").optional().isString().trim(),
    body("status").optional().isIn(["active", "inactive", "on-leave"]),
    body("join_date").optional().isISO8601().toDate(),
  ],

  // Leave
  createLeaveRequest: [
    body("leave_type_id").isUUID().withMessage("Invalid leave type ID"),
    body("start_date").isISO8601().toDate(),
    body("end_date").isISO8601().toDate(),
    body("reason").optional().isString().trim(),
  ],
  updateLeaveStatus: [
    param("id").isUUID().withMessage("Invalid leave request ID"),
    body("status").isIn(["approved", "rejected", "cancelled"]),
    body("rejection_reason").optional().isString().trim(),
  ],

  // Expenses
  createExpense: [
    body("category_id").isUUID().withMessage("Invalid category ID"),
    body("title").notEmpty().isString().trim().isLength({ min: 1, max: 255 }),
    body("amount").isFloat({ min: 0 }).withMessage("Amount must be a positive number"),
    body("expense_date").isISO8601().toDate(),
    body("description").optional().isString().trim(),
  ],
  updateExpenseStatus: [
    param("id").isUUID().withMessage("Invalid expense ID"),
    body("status").isIn(["approved", "rejected", "paid"]),
    body("rejection_reason").optional().isString().trim(),
  ],

  // Shifts
  createShift: [
    body("employee_id").isUUID().withMessage("Invalid employee ID"),
    body("shift_template_id").isUUID().withMessage("Invalid shift template ID"),
    body("shift_date").isISO8601().toDate(),
  ],

  // Reports
  getReports: [
    query("start_date").optional().isISO8601().toDate(),
    query("end_date").optional().isISO8601().toDate(),
    query("employee_id").optional().isUUID(),
    query("department").optional().isString().trim(),
  ],
};
