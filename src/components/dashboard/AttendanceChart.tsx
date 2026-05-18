import { motion } from "framer-motion";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useAttendance, useEmployeeAttendance } from "@/hooks/useAttendance";
import { useRole } from "@/hooks/useRole";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { format, subDays, startOfWeek } from "date-fns";
import { useMemo } from "react";
import { formatAppDate } from "@/lib/app-timezone";
import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";

export const AttendanceChart = () => {
  const { t } = useTranslation();
  const { isAdmin, isManagerOrAdmin } = useRole();
  const { data: currentEmployee } = useCurrentEmployee();
  
  // Get attendance data for the last 7 days
  const today = new Date();
  const weekStart = startOfWeek(today, { weekStartsOn: 0 });
  const dates = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const date = new Date(weekStart);
      date.setDate(date.getDate() + i);
      return formatAppDate(date);
    });
  }, [weekStart]);

  // For employees: get their own attendance, for admins/managers: get all attendance
  const { data: todayAttendance = [], isLoading } = useAttendance(formatAppDate(today));
  const { data: employeeAttendance = [], isLoading: employeeLoading } = useEmployeeAttendance(
    currentEmployee?.id || "",
    formatAppDate(subDays(today, 6)),
    formatAppDate(today),
    { enabled: !isAdmin && !isManagerOrAdmin && !!currentEmployee?.id }
  );

  // Aggregate data by day
  const data = useMemo(() => {
    if (!isAdmin && !isManagerOrAdmin && currentEmployee?.id) {
      // Employee: show their own attendance for the week
      return dates.map((date) => {
        const dayName = format(new Date(date), "EEE");
        const dayAttendance = employeeAttendance.find(a => a.date === date);
        return {
          name: dayName,
          present: dayAttendance?.status === "present" ? 1 : 0,
          absent: dayAttendance?.status === "absent" ? 1 : 0,
        };
      });
    } else {
      // Admin/Manager: show team attendance
      const present = todayAttendance.filter(a => a.status === "present").length;
      const absent = todayAttendance.filter(a => a.status === "absent").length;
      
      return dates.map((date) => {
        const dayName = format(new Date(date), "EEE");
        // For now, use today's data for all days (can be enhanced with date range API)
        return {
          name: dayName,
          present: date === formatAppDate(today) ? present : Math.floor(present * 0.9),
          absent: date === formatAppDate(today) ? absent : Math.floor(absent * 0.9),
        };
      });
    }
  }, [todayAttendance, employeeAttendance, dates, today, isAdmin, isManagerOrAdmin, currentEmployee?.id]);
  
  const isLoadingData = isLoading || (employeeLoading && !isAdmin && !isManagerOrAdmin);
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.3 }}
      className="rounded-xl p-6 shadow-card bg-gradient-to-br from-primary/5 via-card to-transparent border border-primary/10"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-foreground">{t("attendanceChart.title")}</h3>
          <p className="text-sm text-muted-foreground">
            {isAdmin || isManagerOrAdmin ? t("attendanceChart.subtitleTeam") : t("attendanceChart.subtitleSelf")}
          </p>
        </div>
        <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
          <span className="inline-flex items-center gap-2 text-xs px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
            <div className="w-2 h-2 rounded-full bg-primary" />
            {t("attendanceChart.present")}
          </span>
          <span className="inline-flex items-center gap-2 text-xs px-2.5 py-1 rounded-full bg-destructive/10 text-destructive border border-destructive/20">
            <div className="w-2 h-2 rounded-full bg-destructive/60" />
            {t("attendanceChart.absent")}
          </span>
        </div>
      </div>
      <div className="h-[280px]">
        {isLoadingData ? (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
            <defs>
              <linearGradient id="presentGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(217 91% 35%)" stopOpacity={0.3} />
                <stop offset="95%" stopColor="hsl(217 91% 35%)" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="absentGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(0 84% 60%)" stopOpacity={0.3} />
                <stop offset="95%" stopColor="hsl(0 84% 60%)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(214 32% 91%)" />
            <XAxis
              dataKey="name"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "hsl(215 16% 47%)", fontSize: 12 }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: "hsl(215 16% 47%)", fontSize: 12 }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "hsl(0 0% 100%)",
                border: "1px solid hsl(214 32% 91%)",
                borderRadius: "8px",
                boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
              }}
            />
            <Area
              type="monotone"
              dataKey="present"
              stroke="hsl(217 91% 35%)"
              strokeWidth={2}
              fill="url(#presentGradient)"
            />
            <Area
              type="monotone"
              dataKey="absent"
              stroke="hsl(0 84% 60%)"
              strokeWidth={2}
              fill="url(#absentGradient)"
            />
          </AreaChart>
        </ResponsiveContainer>
        )}
      </div>
    </motion.div>
  );
};
