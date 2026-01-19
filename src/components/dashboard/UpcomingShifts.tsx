import { motion } from "framer-motion";
import { Clock, MapPin, Users } from "lucide-react";

const shifts = [
  {
    id: 1,
    name: "Morning Shift",
    time: "06:00 - 14:00",
    department: "Operations",
    employees: 12,
    status: "active",
  },
  {
    id: 2,
    name: "Day Shift",
    time: "09:00 - 17:00",
    department: "Administration",
    employees: 25,
    status: "upcoming",
  },
  {
    id: 3,
    name: "Evening Shift",
    time: "14:00 - 22:00",
    department: "Customer Support",
    employees: 8,
    status: "upcoming",
  },
  {
    id: 4,
    name: "Night Shift",
    time: "22:00 - 06:00",
    department: "Security",
    employees: 4,
    status: "scheduled",
  },
];

export const UpcomingShifts = () => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.5 }}
      className="bg-card rounded-xl p-6 shadow-card border border-border/50"
    >
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-foreground">Today's Shifts</h3>
        <span className="text-xs font-medium text-muted-foreground bg-muted px-3 py-1 rounded-full">
          {new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
        </span>
      </div>
      <div className="space-y-3">
        {shifts.map((shift, index) => (
          <motion.div
            key={shift.id}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3, delay: 0.6 + index * 0.1 }}
            className="flex items-center gap-4 p-4 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors group cursor-pointer"
          >
            <div className={`w-2 h-12 rounded-full ${
              shift.status === "active" 
                ? "bg-success animate-pulse-subtle" 
                : shift.status === "upcoming"
                ? "bg-warning"
                : "bg-muted-foreground/30"
            }`} />
            <div className="flex-1">
              <div className="flex items-center justify-between mb-1">
                <h4 className="font-medium text-foreground group-hover:text-primary transition-colors">
                  {shift.name}
                </h4>
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                  shift.status === "active"
                    ? "bg-success/10 text-success"
                    : shift.status === "upcoming"
                    ? "bg-warning/10 text-warning"
                    : "bg-muted text-muted-foreground"
                }`}>
                  {shift.status}
                </span>
              </div>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {shift.time}
                </span>
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  {shift.department}
                </span>
                <span className="flex items-center gap-1">
                  <Users className="w-3 h-3" />
                  {shift.employees} employees
                </span>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
};
