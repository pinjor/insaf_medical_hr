import { motion } from "framer-motion";
import { Users, Clock, Plane, Calendar } from "lucide-react";
import { StatCard } from "@/components/dashboard/StatCard";
import { AttendanceChart } from "@/components/dashboard/AttendanceChart";
import { LeaveOverview } from "@/components/dashboard/LeaveOverview";
import { QuickActions } from "@/components/dashboard/QuickActions";
import { PunchClock } from "@/components/attendance/PunchClock";
import { useDashboardStats } from "@/hooks/useDashboard";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { useRole } from "@/hooks/useRole";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useTranslation } from "react-i18next";

const Index = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { isAdmin, isManagerOrAdmin } = useRole();
  const { data: currentEmployee } = useCurrentEmployee();
  const { data: stats, isLoading: statsLoading } = useDashboardStats();
  const navigate = useNavigate();

  const getWelcomeMessage = () => {
    if (isAdmin) {
      return t("dashboard.welcomeAdmin");
    }
    const name =
      currentEmployee?.full_name ||
      user?.email ||
      (isManagerOrAdmin ? t("common.manager") : t("common.employee"));
    if (isManagerOrAdmin) {
      return t("dashboard.welcomeManager", { name });
    }
    return t("dashboard.welcomeEmployee", { name });
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="mb-8"
      >
        <h1 className="text-2xl font-bold text-foreground">{t("dashboard.title")}</h1>
        <p className="text-muted-foreground mt-1">{getWelcomeMessage()}</p>
      </motion.div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        {isAdmin || isManagerOrAdmin ? (
          <>
            <StatCard
              title={t("dashboard.presentToday")}
              value={statsLoading ? "..." : stats?.presentToday || 0}
              change={statsLoading ? "" : t("dashboard.attendanceRate", { pct: stats?.attendanceRate || 0 })}
              changeType="positive"
              icon={Clock}
              iconColor="bg-success/10 text-success"
              delay={0}
              onClick={() => navigate(isAdmin || isManagerOrAdmin ? "/attendance/team-attendance" : "/attendance/my-attendance")}
              variant="success"
            />
            <StatCard
              title={t("dashboard.totalEmployees")}
              value={statsLoading ? "..." : stats?.totalEmployees || 0}
              change={statsLoading ? "" : t("dashboard.activeCount", { count: stats?.activeEmployees || 0 })}
              changeType="positive"
              icon={Users}
              iconColor="bg-primary/10 text-primary"
              delay={0.1}
              onClick={() => navigate("/employees")}
              variant="primary"
            />
            <StatCard
              title={t("dashboard.onLeave")}
              value={statsLoading ? "..." : stats?.onLeaveToday || 0}
              change={statsLoading ? "" : t("dashboard.pendingApproval", { count: stats?.pendingLeaveCount || 0 })}
              changeType="neutral"
              icon={Plane}
              iconColor="bg-info/10 text-info"
              delay={0.2}
              onClick={() => navigate("/leave/overview")}
              variant="info"
            />
          </>
        ) : (
          <>
            <StatCard
              title={t("dashboard.myStatus")}
              value={
                statsLoading ? "..." : stats?.presentToday ? t("common.present") : t("common.notPresent")
              }
              change={statsLoading ? "" : t("dashboard.attendancePct", { pct: stats?.attendanceRate || 0 })}
              changeType={stats?.presentToday ? "positive" : "neutral"}
              icon={Clock}
              iconColor="bg-success/10 text-success"
              delay={0}
              onClick={() => navigate("/attendance/my-attendance")}
              variant="success"
            />
            <StatCard
              title={t("dashboard.onLeave")}
              value={statsLoading ? "..." : stats?.onLeaveToday ? t("common.yes") : t("common.no")}
              change={statsLoading ? "" : t("dashboard.pendingRequests", { count: stats?.pendingLeaveCount || 0 })}
              changeType="neutral"
              icon={Plane}
              iconColor="bg-info/10 text-info"
              delay={0.1}
              onClick={() => navigate("/leave/overview")}
              variant="info"
            />
            <StatCard
              title={t("dashboard.thisMonth")}
              value={statsLoading ? "..." : t("common.viewDetails")}
              change={statsLoading ? "" : t("dashboard.attendanceAndLeave")}
              changeType="positive"
              icon={Calendar}
              iconColor="bg-success/10 text-success"
              delay={0.3}
              onClick={() => navigate("/reports/overview")}
              variant="primary"
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <AttendanceChart />
        </div>

        <div className="space-y-6">
          {!isAdmin && <PunchClock />}
          <QuickActions />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
        <LeaveOverview />
        {(isAdmin || isManagerOrAdmin) && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.7 }}
            className="bg-card rounded-xl p-6 shadow-card border border-border/50"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-foreground">{t("dashboard.alertsTitle")}</h3>
              {Boolean(stats?.pendingLeaveCount) && (
                <span className="px-2 py-0.5 rounded-full bg-warning/15 text-warning text-xs font-medium border border-warning/20">
                  {t("dashboard.pendingBadge", { count: stats?.pendingLeaveCount ?? 0 })}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4">
              {stats?.pendingLeaveCount > 0 && (
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.8 }}
                  className="flex items-start gap-3 p-5 rounded-xl bg-gradient-to-br from-warning/20 via-warning/10 to-transparent border border-warning/30 shadow-sm"
                >
                  <div className="w-9 h-9 rounded-full bg-warning/15 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Plane className="w-5 h-5 text-warning" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{t("dashboard.pendingLeaveRequests")}</p>
                    <p className="text-xs text-muted-foreground mt-1 mb-2">
                      {stats.pendingLeaveCount === 1
                        ? t("dashboard.pendingLeaveBody", { count: stats.pendingLeaveCount })
                        : t("dashboard.pendingLeaveBodyPlural", { count: stats.pendingLeaveCount })}
                    </p>
                    <button
                      type="button"
                      className="text-xs px-3 py-1 rounded-md bg-warning text-white hover:opacity-90 transition-colors"
                      onClick={() => navigate("/leave/requests")}
                    >
                      {t("dashboard.reviewNow")}
                    </button>
                  </div>
                </motion.div>
              )}

              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 1.0 }}
                className="flex items-start gap-3 p-5 rounded-xl bg-gradient-to-br from-primary/15 via-primary/5 to-transparent border border-primary/20 shadow-sm"
              >
                <div className="w-9 h-9 rounded-full bg-primary/15 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Clock className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">{t("dashboard.todayAttendance")}</p>
                  <p className="text-xs text-muted-foreground mt-1 mb-2">
                    {t("dashboard.employeesPresent", {
                      count: stats?.presentToday || 0,
                      rate: stats?.attendanceRate || 0,
                    })}
                  </p>
                  <button
                    type="button"
                    className="text-xs px-3 py-1 rounded-md bg-primary text-primary-foreground hover:opacity-90 transition-colors"
                    onClick={() => navigate("/attendance/my-attendance")}
                  >
                    {t("dashboard.openAttendance")}
                  </button>
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </div>
    </>
  );
};

export default Index;
