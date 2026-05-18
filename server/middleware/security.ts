import { Request, Response, NextFunction } from "express";

/**
 * Security middleware for production
 */

// CORS configuration
export const corsOptions = {
  origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) {
      console.log("[CORS] Allowing request with no origin (mobile app)");
      return callback(null, true);
    }
    
    console.log(`[CORS] Request origin: ${origin}`);
    
    // Get allowed origins from environment or use defaults (trim spaces; ignore empty entries)
    const allowedOrigins = (
      process.env.ALLOWED_ORIGINS?.split(",") ||
      [process.env.FRONTEND_URL || "http://localhost:5173"]
    )
      .map((o) => o.trim())
      .filter(Boolean);
    
    // In development, allow localhost on any port and any IP address
    if (process.env.NODE_ENV === "development" || process.env.NODE_ENV !== "production") {
      if (origin.startsWith("http://localhost:") || 
          origin.startsWith("http://127.0.0.1:") ||
          origin.startsWith("http://10.") ||
          origin.startsWith("http://192.168.")) {
        console.log(`[CORS] Allowing development origin: ${origin}`);
        return callback(null, true);
      }
    }
    
    // Check if origin is in allowed list
    if (allowedOrigins.includes(origin) || allowedOrigins.includes("*")) {
      console.log(`[CORS] Allowing origin from allowed list: ${origin}`);
      callback(null, true);
    } else {
      console.log(`[CORS] Rejecting origin: ${origin}`);
      callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: true,
  optionsSuccessStatus: 200,
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS", "HEAD"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Accept", "Origin"],
  exposedHeaders: ["Content-Length", "Content-Type"],
  maxAge: 86400, // 24 hours
};

// Security headers middleware
export const securityHeaders = (req: Request, res: Response, next: NextFunction) => {
  // Prevent clickjacking
  res.setHeader("X-Frame-Options", "DENY");
  // Prevent MIME type sniffing
  res.setHeader("X-Content-Type-Options", "nosniff");
  // Enable XSS protection
  res.setHeader("X-XSS-Protection", "1; mode=block");
  // Referrer policy
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  // Content Security Policy
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';"
  );
  next();
};

// Error handler that doesn't expose stack traces in production
export const errorHandler = (
  error: any,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const isDevelopment = process.env.NODE_ENV === "development";
  
  console.error("Error:", {
    message: error.message,
    stack: isDevelopment ? error.stack : undefined,
    path: req.path,
    method: req.method,
  });

  const status = error.status || error.statusCode || 500;
  const message = isDevelopment ? error.message : "Internal server error";

  res.status(status).json({
    error: message,
    ...(isDevelopment && { stack: error.stack }),
  });
};
