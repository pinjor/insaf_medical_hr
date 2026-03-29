import { motion } from "framer-motion";
import { Users, Clock, Plane, TrendingUp, AlertCircle, User, Calendar } from "lucide-react";
import { StatCard } from "@/components/dashboard/StatCard";
import { AttendanceChart } from "@/components/dashboard/AttendanceChart";
import { UpcomingShifts } from "@/components/dashboard/UpcomingShifts";
import { LeaveOverview } from "@/components/dashboard/LeaveOverview";
import { QuickActions } from "@/components/dashboard/QuickActions";
import { PunchClock } from "@/components/attendance/PunchClock";
import { useDashboardStats } from "@/hooks/useDashboard";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { useRole } from "@/hooks/useRole";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { format } from "date-fns";

const Index = () => {
  const { user } = useAuth();
  const { isAdmin, isManagerOrAdmin, userRole } = useRole();
  const { data: currentEmployee } = useCurrentEmployee();
  const { data: stats, isLoading: statsLoading } = useDashboardStats();
  const navigate = useNavigate();
  
  // Format currency
  const formatCurrency = (amount: number) => {
    return `৳${amount.toLocaleString("en-BD", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
  };

  // Get welcome message based on role
  const getWelcomeMessage = () => {
    if (isAdmin) {
      return "Welcome back! Here's an overview of your organization today.";
    } else if (isManagerOrAdmin) {
      return `Welcome back, ${currentEmployee?.full_name || user?.email || "Manager"}! Here's your team overview.`;
    } else {
      return `Welcome back, ${currentEmployee?.full_name || user?.email || "Employee"}! Here's your dashboard.`;
    }
  };
  
  return (
    <>
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="mb-8"
      >
        <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
        <p className="text-muted-foreground mt-1">
          {getWelcomeMessage()}
        </p>
      </motion.div>

      {/* Stats Grid - Role-based */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        {isAdmin || isManagerOrAdmin ? (
          <>
            {/* Admin/Manager Stats */}
            <StatCard
              title="Present Today"
              value={statsLoading ? "..." : stats?.presentToday || 0}
              change={statsLoading ? "" : `${stats?.attendanceRate || 0}% attendance rate`}
              changeType="positive"
              icon={Clock}
              iconColor="bg-success/10 text-success"
              delay={0}
              onClick={() => navigate(isAdmin || isManagerOrAdmin ? "/attendance/team-attendance" : "/attendance/my-attendance")}
              variant="success"
            />
            <StatCard
              title="Total Employees"
              value={statsLoading ? "..." : stats?.totalEmployees || 0}
              change={statsLoading ? "" : `${stats?.activeEmployees || 0} active`}
              changeType="positive"
              icon={Users}
              iconColor="bg-primary/10 text-primary"
              delay={0.1}
              onClick={() => navigate("/employees")}
              variant="primary"
            />
            <StatCard
              title="On Leave"
              value={statsLoading ? "..." : stats?.onLeaveToday || 0}
              change={statsLoading ? "" : `${stats?.pendingLeaveCount || 0} pending approval`}
              changeType="neutral"
              icon={Plane}
              iconColor="bg-info/10 text-info"
              delay={0.2}
              onClick={() => navigate("/leave/overview")}
              variant="info"
            />
            {/* Expenses hidden by request */}
          </>
        ) : (
          <>
            {/* Employee Stats */}
            <StatCard
              title="My Status"
              value={statsLoading ? "..." : (stats?.presentToday ? "Present" : "Not Present")}
              change={statsLoading ? "" : `${stats?.attendanceRate || 0}% attendance`}
              changeType={stats?.presentToday ? "positive" : "neutral"}
              icon={Clock}
              iconColor="bg-success/10 text-success"
              delay={0}
              onClick={() => navigate("/attendance/my-attendance")}
              variant="success"
            />
            <StatCard
              title="On Leave"
              value={statsLoading ? "..." : (stats?.onLeaveToday ? "Yes" : "No")}
              change={statsLoading ? "" : `${stats?.pendingLeaveCount || 0} pending requests`}
              changeType="neutral"
              icon={Plane}
              iconColor="bg-info/10 text-info"
              delay={0.1}
              onClick={() => navigate("/leave/overview")}
              variant="info"
            />
            {/* Expenses hidden by request */}
            <StatCard
              title="This Month"
              value={statsLoading ? "..." : "View Details"}
              change={statsLoading ? "" : "Attendance & Leave"}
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

      {/* Main Content Grid - Role-based layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Charts & Activity */}
        <div className="lg:col-span-2 space-y-6">
          <AttendanceChart />
          {/* Upcoming Shifts hidden by request */}
        </div>

        {/* Right Column - Punch Clock & Quick Actions */}
        <div className="space-y-6">
          {/* Show Punch Clock only for employees */}
          {!isAdmin && <PunchClock />}
          {/* Show Quick Actions for admins/managers, or simplified for employees */}
          {isAdmin || isManagerOrAdmin ? (
            <QuickActions />
          ) : (
            <QuickActions />
          )}
        </div>
      </div>

      {/* Leave Overview + Alerts section (side-by-side) */}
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
              <h3 className="text-lg font-semibold text-foreground">Alerts & Reminders</h3>
              {Boolean(stats?.pendingLeaveCount) && (
                <span className="px-2 py-0.5 rounded-full bg-warning/15 text-warning text-xs font-medium border border-warning/20">
                  {stats?.pendingLeaveCount} pending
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
                    <p className="text-sm font-semibold text-foreground">Pending Leave Requests</p>
                    <p className="text-xs text-muted-foreground mt-1 mb-2">
                      {stats.pendingLeaveCount} leave request{stats.pendingLeaveCount !== 1 ? 's' : ''} awaiting your approval
                    </p>
                    <button
                      className="text-xs px-3 py-1 rounded-md bg-warning text-white hover:opacity-90 transition-colors"
                      onClick={() => navigate("/leave/requests")}
                    >
                      Review Now
                    </button>
                  </div>
                </motion.div>
              )}

              {/* Pending Expenses hidden by request */}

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
                  <p className="text-sm font-semibold text-foreground">Today's Attendance</p>
                  <p className="text-xs text-muted-foreground mt-1 mb-2">
                    {stats?.presentToday || 0} employees present ({stats?.attendanceRate || 0}% rate)
                  </p>
                  <button
                    className="text-xs px-3 py-1 rounded-md bg-primary text-primary-foreground hover:opacity-90 transition-colors"
                    onClick={() => navigate("/attendance/my-attendance")}
                  >
                    Open Attendance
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
