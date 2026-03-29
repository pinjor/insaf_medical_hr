import { motion } from "framer-motion";
import { Users, Clock, Plane, Receipt, TrendingUp, AlertCircle, User, Calendar, DollarSign } from "lucide-react";
import { StatCard } from "@/components/dashboard/StatCard";
import { AttendanceChart } from "@/components/dashboard/AttendanceChart";
import { RecentActivity } from "@/components/dashboard/RecentActivity";
import { UpcomingShifts } from "@/components/dashboard/UpcomingShifts";
import { LeaveOverview } from "@/components/dashboard/LeaveOverview";
import { QuickActions } from "@/components/dashboard/QuickActions";
import { PunchClock } from "@/components/attendance/PunchClock";
import { useDashboardStats } from "@/hooks/useDashboard";
import { useAuth } from "@/contexts/AuthContext";
import { useRole } from "@/hooks/useRole";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { format } from "date-fns";

const Index = () => {
  const { user } = useAuth();
  const { isAdmin, isManagerOrAdmin, userRole } = useRole();
  const { data: currentEmployee } = useCurrentEmployee();
  const { data: stats, isLoading: statsLoading } = useDashboardStats();
  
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
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {isAdmin || isManagerOrAdmin ? (
          <>
            {/* Admin/Manager Stats */}
            <StatCard
              title="Total Employees"
              value={statsLoading ? "..." : stats?.totalEmployees || 0}
              change={statsLoading ? "" : `${stats?.activeEmployees || 0} active`}
              changeType="positive"
              icon={Users}
              iconColor="bg-primary/10 text-primary"
              delay={0}
            />
            <StatCard
              title="Present Today"
              value={statsLoading ? "..." : stats?.presentToday || 0}
              change={statsLoading ? "" : `${stats?.attendanceRate || 0}% attendance rate`}
              changeType="positive"
              icon={Clock}
              iconColor="bg-success/10 text-success"
              delay={0.1}
            />
            <StatCard
              title="On Leave"
              value={statsLoading ? "..." : stats?.onLeaveToday || 0}
              change={statsLoading ? "" : `${stats?.pendingLeaveCount || 0} pending approval`}
              changeType="neutral"
              icon={Plane}
              iconColor="bg-info/10 text-info"
              delay={0.2}
            />
            <StatCard
              title="Pending Expenses"
              value={statsLoading ? "..." : formatCurrency(stats?.pendingExpenseAmount || 0)}
              change={statsLoading ? "" : `${stats?.pendingExpenseCount || 0} claims pending`}
              changeType="negative"
              icon={Receipt}
              iconColor="bg-warning/10 text-warning"
              delay={0.3}
            />
          </>
        ) : (
          <>
            {/* Employee Stats */}
            <StatCard
              title="My Status"
              value={statsLoading ? "..." : (stats?.presentToday ? "Present" : "Not Present")}
              change={statsLoading ? "" : `${stats?.attendanceRate || 0}% attendance`}
              changeType={stats?.presentToday ? "positive" : "neutral"}
              icon={User}
              iconColor="bg-primary/10 text-primary"
              delay={0}
            />
            <StatCard
              title="On Leave"
              value={statsLoading ? "..." : (stats?.onLeaveToday ? "Yes" : "No")}
              change={statsLoading ? "" : `${stats?.pendingLeaveCount || 0} pending requests`}
              changeType="neutral"
              icon={Plane}
              iconColor="bg-info/10 text-info"
              delay={0.1}
            />
            <StatCard
              title="Pending Expenses"
              value={statsLoading ? "..." : formatCurrency(stats?.pendingExpenseAmount || 0)}
              change={statsLoading ? "" : `${stats?.pendingExpenseCount || 0} claims pending`}
              changeType="negative"
              icon={Receipt}
              iconColor="bg-warning/10 text-warning"
              delay={0.2}
            />
            <StatCard
              title="This Month"
              value={statsLoading ? "..." : "View Details"}
              change={statsLoading ? "" : "Attendance & Leave"}
              changeType="positive"
              icon={Calendar}
              iconColor="bg-success/10 text-success"
              delay={0.3}
            />
          </>
        )}
      </div>

      {/* Main Content Grid - Role-based layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Charts & Activity */}
        <div className="lg:col-span-2 space-y-6">
          <AttendanceChart />
          <UpcomingShifts />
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

      {/* Bottom Section - Leave Overview & Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
        <LeaveOverview />
        <RecentActivity />
      </div>

      {/* Alerts Section - Only for Admins/Managers */}
      {(isAdmin || isManagerOrAdmin) && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.7 }}
          className="mt-6 bg-card rounded-xl p-6 shadow-card border border-border/50"
        >
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-foreground">Alerts & Reminders</h3>
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-destructive text-destructive-foreground text-xs font-bold">
              {stats?.pendingLeaveCount || 0}
            </span>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {stats?.pendingLeaveCount > 0 && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.8 }}
                className="flex items-start gap-3 p-4 rounded-lg bg-warning/5 border border-warning/20"
              >
                <Plane className="w-5 h-5 text-warning flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-foreground">Pending Leave Requests</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {stats.pendingLeaveCount} leave request{stats.pendingLeaveCount !== 1 ? 's' : ''} awaiting your approval
                  </p>
                </div>
              </motion.div>
            )}

            {stats?.pendingExpenseCount > 0 && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.9 }}
                className="flex items-start gap-3 p-4 rounded-lg bg-info/5 border border-info/20"
              >
                <Receipt className="w-5 h-5 text-info flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-foreground">Pending Expenses</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {stats.pendingExpenseCount} expense claim{stats.pendingExpenseCount !== 1 ? 's' : ''} need review
                  </p>
                </div>
              </motion.div>
            )}

            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 1.0 }}
              className="flex items-start gap-3 p-4 rounded-lg bg-primary/5 border border-primary/20"
            >
              <Clock className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-foreground">Today's Attendance</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {stats?.presentToday || 0} employees present ({stats?.attendanceRate || 0}% rate)
                </p>
              </div>
            </motion.div>
          </div>
        </motion.div>
      )}
    </>
  );
};

export default Index;
