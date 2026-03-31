import { motion } from "framer-motion";
import { Clock, Sun, Moon, Sunset } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";

interface Shift {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  icon: "morning" | "day" | "evening" | "night";
  isActive: boolean;
}

const iconMap = {
  morning: Sun,
  day: Clock,
  evening: Sunset,
  night: Moon,
};

const colorMap = {
  morning: "bg-warning/10 text-warning border-warning/30",
  day: "bg-primary/10 text-primary border-primary/30",
  evening: "bg-orange-500/10 text-orange-500 border-orange-500/30",
  night: "bg-info/10 text-info border-info/30",
};

export const ShiftIndicator = () => {
  const { t } = useTranslation();
  const shifts: Shift[] = [
    { id: "1", name: t("shiftIndicator.morning"), startTime: "06:00", endTime: "14:00", icon: "morning", isActive: false },
    { id: "2", name: t("shiftIndicator.day"), startTime: "09:00", endTime: "17:00", icon: "day", isActive: true },
    { id: "3", name: t("shiftIndicator.evening"), startTime: "14:00", endTime: "22:00", icon: "evening", isActive: false },
    { id: "4", name: t("shiftIndicator.night"), startTime: "22:00", endTime: "06:00", icon: "night", isActive: false },
  ];
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.1 }}
      className="bg-card rounded-xl p-6 shadow-card border border-border/50"
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-foreground">{t("shiftIndicator.title")}</h3>
        <span className="text-sm text-muted-foreground">{t("shiftIndicator.today")}</span>
      </div>

      <div className="space-y-3">
        {shifts.map((shift, index) => {
          const Icon = iconMap[shift.icon];
          return (
            <motion.div
              key={shift.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 + index * 0.05 }}
              className={cn(
                "flex items-center justify-between p-3 rounded-lg border transition-all duration-200",
                shift.isActive
                  ? colorMap[shift.icon]
                  : "bg-muted/30 border-transparent"
              )}
            >
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "w-8 h-8 rounded-lg flex items-center justify-center",
                    shift.isActive ? "bg-white/50" : "bg-muted"
                  )}
                >
                  <Icon
                    className={cn(
                      "w-4 h-4",
                      shift.isActive ? "text-inherit" : "text-muted-foreground"
                    )}
                  />
                </div>
                <div>
                  <p
                    className={cn(
                      "text-sm font-medium",
                      shift.isActive ? "text-inherit" : "text-muted-foreground"
                    )}
                  >
                    {t("shiftIndicator.shiftName", { name: shift.name })}
                  </p>
                  <p
                    className={cn(
                      "text-xs",
                      shift.isActive ? "text-inherit/70" : "text-muted-foreground/70"
                    )}
                  >
                    {shift.startTime} - {shift.endTime}
                  </p>
                </div>
              </div>
              {shift.isActive && (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="flex items-center gap-1"
                >
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-success"></span>
                  </span>
                  <span className="text-xs font-medium">{t("shiftIndicator.active")}</span>
                </motion.div>
              )}
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
};
