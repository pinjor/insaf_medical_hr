import { motion } from "framer-motion";
import { Plus, UserPlus, CalendarPlus, Clock, FileText } from "lucide-react";
import { cn } from "@/lib/utils";

const actions = [
  {
    icon: UserPlus,
    label: "Add Employee",
    description: "Create new employee profile",
    color: "bg-primary/10 text-primary hover:bg-primary/20",
  },
  {
    icon: CalendarPlus,
    label: "Create Shift",
    description: "Set up new shift template",
    color: "bg-secondary/10 text-secondary hover:bg-secondary/20",
  },
  {
    icon: Clock,
    label: "Log Attendance",
    description: "Manual attendance entry",
    color: "bg-success/10 text-success hover:bg-success/20",
  },
  {
    icon: FileText,
    label: "New Report",
    description: "Generate custom report",
    color: "bg-info/10 text-info hover:bg-info/20",
  },
];

export const QuickActions = () => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.2 }}
      className="bg-card rounded-xl p-6 shadow-card border border-border/50"
    >
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-foreground">Quick Actions</h3>
        <button className="p-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors">
          <Plus className="w-4 h-4" />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {actions.map((action, index) => (
          <motion.button
            key={action.label}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.2, delay: 0.3 + index * 0.1 }}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className={cn(
              "flex flex-col items-start gap-2 p-4 rounded-xl transition-all duration-200",
              action.color
            )}
          >
            <action.icon className="w-5 h-5" />
            <div className="text-left">
              <p className="text-sm font-medium">{action.label}</p>
              <p className="text-xs opacity-70">{action.description}</p>
            </div>
          </motion.button>
        ))}
      </div>
    </motion.div>
  );
};
