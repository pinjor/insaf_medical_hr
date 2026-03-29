import { useState, useMemo, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Download, Filter, FileText, BarChart3, PieChart, TrendingUp, Calendar, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
// Removed Tabs; use sidebar submenu + routing
import { toast } from "sonner";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { format, subMonths, startOfMonth, endOfMonth, eachMonthOfInterval } from "date-fns";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart as RePieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { useEmployees } from "@/hooks/useEmployees";
import { useExpenses } from "@/hooks/useExpenses";
import { useLeaveRequests } from "@/hooks/useLeave";
import { useEmployeeAttendance } from "@/hooks/useAttendance";
import { useAttendanceReport, useExpenseReport, useLeaveReport, useOverviewReport, useDepartmentDistribution } from "@/hooks/useReports";

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4"];

const Reports = () => {
  const [dateRange, setDateRange] = useState<{ from: Date; to: Date }>({
    from: startOfMonth(subMonths(new Date(), 5)),
    to: endOfMonth(new Date()),
  });
  const [activeTab, setActiveTab] = useState("overview");
  const { pathname } = useLocation();
  useEffect(() => {
    const seg = pathname.split("/")[2];
    if (seg) setActiveTab(seg);
  }, [pathname]);
  const { data: employees = [], isLoading: employeesLoading } = useEmployees();
  const { data: expenses = [], isLoading: expensesLoading } = useExpenses();
  const { data: leaveRequests = [], isLoading: leaveLoading } = useLeaveRequests();
  
  // Real API data
  const { data: attendanceReportData = [], isLoading: attendanceReportLoading } = useAttendanceReport(
    format(dateRange.from, "yyyy-MM-dd"),
    format(dateRange.to, "yyyy-MM-dd")
  );
  const { data: expenseReportData = [], isLoading: expenseReportLoading } = useExpenseReport(
    format(dateRange.from, "yyyy-MM-dd"),
    format(dateRange.to, "yyyy-MM-dd")
  );
  const { data: leaveReportData = [], isLoading: leaveReportLoading } = useLeaveReport(
    format(dateRange.from, "yyyy-MM-dd"),
    format(dateRange.to, "yyyy-MM-dd")
  );
  const { data: overviewData, isLoading: overviewLoading } = useOverviewReport(
    format(dateRange.from, "yyyy-MM-dd"),
    format(dateRange.to, "yyyy-MM-dd")
  );
  const { data: departmentData = [], isLoading: departmentLoading } = useDepartmentDistribution();

  // Transform attendance report data for charts
  const attendanceData = useMemo(() => {
    return attendanceReportData
      .filter((row) => row.month) // Filter out rows with no month
      .map((row) => {
        const date = new Date(row.month);
        // Check if date is valid
        if (isNaN(date.getTime())) {
          console.warn("Invalid date for month:", row.month);
          return null;
        }
        return {
          month: format(date, "MMM"),
          present: row.present,
          absent: row.absent,
          late: row.late,
          leave: row.leave,
          total: row.total,
        };
      })
      .filter((item) => item !== null) as Array<{
        month: string;
        present: number;
        absent: number;
        late: number;
        leave: number;
        total: number;
      }>;
  }, [attendanceReportData]);

  // Transform expense report data for charts
  const expenseData = useMemo(() => {
    return expenseReportData
      .filter((row) => row.month) // Filter out rows with no month
      .map((row) => {
        const date = new Date(row.month);
        // Check if date is valid
        if (isNaN(date.getTime())) {
          console.warn("Invalid date for month:", row.month);
          return null;
        }
        return {
          month: format(date, "MMM"),
          amount: row.totalApproved,
        };
      })
      .filter((item) => item !== null) as Array<{
        month: string;
        amount: number;
      }>;
  }, [expenseReportData]);

  // Transform department data for charts
  const departmentChartData = useMemo(() => {
    return departmentData.map((dept, index) => ({
      name: dept.name,
      value: dept.value,
      count: dept.count,
      color: COLORS[index % COLORS.length],
    }));
  }, [departmentData]);

  // Key metrics from overview report
  const keyMetrics = useMemo(() => {
    if (!overviewData) {
      return {
        totalEmployees: 0,
        activeEmployees: 0,
        attendanceRate: 0,
        totalExpenses: 0,
        pendingExpenses: 0,
        approvedLeaves: 0,
        pendingLeaves: 0,
      };
    }

    const attendanceRate = overviewData.attendance.totalDays > 0
      ? (overviewData.attendance.presentDays / overviewData.attendance.totalDays) * 100
      : 0;

    return {
      totalEmployees: overviewData.employees.total,
      activeEmployees: overviewData.employees.active,
      attendanceRate: Math.round(attendanceRate * 10) / 10,
      totalExpenses: overviewData.expenses.totalApprovedAmount,
      pendingExpenses: overviewData.expenses.totalPendingAmount,
      approvedLeaves: overviewData.leave.approvedRequests,
      pendingLeaves: overviewData.leave.pendingRequests,
    };
  }, [overviewData]);

  const handleExport = (type: string) => {
    try {
      let csvContent = "";
      let filename = "";

      switch (type) {
        case "attendance":
          csvContent = [
            ["Month", "Present Days", "Absent Days", "Total Days"].join(","),
            ...attendanceData.map((d) => [d.month, d.present, d.absent, d.total].join(",")),
          ].join("\n");
          filename = `attendance-report-${format(new Date(), "yyyy-MM-dd")}.csv`;
          break;
        case "expenses":
          csvContent = [
            ["Month", "Amount (BDT)"].join(","),
            ...expenseData.map((d) => [d.month, d.amount.toLocaleString()].join(",")),
          ].join("\n");
          filename = `expense-report-${format(new Date(), "yyyy-MM-dd")}.csv`;
          break;
        case "all":
          csvContent = [
            ["Report Type", "Data"].join(","),
            ["Total Employees", keyMetrics.totalEmployees].join(","),
            ["Active Employees", keyMetrics.activeEmployees].join(","),
            ["Attendance Rate", `${keyMetrics.attendanceRate}%`].join(","),
            ["Total Expenses", `৳${keyMetrics.totalExpenses.toLocaleString()}`].join(","),
            ["Pending Expenses", `৳${keyMetrics.pendingExpenses.toLocaleString()}`].join(","),
            ["Approved Leaves", keyMetrics.approvedLeaves].join(","),
            ["Pending Leaves", keyMetrics.pendingLeaves].join(","),
          ].join("\n");
          filename = `full-report-${format(new Date(), "yyyy-MM-dd")}.csv`;
          break;
        default:
          return;
      }

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute("download", filename);
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast.success(`${type === "all" ? "All reports" : type.charAt(0).toUpperCase() + type.slice(1)} exported successfully!`);
    } catch (error) {
      toast.error("Failed to export report");
      console.error("Export error:", error);
    }
  };

  return (
    <>
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6"
      >
        <div>
          <h1 className="text-2xl font-bold text-foreground">Reports & Analytics</h1>
          <p className="text-muted-foreground mt-1">
            Comprehensive workforce analytics and insights
          </p>
        </div>
        <div className="flex gap-3">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline">
                <Calendar className="w-4 h-4 mr-2" />
                Date Range
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <CalendarComponent
                mode="range"
                selected={{ from: dateRange.from, to: dateRange.to }}
                onSelect={(range) => {
                  if (range?.from && range?.to) {
                    setDateRange({ from: range.from, to: range.to });
                  }
                }}
                numberOfMonths={2}
              />
            </PopoverContent>
          </Popover>
          <Button 
            className="gradient-primary text-primary-foreground shadow-glow"
            onClick={() => handleExport("all")}
          >
            <Download className="w-4 h-4 mr-2" />
            Export All
          </Button>
        </div>
      </motion.div>

      {/* Sections controlled by sidebar submenu */}
        {/* Overview */}
        {activeTab === "overview" && (<div className="space-y-6">
          {/* Key Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-gradient-to-br from-primary/20 via-primary/10 to-primary/5 rounded-xl p-4 shadow-lg border-2 border-primary/30"
            >
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                Total Employees
              </p>
              <p className="text-3xl font-bold text-primary">
                {employeesLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : keyMetrics.totalEmployees}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {keyMetrics.activeEmployees} active
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.1 }}
              className="bg-gradient-to-br from-success/20 via-success/10 to-success/5 rounded-xl p-4 shadow-lg border-2 border-success/30"
            >
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                Attendance Rate
              </p>
              <p className="text-3xl font-bold text-success">
                {keyMetrics.attendanceRate}%
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Last 6 months average
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2 }}
              className="bg-gradient-to-br from-info/20 via-info/10 to-info/5 rounded-xl p-4 shadow-lg border-2 border-info/30"
            >
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                Total Expenses
              </p>
              <p className="text-3xl font-bold text-info">
                ৳{keyMetrics.totalExpenses.toLocaleString()}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                ৳{keyMetrics.pendingExpenses.toLocaleString()} pending
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.3 }}
              className="bg-gradient-to-br from-warning/20 via-warning/10 to-warning/5 rounded-xl p-4 shadow-lg border-2 border-warning/30"
            >
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                Leave Requests
              </p>
              <p className="text-3xl font-bold text-warning">
                {keyMetrics.approvedLeaves + keyMetrics.pendingLeaves}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {keyMetrics.pendingLeaves} pending approval
              </p>
            </motion.div>
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Attendance Chart */}
            <Card className="shadow-lg border-2 border-border/50">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg">Attendance Trends</CardTitle>
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => handleExport("attendance")}
                >
                  <Download className="w-4 h-4" />
                </Button>
              </CardHeader>
              <CardContent>
                <div className="h-[280px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={attendanceData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(214 32% 91%)" />
                      <XAxis
                        dataKey="month"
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
                        }}
                      />
                      <Legend />
                      <Bar dataKey="present" fill="#10b981" radius={[4, 4, 0, 0]} name="Present" />
                      <Bar dataKey="absent" fill="#ef4444" radius={[4, 4, 0, 0]} name="Absent" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Expense Trend */}
            <Card className="shadow-lg border-2 border-border/50">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg">Expense Trends</CardTitle>
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => handleExport("expenses")}
                >
                  <Download className="w-4 h-4" />
                </Button>
              </CardHeader>
              <CardContent>
                <div className="h-[280px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={expenseData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(214 32% 91%)" />
                      <XAxis
                        dataKey="month"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "hsl(215 16% 47%)", fontSize: 12 }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "hsl(215 16% 47%)", fontSize: 12 }}
                        tickFormatter={(value) => `৳${(value / 1000).toFixed(0)}k`}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(0 0% 100%)",
                          border: "1px solid hsl(214 32% 91%)",
                          borderRadius: "8px",
                        }}
                        formatter={(value: number) => [`৳${value.toLocaleString()}`, "Amount"]}
                      />
                      <Line
                        type="monotone"
                        dataKey="amount"
                        stroke="#3b82f6"
                        strokeWidth={3}
                        dot={{ fill: "#3b82f6", strokeWidth: 2 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>)}

        {/* Attendance */}
        {activeTab === "attendance" && (<div className="space-y-6">
          <Card className="shadow-lg border-2 border-border/50">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Monthly Attendance Analysis</CardTitle>
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => handleExport("attendance")}
              >
                <Download className="w-4 h-4 mr-2" />
                Export
              </Button>
            </CardHeader>
            <CardContent>
              <div className="h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={attendanceData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(214 32% 91%)" />
                    <XAxis
                      dataKey="month"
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
                      }}
                    />
                    <Legend />
                    <Bar dataKey="present" fill="#10b981" radius={[4, 4, 0, 0]} name="Present Days" />
                    <Bar dataKey="absent" fill="#ef4444" radius={[4, 4, 0, 0]} name="Absent Days" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>)}

        {/* Expenses */}
        {activeTab === "expenses" && (<div className="space-y-6">
          <Card className="shadow-lg border-2 border-border/50">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Monthly Expense Analysis</CardTitle>
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => handleExport("expenses")}
              >
                <Download className="w-4 h-4 mr-2" />
                Export
              </Button>
            </CardHeader>
            <CardContent>
              <div className="h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={expenseData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(214 32% 91%)" />
                    <XAxis
                      dataKey="month"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "hsl(215 16% 47%)", fontSize: 12 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "hsl(215 16% 47%)", fontSize: 12 }}
                      tickFormatter={(value) => `৳${(value / 1000).toFixed(0)}k`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(0 0% 100%)",
                        border: "1px solid hsl(214 32% 91%)",
                        borderRadius: "8px",
                      }}
                      formatter={(value: number) => [`৳${value.toLocaleString()}`, "Amount"]}
                    />
                    <Line
                      type="monotone"
                      dataKey="amount"
                      stroke="#3b82f6"
                      strokeWidth={3}
                      dot={{ fill: "#3b82f6", strokeWidth: 2, r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>)}

        {/* Departments */}
        {activeTab === "departments" && (<div className="space-y-6">
          <Card className="shadow-lg border-2 border-border/50">
            <CardHeader>
              <CardTitle className="text-lg">Department Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-8">
                <div className="h-[300px] w-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                <RePieChart>
                  <Pie
                    data={departmentChartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={100}
                        paddingAngle={2}
                        dataKey="value"
                      >
                        {departmentChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </RePieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex-1 space-y-3">
                  {departmentChartData.map((item) => (
                    <div key={item.name} className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-4 h-4 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="text-sm font-medium text-foreground">{item.name}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-sm font-bold text-foreground">{item.value}%</span>
                        <p className="text-xs text-muted-foreground">{item.count} employees</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>)}
    </>
  );
};

export default Reports;
