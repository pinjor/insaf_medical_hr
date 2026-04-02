import { motion } from "framer-motion";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { useLeaveRequests } from "@/hooks/useLeave";
import { useEmployees } from "@/hooks/useEmployees";
import { useRole } from "@/hooks/useRole";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useLeaveBalance } from "@/hooks/useLeave";
import { Loader2 } from "lucide-react";
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

type LeaveSlice = { nameKey: string; value: number; color: string };

export const LeaveOverview = () => {
  const { t } = useTranslation();
  const { isAdmin, isManagerOrAdmin } = useRole();
  const { data: currentEmployee } = useCurrentEmployee();
  const navigate = useNavigate();

  const { data: leaveRequests = [], isLoading } = useLeaveRequests(
    isAdmin || isManagerOrAdmin ? undefined : currentEmployee?.id,
    isAdmin || isManagerOrAdmin ? "pending" : undefined
  );
  const { data: employees = [], isLoading: employeesLoading } = useEmployees();
  const { data: leaveBalance = [], isLoading: balanceLoading } = useLeaveBalance(
    currentEmployee?.id,
    undefined,
    { enabled: !isAdmin && !isManagerOrAdmin && !!currentEmployee?.id }
  );

  const employeeMap = new Map(employees.map((emp) => [emp.id, emp]));

  const normalizeText = (value: string | undefined, fallback: string) => {
    const v = (value || "").replace(/\s+/g, " ").trim();
    if (!v) return fallback;
    return v.length > 60 ? `${v.slice(0, 57)}...` : v;
  };

  const pendingRequests = useMemo(() => {
    if (isAdmin || isManagerOrAdmin) {
      return leaveRequests
        .filter((req) => req.status === "pending")
        .slice(0, 3)
        .map((req) => {
          const employee = employeeMap.get(req.employee_id);
          const avatarRaw =
            employee?.avatar ||
            employee?.full_name
              ?.split(" ")
              .map((n) => n[0])
              .join("")
              .toUpperCase()
              .slice(0, 2) ||
            "U";
          const avatar = String(avatarRaw).slice(0, 2).toUpperCase();
          return {
            id: req.id,
            name: normalizeText(employee?.full_name, t("common.unknown")),
            days: req.days,
            type: normalizeText(req.leave_type?.name, t("nav.leave")),
            avatar,
          };
        });
    }
    return leaveRequests
      .filter((req) => req.status === "pending")
      .slice(0, 3)
      .map((req) => ({
        id: req.id,
        name: t("dashboard.myRequest"),
        days: req.days,
        type: req.leave_type?.name || t("nav.leave"),
        avatar:
          currentEmployee?.full_name
            ?.split(" ")
            .map((n) => n[0])
            .join("")
            .toUpperCase()
            .slice(0, 2) || "U",
      }));
  }, [leaveRequests, employees, isAdmin, isManagerOrAdmin, currentEmployee, employeeMap, t]);

  const leaveData: LeaveSlice[] = useMemo(() => {
    if (isAdmin || isManagerOrAdmin) {
      return [
        {
          nameKey: "leaveChart.annual",
          value: pendingRequests.filter((r) => r.type.includes("Annual")).length * 20,
          color: "hsl(217 91% 35%)",
        },
        {
          nameKey: "leaveChart.sick",
          value: pendingRequests.filter((r) => r.type.includes("Sick")).length * 10,
          color: "hsl(0 84% 60%)",
        },
        {
          nameKey: "leaveChart.personal",
          value: pendingRequests.filter((r) => r.type.includes("Personal")).length * 5,
          color: "hsl(180 55% 40%)",
        },
        {
          nameKey: "leaveChart.remaining",
          value: Math.max(0, 100 - pendingRequests.length * 15),
          color: "hsl(210 20% 94%)",
        },
      ].filter((item) => item.value > 0);
    }
    const totalDays = leaveBalance.reduce((sum, bal) => sum + (bal.total_days || 0), 0);
    const usedDays = leaveBalance.reduce((sum, bal) => sum + (bal.used_days || 0), 0);
    const remainingDays = totalDays - usedDays;

    return [
      { nameKey: "leaveChart.used", value: usedDays, color: "hsl(0 84% 60%)" },
      { nameKey: "leaveChart.remainingBalance", value: remainingDays, color: "hsl(217 91% 35%)" },
    ].filter((item) => item.value > 0);
  }, [pendingRequests, leaveBalance, isAdmin, isManagerOrAdmin]);

  const chartData = useMemo(
    () => leaveData.map((d) => ({ ...d, name: t(d.nameKey), color: d.color })),
    [leaveData, t]
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.6 }}
      className="rounded-xl p-6 shadow-card bg-gradient-to-br from-info/10 via-card to-transparent border border-info/20"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <h3 className="text-lg font-semibold text-foreground">
          {isAdmin || isManagerOrAdmin ? t("leaveOverview.titleAdmin") : t("leaveOverview.titleSelf")}
        </h3>
        {isAdmin || isManagerOrAdmin ? (
          <button
            type="button"
            className="text-xs px-3 py-1 rounded-md bg-info text-white hover:opacity-90 transition-colors shadow-sm"
            onClick={() => navigate("/leave/requests")}
          >
            {t("leaveOverview.reviewRequests")}
          </button>
        ) : (
          <button
            type="button"
            className="text-xs px-3 py-1 rounded-md bg-primary text-primary-foreground hover:opacity-90 transition-colors shadow-sm"
            onClick={() => navigate("/leave/overview")}
          >
            {t("leaveOverview.requestLeave")}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div className="h-[180px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={70}
                paddingAngle={2}
                dataKey="value"
              >
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${entry.nameKey}-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(0 0% 100%)",
                  border: "1px solid hsl(214 32% 91%)",
                  borderRadius: "8px",
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="flex flex-col justify-center space-y-3">
          {chartData.slice(0, 3).map((item) => (
            <div key={item.nameKey} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="text-sm text-muted-foreground">{item.name}</span>
              </div>
              <span className="text-sm font-medium text-foreground">{item.value}%</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6 pt-6 border-t border-info/20">
        <h4 className="text-sm font-medium text-muted-foreground mb-4">
          {isAdmin || isManagerOrAdmin
            ? t("leaveOverview.pendingApprovals", { count: pendingRequests.length })
            : t("leaveOverview.myPendingRequests", { count: pendingRequests.length })}
        </h4>
        {isLoading || employeesLoading || balanceLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : pendingRequests.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            {isAdmin || isManagerOrAdmin ? t("leaveOverview.noPendingAdmin") : t("leaveOverview.noPendingSelf")}
          </p>
        ) : (
          <div className="space-y-3">
            {pendingRequests.map((request, index) => (
              <motion.div
                key={request.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8 + index * 0.1 }}
                className="flex items-center justify-between p-3 rounded-lg hover:bg-info/10 transition-colors bg-card/60 border border-info/10"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-8 h-8 rounded-full bg-info/15 flex items-center justify-center text-xs font-medium text-info shrink-0 overflow-hidden">
                    {request.avatar}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{request.name}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {t("leaveOverview.daysType", { days: request.days, type: request.type })}
                    </p>
                  </div>
                </div>
                {isAdmin || isManagerOrAdmin ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="px-3 py-1 text-xs font-medium bg-success text-success-foreground rounded-md hover:opacity-90 transition-colors"
                    >
                      {t("common.approve")}
                    </button>
                    <button
                      type="button"
                      className="px-3 py-1 text-xs font-medium bg-destructive text-destructive-foreground rounded-md hover:opacity-90 transition-colors"
                    >
                      {t("common.deny")}
                    </button>
                  </div>
                ) : (
                  <span className="text-xs text-muted-foreground">{t("leaveOverview.statusPending")}</span>
                )}
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
};
