import { APP_TIMEZONE } from "@/lib/app-timezone";

export const formatTime12 = (dateOrString: Date | string | number) => {
  const d = typeof dateOrString === "string" || typeof dateOrString === "number" ? new Date(dateOrString) : dateOrString;
  return d.toLocaleTimeString("en-BD", {
    timeZone: APP_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

export const formatDateTime12 = (dateOrString: Date | string | number) => {
  const d = typeof dateOrString === "string" || typeof dateOrString === "number" ? new Date(dateOrString) : dateOrString;
  return d.toLocaleString("en-BD", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

export const formatCurrencyBDT = (amount: number, options?: { minimumFractionDigits?: number; maximumFractionDigits?: number }) => {
  const { minimumFractionDigits = 2, maximumFractionDigits = 2 } = options || {};
  try {
    return new Intl.NumberFormat("en-BD", {
      style: "currency",
      currency: "BDT",
      minimumFractionDigits,
      maximumFractionDigits,
    }).format(amount);
  } catch {
    // Fallback
    const fixed = amount.toFixed(Math.max(0, Math.min(20, maximumFractionDigits)));
    return `৳${fixed}`;
  }
};

