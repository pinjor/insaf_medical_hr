import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { pool } from "../db/connection.js";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { auditService, getRequestMetadata } from "../services/audit.js";

const router = express.Router();

// Configure multer for file uploads
const uploadDir = process.env.UPLOAD_DIR || "./uploads";

// Ensure upload directory exists
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadType = req.body.uploadType || "general";
    const typeDir = path.join(uploadDir, uploadType);
    if (!fs.existsSync(typeDir)) {
      fs.mkdirSync(typeDir, { recursive: true });
    }
    cb(null, typeDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, `${uniqueSuffix}${ext}`);
  },
});

// File filter
const fileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const uploadType = req.body.uploadType;

  if (uploadType === "avatar") {
    // Allow only images for avatars
    const allowedMimes = ["image/jpeg", "image/jpg", "image/png", "image/gif", "image/webp"];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed for avatars"));
    }
  } else if (uploadType === "receipt") {
    // Allow images and PDFs for receipts
    const allowedMimes = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/gif",
      "application/pdf",
    ];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only image files and PDFs are allowed for receipts"));
    }
  } else {
    // Allow common document types
    const allowedMimes = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("File type not allowed"));
    }
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB max
  },
});

// Upload file
router.post(
  "/upload",
  authenticate,
  upload.single("file"),
  async (req: AuthRequest, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const { uploadType, entityType, entityId } = req.body;

      if (!uploadType) {
        // Delete uploaded file if validation fails
        fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: "uploadType is required" });
      }

      // Get employee ID if user is employee
      let employeeId = null;
      if (entityType === "employee" && entityId) {
        employeeId = entityId;
      } else {
        const employeeResult = await pool.query(
          "SELECT id FROM employees WHERE user_id = $1",
          [req.userId]
        );
        if (employeeResult.rows.length > 0) {
          employeeId = employeeResult.rows[0].id;
        }
      }

      // Save file record to database
      const filePath = req.file.path.replace(/\\/g, "/"); // Normalize path separators
      const result = await pool.query(
        `INSERT INTO file_uploads (
          user_id, employee_id, entity_type, entity_id,
          file_name, file_path, file_size, mime_type, upload_type
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING *`,
        [
          req.userId,
          employeeId,
          entityType || null,
          entityId || null,
          req.file.originalname,
          filePath,
          req.file.size,
          req.file.mimetype,
          uploadType,
        ]
      );

      // Audit log
      const metadata = getRequestMetadata(req);
      await auditService.log({
        user_id: req.userId,
        employee_id: employeeId,
        action: "FILE_UPLOADED",
        entity_type: entityType || "file",
        entity_id: result.rows[0].id,
        new_values: {
          file_name: req.file.originalname,
          upload_type: uploadType,
        },
        ...metadata,
      });

      res.json({
        id: result.rows[0].id,
        fileName: req.file.originalname,
        filePath: filePath,
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
        uploadType: uploadType,
        url: `/api/files/${result.rows[0].id}`,
      });
    } catch (error: any) {
      // Delete uploaded file if database insert fails
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      console.error("File upload error:", error);
      res.status(500).json({ error: error.message });
    }
  }
);

// Get file
router.get("/:id", authenticate, async (req: AuthRequest, res) => {
  try {
    const result = await pool.query(
      `SELECT fu.*, e.user_id as employee_user_id
       FROM file_uploads fu
       LEFT JOIN employees e ON fu.employee_id = e.id
       WHERE fu.id = $1`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "File not found" });
    }

    const file = result.rows[0];

    // Check access: user must own the file or be admin/manager
    const userRole = req.user?.role || "employee";
    const canAccess =
      file.user_id === req.userId ||
      file.employee_user_id === req.userId ||
      userRole === "admin" ||
      userRole === "manager";

    if (!canAccess) {
      return res.status(403).json({ error: "Access denied" });
    }

    // Check if file exists
    if (!fs.existsSync(file.file_path)) {
      return res.status(404).json({ error: "File not found on disk" });
    }

    res.sendFile(path.resolve(file.file_path));
  } catch (error: any) {
    console.error("Get file error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Delete file
router.delete("/:id", authenticate, async (req: AuthRequest, res) => {
  try {
    const result = await pool.query(
      `SELECT fu.*, e.user_id as employee_user_id
       FROM file_uploads fu
       LEFT JOIN employees e ON fu.employee_id = e.id
       WHERE fu.id = $1`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "File not found" });
    }

    const file = result.rows[0];

    // Check access: user must own the file or be admin/manager
    const userRole = req.user?.role || "employee";
    const canDelete =
      file.user_id === req.userId ||
      file.employee_user_id === req.userId ||
      userRole === "admin" ||
      userRole === "manager";

    if (!canDelete) {
      return res.status(403).json({ error: "Access denied" });
    }

    // Delete file from disk
    if (fs.existsSync(file.file_path)) {
      fs.unlinkSync(file.file_path);
    }

    // Delete record from database
    await pool.query("DELETE FROM file_uploads WHERE id = $1", [req.params.id]);

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      employee_id: file.employee_id,
      action: "FILE_DELETED",
      entity_type: "file",
      entity_id: file.id,
      old_values: {
        file_name: file.file_name,
        upload_type: file.upload_type,
      },
      ...metadata,
    });

    res.json({ message: "File deleted successfully" });
  } catch (error: any) {
    console.error("Delete file error:", error);
    res.status(500).json({ error: error.message });
  }
});

// List user's files
router.get("/", authenticate, async (req: AuthRequest, res) => {
  try {
    const { uploadType, entityType } = req.query;

    let query = `
      SELECT fu.*
      FROM file_uploads fu
      WHERE fu.user_id = $1
    `;
    const params: any[] = [req.userId];

    if (uploadType) {
      params.push(uploadType);
      query += ` AND fu.upload_type = $${params.length}`;
    }

    if (entityType) {
      params.push(entityType);
      query += ` AND fu.entity_type = $${params.length}`;
    }

    query += ` ORDER BY fu.created_at DESC`;

    const result = await pool.query(query, params);

    res.json(
      result.rows.map((row) => ({
        id: row.id,
        fileName: row.file_name,
        fileSize: row.file_size,
        mimeType: row.mime_type,
        uploadType: row.upload_type,
        entityType: row.entity_type,
        entityId: row.entity_id,
        createdAt: row.created_at,
        url: `/api/files/${row.id}`,
      }))
    );
  } catch (error: any) {
    console.error("List files error:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
