import { motion } from "framer-motion";
import { Clock, UserCheck, Plane, Receipt, Calendar } from "lucide-react";
import { cn } from "@/lib/utils";

const activities = [
  {
    id: 1,
    type: "attendance",
    icon: UserCheck,
    title: "Sarah Johnson clocked in",
    time: "2 minutes ago",
    color: "bg-success/10 text-success",
  },
  {
    id: 2,
    type: "leave",
    icon: Plane,
    title: "Leave request from Mike Chen",
    time: "15 minutes ago",
    color: "bg-info/10 text-info",
  },
  {
    id: 3,
    type: "expense",
    icon: Receipt,
    title: "Expense claim submitted by Emily Davis",
    time: "1 hour ago",
    color: "bg-warning/10 text-warning",
  },
  {
    id: 4,
    type: "shift",
    icon: Calendar,
    title: "Shift schedule updated for Team A",
    time: "2 hours ago",
    color: "bg-primary/10 text-primary",
  },
  {
    id: 5,
    type: "attendance",
    icon: Clock,
    title: "Reconciliation request from John Doe",
    time: "3 hours ago",
    color: "bg-secondary/10 text-secondary",
  },
];

export const RecentActivity = () => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.4 }}
      className="bg-card rounded-xl p-6 shadow-card border border-border/50"
    >
      <h3 className="text-lg font-semibold text-foreground mb-6">Recent Activity</h3>
      <div className="space-y-4">
        {activities.map((activity, index) => (
          <motion.div
            key={activity.id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3, delay: 0.5 + index * 0.1 }}
            className="flex items-start gap-4 p-3 rounded-lg hover:bg-muted/50 transition-colors cursor-pointer group"
          >
            <div className={cn("p-2 rounded-lg", activity.color)}>
              <activity.icon className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                {activity.title}
              </p>
              <p className="text-xs text-muted-foreground mt-1">{activity.time}</p>
            </div>
          </motion.div>
        ))}
      </div>
      <button className="w-full mt-4 py-2 text-sm font-medium text-primary hover:text-primary/80 transition-colors">
        View all activity
      </button>
    </motion.div>
  );
};
