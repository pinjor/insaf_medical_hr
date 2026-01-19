import { motion } from "framer-motion";
import { Users, UserCheck, UserX, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

interface SummaryItem {
  label: string;
  value: number;
  icon: React.ElementType;
  color: string;
  bgColor: string;
}

const summaryData: SummaryItem[] = [
  {
    label: "Total Staff",
    value: 248,
    icon: Users,
    color: "text-primary",
    bgColor: "bg-primary/10",
  },
  {
    label: "Checked In",
    value: 186,
    icon: UserCheck,
    color: "text-success",
    bgColor: "bg-success/10",
  },
  {
    label: "Not Yet In",
    value: 47,
    icon: Clock,
    color: "text-warning",
    bgColor: "bg-warning/10",
  },
  {
    label: "On Leave",
    value: 15,
    icon: UserX,
    color: "text-info",
    bgColor: "bg-info/10",
  },
];

export const TodaysSummary = () => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.2 }}
      className="bg-card rounded-xl p-6 shadow-card border border-border/50"
    >
      <h3 className="text-lg font-semibold text-foreground mb-4">
        Today's Attendance
      </h3>

      <div className="grid grid-cols-2 gap-4">
        {summaryData.map((item, index) => {
          const Icon = item.icon;
          return (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2 + index * 0.05 }}
              className="p-4 rounded-lg bg-muted/30"
            >
              <div className="flex items-center gap-3 mb-2">
                <div
                  className={cn(
                    "w-8 h-8 rounded-lg flex items-center justify-center",
                    item.bgColor
                  )}
                >
                  <Icon className={cn("w-4 h-4", item.color)} />
                </div>
              </div>
              <p className="text-2xl font-bold text-foreground">{item.value}</p>
              <p className="text-xs text-muted-foreground">{item.label}</p>
            </motion.div>
          );
        })}
      </div>

      {/* Progress Bar */}
      <div className="mt-6">
        <div className="flex items-center justify-between text-sm mb-2">
          <span className="text-muted-foreground">Attendance Rate</span>
          <span className="font-medium text-foreground">75%</span>
        </div>
        <div className="h-2 rounded-full bg-muted overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: "75%" }}
            transition={{ duration: 1, delay: 0.5 }}
            className="h-full rounded-full bg-gradient-to-r from-success to-success/70"
          />
        </div>
      </div>
    </motion.div>
  );
};
