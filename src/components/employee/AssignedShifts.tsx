import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import { Clock, Sun, Moon, Sunrise, Calendar, MapPin, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface AssignedShiftsProps {
  employeeId: number;
}

const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const shiftSchedule = [
  { day: "Mon", shift: "Morning", time: "9:00 AM - 5:00 PM", location: "Office - HQ" },
  { day: "Tue", shift: "Morning", time: "9:00 AM - 5:00 PM", location: "Office - HQ" },
  { day: "Wed", shift: "Morning", time: "9:00 AM - 5:00 PM", location: "Remote" },
  { day: "Thu", shift: "Morning", time: "9:00 AM - 5:00 PM", location: "Office - HQ" },
  { day: "Fri", shift: "Morning", time: "9:00 AM - 5:00 PM", location: "Office - HQ" },
  { day: "Sat", shift: "Off", time: "-", location: "-" },
  { day: "Sun", shift: "Off", time: "-", location: "-" },
];

const upcomingShifts = [
  { date: "Mon, Jan 27", shift: "Morning Shift", time: "9:00 AM - 5:00 PM", team: "Engineering Team", status: "scheduled" },
  { date: "Tue, Jan 28", shift: "Morning Shift", time: "9:00 AM - 5:00 PM", team: "Engineering Team", status: "scheduled" },
  { date: "Wed, Jan 29", shift: "Remote Day", time: "9:00 AM - 5:00 PM", team: "Engineering Team", status: "scheduled" },
  { date: "Thu, Jan 30", shift: "Morning Shift", time: "9:00 AM - 5:00 PM", team: "Engineering Team", status: "scheduled" },
  { date: "Fri, Jan 31", shift: "Morning Shift", time: "9:00 AM - 5:00 PM", team: "Engineering Team", status: "scheduled" },
];

const getShiftIcon = (shift: string) => {
  switch (shift.toLowerCase()) {
    case "morning":
      return <Sunrise className="w-4 h-4" />;
    case "evening":
      return <Sun className="w-4 h-4" />;
    case "night":
      return <Moon className="w-4 h-4" />;
    default:
      return <Clock className="w-4 h-4" />;
  }
};

const getShiftColor = (shift: string) => {
  switch (shift.toLowerCase()) {
    case "morning":
      return "bg-warning/10 text-warning";
    case "evening":
      return "bg-info/10 text-info";
    case "night":
      return "bg-primary/10 text-primary";
    case "off":
      return "bg-muted text-muted-foreground";
    default:
      return "bg-secondary text-secondary-foreground";
  }
};

export const AssignedShifts = ({ employeeId }: AssignedShiftsProps) => {
  const { t } = useTranslation();
  return (
    <div className="space-y-6">
      {/* Weekly Schedule */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-card rounded-xl shadow-card border border-border/50 overflow-hidden"
      >
        <div className="p-4 border-b border-border">
          <h3 className="text-lg font-semibold text-foreground">{t("shiftsPage.myShifts")}</h3>
          <p className="text-sm text-muted-foreground">{t("shiftsPage.subtitle")}</p>
        </div>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-px bg-border">
          {shiftSchedule.map((day, index) => (
            <motion.div
              key={day.day}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              className={`bg-card p-3 sm:p-4 text-center ${day.shift === "Off" ? "bg-muted/30" : ""}`}
            >
              <p className="text-sm font-medium text-muted-foreground mb-2">{day.day}</p>
              <div className={`inline-flex items-center justify-center w-10 h-10 rounded-full mb-2 ${getShiftColor(day.shift)}`}>
                {getShiftIcon(day.shift)}
              </div>
              <p className="text-xs font-medium text-foreground">{day.shift}</p>
              {day.time !== "-" && (
                <p className="text-xs text-muted-foreground mt-1">{day.time}</p>
              )}
            </motion.div>
          ))}
        </div>
      </motion.div>

      {/* Shift Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        {[
          { label: t("profileComponents.assignedShifts.weeklyHours"), value: "40h", sublabel: t("shiftsPage.week"), icon: Clock, color: "primary" },
          { label: t("profileComponents.assignedShifts.workDays"), value: "5", sublabel: t("profileComponents.assignedShifts.monToFri"), icon: Calendar, color: "success" },
          { label: t("profileComponents.assignedShifts.remoteDays"), value: "1", sublabel: t("profileComponents.leaveBalance.durationDay"), icon: MapPin, color: "info" },
        ].map((stat, index) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 + index * 0.1 }}
            className="bg-card rounded-xl p-4 shadow-card border border-border/50"
          >
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-lg bg-${stat.color}/10 flex items-center justify-center`}>
                <stat.icon className={`w-5 h-5 text-${stat.color}`} />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{stat.value}</p>
                <p className="text-sm text-muted-foreground">{stat.label}</p>
                <p className="text-xs text-muted-foreground">{stat.sublabel}</p>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Upcoming Shifts */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="bg-card rounded-xl shadow-card border border-border/50 overflow-hidden"
      >
        <div className="p-4 border-b border-border">
          <h3 className="text-lg font-semibold text-foreground">{t("shiftsPage.teamShifts")}</h3>
          <p className="text-sm text-muted-foreground">{t("profileComponents.assignedShifts.upcomingNextDays", { count: 5 })}</p>
        </div>
        
        <div className="divide-y divide-border">
          {upcomingShifts.map((shift, index) => (
            <motion.div
              key={shift.date}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.5 + index * 0.05 }}
              className="p-4 hover:bg-muted/50 transition-colors"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-foreground break-words">{shift.date}</p>
                    <p className="text-sm text-muted-foreground break-words">{shift.shift}</p>
                  </div>
                </div>
                
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary" className="font-normal">
                    <Clock className="w-3 h-3 mr-1" />
                    {shift.time}
                  </Badge>
                  <Badge variant="outline" className="font-normal">
                    <Users className="w-3 h-3 mr-1" />
                    {shift.team}
                  </Badge>
                  <Badge className="bg-success/10 text-success hover:bg-success/20">
                    {t("profileComponents.assignedShifts.scheduled")}
                  </Badge>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </div>
  );
};
