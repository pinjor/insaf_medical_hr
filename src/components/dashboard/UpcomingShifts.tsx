import { motion } from "framer-motion";
import { Clock, MapPin, Users, Loader2 } from "lucide-react";
import { useShifts } from "@/hooks/useShifts";
import { useShiftTemplates } from "@/hooks/useShifts";
import { useEmployees } from "@/hooks/useEmployees";
import { useRole } from "@/hooks/useRole";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { format, startOfDay, endOfDay } from "date-fns";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

export const UpcomingShifts = () => {
  const { t, i18n } = useTranslation();
  const { isAdmin, isManagerOrAdmin } = useRole();
  const { data: currentEmployee } = useCurrentEmployee();
  const navigate = useNavigate();
  const today = new Date();
  const todayStart = format(startOfDay(today), "yyyy-MM-dd");
  const todayEnd = format(endOfDay(today), "yyyy-MM-dd");
  
  const { data: shifts = [], isLoading: shiftsLoading } = useShifts(todayStart, todayEnd);
  const { data: templates = [] } = useShiftTemplates();
  const { data: employees = [], isLoading: employeesLoading } = useEmployees();

  // Group shifts by template and get employee count
  // For employees: filter to show only their shifts
  const shiftsByTemplate = useMemo(() => {
    const grouped = new Map();
    
    // Filter shifts based on role
    const relevantShifts = isAdmin || isManagerOrAdmin 
      ? shifts 
      : shifts.filter(shift => shift.employee_id === currentEmployee?.id);
    
    relevantShifts.forEach(shift => {
      const template = templates.find(t => t.id === shift.shift_template_id);
      if (!template) return;
      
      const key = template.id;
      if (!grouped.has(key)) {
        grouped.set(key, {
          id: template.id,
          name: template.name,
          startTime: template.start_time,
          endTime: template.end_time,
          employees: new Set(),
          status: shift.status,
        });
      }
      
      grouped.get(key).employees.add(shift.employee_id);
    });
    
    return Array.from(grouped.values()).map(group => ({
      id: group.id,
      name: group.name,
      time: `${group.startTime} - ${group.endTime}`,
      employees: group.employees.size,
      status: group.status === "active" ? "active" : group.status === "scheduled" ? "scheduled" : "upcoming",
    }));
  }, [shifts, templates, isAdmin, isManagerOrAdmin, currentEmployee?.id]);
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.5 }}
      className="bg-card rounded-xl p-6 shadow-card border border-border/50"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <h3 className="text-lg font-semibold text-foreground">
          {isAdmin || isManagerOrAdmin ? t("dashboard.todayShifts") : t("dashboard.myShifts")}
        </h3>
        <span className="inline-flex items-center text-xs font-medium text-foreground/80 bg-primary/10 border border-primary/20 px-3 py-1 rounded-full shadow-sm">
          {new Date().toLocaleDateString(i18n.language?.startsWith("bn") ? "bn-BD" : "en-US", {
            weekday: "long",
            month: "short",
            day: "numeric",
          })}
        </span>
      </div>
      <div className="space-y-3">
        {shiftsLoading || employeesLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : shiftsByTemplate.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">{t("dashboard.noShiftsToday")}</p>
        ) : (
          shiftsByTemplate.map((shift, index) => (
          <motion.div
            key={shift.id}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3, delay: 0.6 + index * 0.1 }}
            className={`flex items-center gap-4 p-4 rounded-xl transition-colors group cursor-pointer border 
              ${
                shift.status === "active"
                  ? "bg-gradient-to-br from-success/10 via-success/5 to-transparent border-success/20 hover:from-success/15"
                  : shift.status === "upcoming"
                  ? "bg-gradient-to-br from-warning/10 via-warning/5 to-transparent border-warning/20 hover:from-warning/15"
                  : "bg-muted/30 border-border/50 hover:bg-muted/50"
              }`}
            onClick={() => navigate("/shifts")}
          >
            <div className={`w-2 h-12 rounded-full ${
              shift.status === "active" 
                ? "bg-success animate-pulse-subtle" 
                : shift.status === "upcoming"
                ? "bg-warning"
                : "bg-muted-foreground/30"
            }`} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-1">
                <h4 className="font-medium text-foreground group-hover:text-primary transition-colors truncate pr-2">
                  {shift.name}
                </h4>
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full shadow-sm ${
                  shift.status === "active"
                    ? "bg-success/10 text-success"
                    : shift.status === "upcoming"
                    ? "bg-warning/10 text-warning"
                    : "bg-muted text-muted-foreground"
                }`}>
                  {shift.status === "active"
                    ? t("dashboard.shiftStatusActive")
                    : shift.status === "upcoming"
                    ? t("dashboard.shiftStatusUpcoming")
                    : t("dashboard.shiftStatusScheduled")}
                </span>
              </div>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {shift.time}
                </span>
                <span className="hidden sm:inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  {shift.department}
                </span>
                <span className="hidden sm:inline-flex items-center gap-1">
                  <Users className="w-3 h-3" />
                  {t("dashboard.shiftEmployeeCount", { count: shift.employees })}
                </span>
              </div>
            </div>
          </motion.div>
          ))
        )}
      </div>
    </motion.div>
  );
};
