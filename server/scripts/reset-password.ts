import bcrypt from "bcryptjs";
import { pool } from "../db/connection.js";

async function resetPassword() {
  const email = process.argv[2];
  const newPassword = process.argv[3] || "password123";

  if (!email) {
    console.error("Usage: ts-node reset-password.ts <email> [newPassword]");
    process.exit(1);
  }

  try {
    // Check if user exists
    const userResult = await pool.query("SELECT id, email FROM users WHERE email = $1", [email]);
    
    if (userResult.rows.length === 0) {
      console.error(`User with email ${email} not found`);
      process.exit(1);
    }

    // Generate password hash
    const passwordHash = await bcrypt.hash(newPassword, 10);
    console.log(`Generated hash for password: ${newPassword}`);

    // Update password and reset failed login attempts
    await pool.query(
      "UPDATE users SET password_hash = $1, failed_login_attempts = 0, account_locked_until = NULL WHERE email = $2",
      [passwordHash, email]
    );

    console.log(`Password reset successfully for ${email}`);
    console.log(`New password: ${newPassword}`);
    
    process.exit(0);
  } catch (error: any) {
    console.error("Error resetting password:", error);
    process.exit(1);
  }
}

resetPassword();
