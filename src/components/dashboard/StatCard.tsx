import { motion } from "framer-motion";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatCardProps {
  title: string;
  value: string | number;
  change?: string;
  changeType?: "positive" | "negative" | "neutral";
  icon: LucideIcon;
  iconColor?: string;
  delay?: number;
  onClick?: () => void;
  className?: string;
  variant?: "primary" | "success" | "info" | "neutral";
}

export const StatCard = ({
  title,
  value,
  change,
  changeType = "neutral",
  icon: Icon,
  iconColor = "bg-primary/10 text-primary",
  delay = 0,
  onClick,
  className,
  variant = "neutral",
}: StatCardProps) => {
  const variantClasses =
    variant === "primary"
      ? "bg-gradient-to-br from-primary/20 via-primary/10 to-primary/0 border border-primary/30"
      : variant === "success"
      ? "bg-gradient-to-br from-success/20 via-success/10 to-success/0 border border-success/30"
      : variant === "info"
      ? "bg-gradient-to-br from-info/20 via-info/10 to-info/0 border border-info/30"
      : "bg-card border border-border/50";

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      whileHover={{ y: -4, boxShadow: "0 12px 28px -12px rgba(0,0,0,0.25)" }}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      className={cn(
        "rounded-xl p-6 shadow-card hover:shadow-card-hover transition-all relative overflow-hidden",
        variantClasses,
        onClick && "cursor-pointer hover:ring-2 hover:ring-primary/20",
        className
      )}
    >
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <motion.p
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3, delay: delay + 0.2 }}
            className="text-3xl font-bold text-foreground"
          >
            {value}
          </motion.p>
          {change && (
            <p
              className={cn(
                "text-sm font-medium",
                changeType === "positive" && "text-success",
                changeType === "negative" && "text-destructive",
                changeType === "neutral" && "text-muted-foreground"
              )}
            >
              {change}
            </p>
          )}
        </div>
        <div className={cn("p-3 rounded-xl shadow-inner", iconColor)}>
          <Icon className="w-6 h-6" />
        </div>
      </div>
    </motion.div>
  );
};
