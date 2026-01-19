import { motion } from "framer-motion";
import { Users, Clock, Plane, Receipt, TrendingUp, AlertCircle } from "lucide-react";
import { MainLayout } from "@/components/layout/MainLayout";
import { StatCard } from "@/components/dashboard/StatCard";
import { AttendanceChart } from "@/components/dashboard/AttendanceChart";
import { RecentActivity } from "@/components/dashboard/RecentActivity";
import { UpcomingShifts } from "@/components/dashboard/UpcomingShifts";
import { LeaveOverview } from "@/components/dashboard/LeaveOverview";
import { QuickActions } from "@/components/dashboard/QuickActions";

const Index = () => {
  return (
    <MainLayout>
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="mb-8"
      >
        <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
        <p className="text-muted-foreground mt-1">
          Welcome back! Here's what's happening with your workforce today.
        </p>
      </motion.div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard
          title="Total Employees"
          value={248}
          change="+12 this month"
          changeType="positive"
          icon={Users}
          iconColor="bg-primary/10 text-primary"
          delay={0}
        />
        <StatCard
          title="Present Today"
          value={215}
          change="86.7% attendance"
          changeType="positive"
          icon={Clock}
          iconColor="bg-success/10 text-success"
          delay={0.1}
        />
        <StatCard
          title="On Leave"
          value={18}
          change="5 pending approval"
          changeType="neutral"
          icon={Plane}
          iconColor="bg-info/10 text-info"
          delay={0.2}
        />
        <StatCard
          title="Pending Expenses"
          value="$4,820"
          change="12 claims pending"
          changeType="negative"
          icon={Receipt}
          iconColor="bg-warning/10 text-warning"
          delay={0.3}
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Charts & Activity */}
        <div className="lg:col-span-2 space-y-6">
          <AttendanceChart />
          <UpcomingShifts />
        </div>

        {/* Right Column - Quick Actions & Activity */}
        <div className="space-y-6">
          <QuickActions />
          <RecentActivity />
        </div>
      </div>

      {/* Bottom Section - Leave Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
        <LeaveOverview />
        
        {/* Alerts/Notifications Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.7 }}
          className="bg-card rounded-xl p-6 shadow-card border border-border/50"
        >
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-foreground">Alerts & Reminders</h3>
            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-destructive text-destructive-foreground text-xs font-bold">
              3
            </span>
          </div>
          
          <div className="space-y-4">
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.8 }}
              className="flex items-start gap-3 p-4 rounded-lg bg-destructive/5 border border-destructive/20"
            >
              <AlertCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-foreground">Overtime Alert</p>
                <p className="text-xs text-muted-foreground mt-1">
                  5 employees have exceeded weekly overtime limits
                </p>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.9 }}
              className="flex items-start gap-3 p-4 rounded-lg bg-warning/5 border border-warning/20"
            >
              <TrendingUp className="w-5 h-5 text-warning flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-foreground">Budget Warning</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Department expense budget at 85% utilization
                </p>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 1.0 }}
              className="flex items-start gap-3 p-4 rounded-lg bg-info/5 border border-info/20"
            >
              <Clock className="w-5 h-5 text-info flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-foreground">Shift Reminder</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Next week's roster needs to be published
                </p>
              </div>
            </motion.div>
          </div>
        </motion.div>
      </div>
    </MainLayout>
  );
};

export default Index;
