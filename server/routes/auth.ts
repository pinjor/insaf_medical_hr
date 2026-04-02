import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { pool } from "../db/connection.js";
import { authenticate, AuthRequest } from "../middleware/auth.js";
import { emailService } from "../services/email.js";
import { auditService, getRequestMetadata } from "../services/audit.js";
import { loginRateLimit, registerRateLimit, passwordResetRateLimit } from "../middleware/rateLimit.js";
import { validatePasswordComplexity } from "../middleware/passwordValidation.js";

const router = express.Router();
const isDev = process.env.NODE_ENV !== "production";
const setAuthCookie = (res: any, token: string, rememberMe = false) => {
  const maxAge = rememberMe ? 30 * 24 * 60 * 60 : 2 * 60 * 60; // seconds
  const secure = process.env.NODE_ENV === "production";
  res.setHeader(
    "Set-Cookie",
    `auth_token=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`
  );
};

// Register
router.post("/register", registerRateLimit, async (req, res) => {
  // Public signup disabled by policy. Accounts are provisioned by admin/manager flows.
  return res.status(403).json({ error: "Public registration is disabled" });

  try {
    const { email, password, fullName } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: "Invalid email format" });
    }

    // Validate password complexity
    const passwordValidation = validatePasswordComplexity(password);
    if (!passwordValidation.valid) {
      return res.status(400).json({ 
        error: "Password does not meet requirements",
        details: passwordValidation.errors
      });
    }

    // Check if user exists
    const existingUser = await pool.query("SELECT id FROM users WHERE email = $1", [email]);
    if (existingUser.rows.length > 0) {
      return res.status(400).json({ error: "User already exists" });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // Generate email verification token
    const verificationToken = crypto.randomBytes(32).toString("hex");
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    // Create user (email not verified initially)
    const result = await pool.query(
      `INSERT INTO users (email, password_hash, full_name, email_verified, email_verification_token, email_verification_expires) 
       VALUES ($1, $2, $3, false, $4, $5) 
       RETURNING id, email, full_name, email_verified`,
      [email, passwordHash, fullName, verificationToken, verificationExpires]
    );

    const user = result.rows[0];

    // Generate token (but user needs to verify email for full access)
    const secret = process.env.JWT_SECRET;
    if (!secret || secret === "your-secret-key-change-in-production") {
      console.error("JWT_SECRET is not set or using default value. This is insecure!");
      return res.status(500).json({ error: "Server configuration error" });
    }
    const token = jwt.sign(
      { userId: user.id, email: user.email, emailVerified: false },
      secret as string,
      { expiresIn: "2h" }
    );

    // Send verification email
    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
    const verificationUrl = `${frontendUrl}/verify-email?token=${verificationToken}`;
    await emailService.sendVerificationEmail(email, verificationToken, verificationUrl);

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: user.id,
      action: "USER_REGISTERED",
      entity_type: "user",
      entity_id: user.id,
      new_values: { email, full_name: fullName, email_verified: false },
      ...metadata,
    });

    setAuthCookie(res, token, false);
    res.status(201).json({
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        email_verified: user.email_verified,
      },
      token,
      message: "Registration successful. Please check your email to verify your account.",
    });
  } catch (error: any) {
    console.error("Registration error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Verify email
router.post("/verify-email", async (req, res) => {
  try {
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({ error: "Verification token is required" });
    }

    // Find valid verification token
    const tokenResult = await pool.query(
      `SELECT u.id, u.email, u.email_verified, u.email_verification_expires
       FROM users u
       WHERE u.email_verification_token = $1 
       AND u.email_verification_expires > NOW()`,
      [token]
    );

    if (tokenResult.rows.length === 0) {
      return res.status(400).json({ error: "Invalid or expired verification token" });
    }

    const user = tokenResult.rows[0];

    if (user.email_verified) {
      return res.status(400).json({ error: "Email is already verified" });
    }

    // Mark email as verified
    await pool.query(
      `UPDATE users 
       SET email_verified = true, 
           email_verification_token = NULL, 
           email_verification_expires = NULL 
       WHERE id = $1`,
      [user.id]
    );

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: user.id,
      action: "EMAIL_VERIFIED",
      entity_type: "user",
      entity_id: user.id,
      ...metadata,
    });

    res.json({ message: "Email verified successfully" });
  } catch (error: any) {
    console.error("Verify email error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Resend verification email
router.post("/resend-verification", authenticate, async (req: AuthRequest, res) => {
  try {
    const userResult = await pool.query(
      "SELECT id, email, email_verified, email_verification_token, email_verification_expires FROM users WHERE id = $1",
      [req.userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    const user = userResult.rows[0];

    if (user.email_verified) {
      return res.status(400).json({ error: "Email is already verified" });
    }

    // Generate new verification token
    const verificationToken = crypto.randomBytes(32).toString("hex");
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    await pool.query(
      `UPDATE users 
       SET email_verification_token = $1, 
           email_verification_expires = $2 
       WHERE id = $3`,
      [verificationToken, verificationExpires, user.id]
    );

    // Send verification email
    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
    const verificationUrl = `${frontendUrl}/verify-email?token=${verificationToken}`;
    await emailService.sendVerificationEmail(user.email, verificationToken, verificationUrl);

    res.json({ message: "Verification email sent successfully" });
  } catch (error: any) {
    console.error("Resend verification error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Login
router.post("/login", loginRateLimit, async (req, res) => {
  try {
    const { email, password, rememberMe } = req.body;

    if (isDev) {
      console.log("[POST /auth/login] Login attempt");
    }

    if (!email || !password) {
      if (isDev) console.log("[POST /auth/login] Missing email or password");
      return res.status(400).json({ error: "Email and password are required" });
    }

    // Find user
    const result = await pool.query(
      "SELECT id, email, password_hash, full_name, role, account_locked_until, failed_login_attempts, email_verified, must_change_password FROM users WHERE email = $1",
      [email]
    );

    if (result.rows.length === 0) {
      if (isDev) console.log("[POST /auth/login] User not found");
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const user = result.rows[0];

    // Check if account is locked
    if (user.account_locked_until && new Date(user.account_locked_until) > new Date()) {
      return res.status(403).json({
        error: "Account is locked. Please try again later.",
      });
    }

    // Verify password
    const isValid = await bcrypt.compare(password, user.password_hash);
    
    if (!isValid) {
      if (isDev) console.log("[POST /auth/login] Invalid password");
      // Increment failed login attempts
      const failedAttempts = (user.failed_login_attempts || 0) + 1;
      const maxAttempts = 5;
      const lockDuration = 30 * 60 * 1000; // 30 minutes

      if (failedAttempts >= maxAttempts) {
        const lockUntil = new Date(Date.now() + lockDuration);
        await pool.query(
          "UPDATE users SET failed_login_attempts = $1, account_locked_until = $2 WHERE id = $3",
          [failedAttempts, lockUntil, user.id]
        );
        return res.status(403).json({
          error: "Too many failed login attempts. Account locked for 30 minutes.",
        });
      }

      await pool.query(
        "UPDATE users SET failed_login_attempts = $1 WHERE id = $2",
        [failedAttempts, user.id]
      );

      return res.status(401).json({ error: "Invalid credentials" });
    }

    // Reset failed login attempts on successful login
    await pool.query(
      "UPDATE users SET failed_login_attempts = 0, account_locked_until = NULL WHERE id = $1",
      [user.id]
    );

    if (isDev) {
      console.log("[POST /auth/login] Password verified");
      console.log("[POST /auth/login] User role:", user.role);
    }

    // Generate token with expiration based on rememberMe
    const secret = process.env.JWT_SECRET;
    if (!secret || secret === "your-secret-key-change-in-production") {
      console.error("JWT_SECRET is not set or using default value. This is insecure!");
      return res.status(500).json({ error: "Server configuration error" });
    }
    // If rememberMe is true, token expires in 30 days, otherwise 2 hours
    const expiresIn = rememberMe ? "30d" : "2h";
    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        emailVerified: user.email_verified,
        mustChangePassword: !!user.must_change_password,
      },
      secret as string,
      { expiresIn }
    );

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: user.id,
      action: "USER_LOGIN",
      entity_type: "user",
      entity_id: user.id,
      ...metadata,
    });

    setAuthCookie(res, token, rememberMe);
    if (isDev) console.log("[POST /auth/login] Login successful");
    res.json({
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
        email_verified: user.email_verified,
        must_change_password: !!user.must_change_password,
      },
      token,
      ...(user.email_verified === false && { 
        warning: "Please verify your email address to access all features" 
      }),
    });
  } catch (error: any) {
    console.error("[POST /auth/login] Login error:", error);
    if (isDev) {
      console.error("[POST /auth/login] Error stack:", error.stack);
    }
    res.status(500).json({ error: error.message });
  }
});

// Request password reset
router.post("/forgot-password", passwordResetRateLimit, async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }

    // Find user
    const userResult = await pool.query("SELECT id, email, full_name FROM users WHERE email = $1", [email]);

    // Don't reveal if user exists (security best practice)
    if (userResult.rows.length === 0) {
      return res.json({ message: "If an account exists with this email, a password reset link has been sent." });
    }

    const user = userResult.rows[0];

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    // Store reset token
    await pool.query(
      "INSERT INTO password_reset_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)",
      [user.id, resetToken, expiresAt]
    );

    // Generate reset URL
    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
    const resetUrl = `${frontendUrl}/reset-password?token=${resetToken}`;

    // Send email
    await emailService.sendPasswordResetEmail(user.email, resetToken, resetUrl);

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: user.id,
      action: "PASSWORD_RESET_REQUESTED",
      entity_type: "user",
      entity_id: user.id,
      ...metadata,
    });

    res.json({ message: "If an account exists with this email, a password reset link has been sent." });
  } catch (error: any) {
    console.error("Forgot password error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Reset password
router.post("/reset-password", async (req, res) => {
  try {
    const { token, password } = req.body;

    if (!token || !password) {
      return res.status(400).json({ error: "Token and password are required" });
    }

    // Validate password complexity
    const passwordValidation = validatePasswordComplexity(password);
    if (!passwordValidation.valid) {
      return res.status(400).json({ 
        error: "Password does not meet requirements",
        details: passwordValidation.errors
      });
    }

    // Find valid reset token
    const tokenResult = await pool.query(
      `SELECT prt.*, u.id as user_id, u.email 
       FROM password_reset_tokens prt
       JOIN users u ON prt.user_id = u.id
       WHERE prt.token = $1 AND prt.expires_at > NOW() AND prt.used = false`,
      [token]
    );

    if (tokenResult.rows.length === 0) {
      return res.status(400).json({ error: "Invalid or expired reset token" });
    }

    const resetToken = tokenResult.rows[0];

    // Hash new password
    const passwordHash = await bcrypt.hash(password, 10);

    // Update password and mark token as used
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("UPDATE users SET password_hash = $1, failed_login_attempts = 0, account_locked_until = NULL WHERE id = $2", [
        passwordHash,
        resetToken.user_id,
      ]);
      await client.query("UPDATE password_reset_tokens SET used = true WHERE id = $1", [resetToken.id]);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: resetToken.user_id,
      action: "PASSWORD_RESET",
      entity_type: "user",
      entity_id: resetToken.user_id,
      ...metadata,
    });

    res.json({ message: "Password has been reset successfully" });
  } catch (error: any) {
    console.error("Reset password error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Change password (authenticated users)
router.post("/change-password", authenticate, async (req: AuthRequest, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: "Current password and new password are required" });
    }

    // Validate password complexity
    const passwordValidation = validatePasswordComplexity(newPassword);
    if (!passwordValidation.valid) {
      return res.status(400).json({ 
        error: "Password does not meet requirements",
        details: passwordValidation.errors
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({ error: "New password must be different from current password" });
    }

    // Get user with password hash
    const userResult = await pool.query(
      "SELECT id, password_hash FROM users WHERE id = $1",
      [req.userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    const user = userResult.rows[0];

    // Verify current password
    const isValid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isValid) {
      return res.status(401).json({ error: "Current password is incorrect" });
    }

    // Hash new password
    const passwordHash = await bcrypt.hash(newPassword, 10);

    // Update password and clear first-login force flag
    await pool.query("UPDATE users SET password_hash = $1, must_change_password = false WHERE id = $2", [
      passwordHash,
      req.userId,
    ]);

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      action: "PASSWORD_CHANGED",
      entity_type: "user",
      entity_id: req.userId,
      ...metadata,
    });

    res.json({ message: "Password changed successfully" });
  } catch (error: any) {
    console.error("Change password error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Admin reset password (Admin only)
router.post("/admin/reset-password", authenticate, async (req: AuthRequest, res) => {
  try {
    // Check if user is admin
    const adminCheck = await pool.query("SELECT role FROM users WHERE id = $1", [req.userId]);
    if (adminCheck.rows.length === 0 || adminCheck.rows[0].role !== "admin") {
      return res.status(403).json({ error: "Only admins can reset passwords" });
    }

    const { email, newPassword } = req.body;

    if (!email || !newPassword) {
      return res.status(400).json({ error: "Email and new password are required" });
    }

    // Validate password complexity
    const passwordValidation = validatePasswordComplexity(newPassword);
    if (!passwordValidation.valid) {
      return res.status(400).json({ 
        error: "Password does not meet requirements",
        details: passwordValidation.errors
      });
    }

    // Find user
    const userResult = await pool.query("SELECT id, email FROM users WHERE email = $1", [email]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    // Hash new password
    const passwordHash = await bcrypt.hash(newPassword, 10);

    // Update password, reset failed login attempts, and force change on next login
    await pool.query(
      "UPDATE users SET password_hash = $1, failed_login_attempts = 0, account_locked_until = NULL, must_change_password = true WHERE email = $2",
      [passwordHash, email]
    );

    // Audit log
    const metadata = getRequestMetadata(req);
    await auditService.log({
      user_id: req.userId,
      action: "ADMIN_PASSWORD_RESET",
      entity_type: "user",
      entity_id: userResult.rows[0].id,
      new_values: { email, password_reset_by: req.userId },
      ...metadata,
    });

    res.json({ message: "Password reset successfully" });
  } catch (error: any) {
    console.error("Admin reset password error:", error);
    res.status(500).json({ error: error.message });
  }
});

// Get current user
router.get("/me", authenticate, async (req: AuthRequest, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: "User not authenticated" });
    }

    const result = await pool.query(
      "SELECT id, email, full_name, role, email_verified, must_change_password FROM users WHERE id = $1",
      [req.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json({ user: result.rows[0] });
  } catch (error: any) {
    console.error("Get current user error:", error);
    res.status(500).json({ error: error.message });
  }
});

router.post("/logout", async (_req, res) => {
  const secure = process.env.NODE_ENV === "production";
  res.setHeader(
    "Set-Cookie",
    `auth_token=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}`
  );
  res.json({ message: "Logged out" });
});

export default router;
