import { useState, useMemo, useEffect } from "react";
import { useTranslation } from "react-i18next";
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
  const { t } = useTranslation();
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

  // Transform attendance report data for charts (server returns period + *Days fields)
  const attendanceData = useMemo(() => {
    return attendanceReportData
      .filter((row: any) => row.period)
      .map((row: any) => {
        const date = new Date(row.period);
        if (isNaN(date.getTime())) {
          console.warn("Invalid period for attendance row:", row.period);
          return null;
        }
        return {
          month: format(date, "MMM"),
          present: Number(row.presentDays ?? row.present ?? 0),
          absent: Number(row.absentDays ?? row.absent ?? 0),
          late: Number(row.lateDays ?? row.late ?? 0),
          leave: Number(row.leaveDays ?? row.leave ?? 0),
          total: Number(row.totalDays ?? row.total ?? 0),
        };
      })
      .filter(Boolean) as Array<{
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

  // Transform leave report data for charts
  const leaveTrendData = useMemo(() => {
    return leaveReportData
      .filter((row: any) => row.month)
      .map((row: any) => {
        const date = new Date(row.month);
        if (isNaN(date.getTime())) return null;
        return {
          month: format(date, "MMM"),
          approved: Number(row.approvedDays ?? 0),
          pending: Number(row.pendingDays ?? 0),
          total: Number(row.totalDays ?? 0),
        };
      })
      .filter(Boolean) as Array<{
        month: string;
        approved: number;
        pending: number;
        total: number;
      }>;
  }, [leaveReportData]);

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
            [t("reportsPage.csvMonth"), t("reportsPage.csvPresentDays"), t("reportsPage.csvAbsentDays"), t("reportsPage.csvTotalDays")].join(","),
            ...attendanceData.map((d) => [d.month, d.present, d.absent, d.total].join(",")),
          ].join("\n");
          filename = `attendance-report-${format(new Date(), "yyyy-MM-dd")}.csv`;
          break;
        case "leave":
          csvContent = [
            [t("reportsPage.csvMonth"), t("reportsPage.csvApprovedDays"), t("reportsPage.csvPendingDays"), t("reportsPage.csvTotalDays")].join(","),
            ...leaveTrendData.map((d) => [d.month, d.approved, d.pending, d.total].join(",")),
          ].join("\n");
          filename = `leave-report-${format(new Date(), "yyyy-MM-dd")}.csv`;
          break;
        case "expenses":
          csvContent = [
            [t("reportsPage.csvMonth"), t("reportsPage.csvAmountBdt")].join(","),
            ...expenseData.map((d) => [d.month, d.amount.toLocaleString()].join(",")),
          ].join("\n");
          filename = `expense-report-${format(new Date(), "yyyy-MM-dd")}.csv`;
          break;
        case "all":
          csvContent = [
            [t("reportsPage.csvReportType"), t("reportsPage.csvData")].join(","),
            [t("reportsPage.csvTotalEmployees"), keyMetrics.totalEmployees].join(","),
            [t("reportsPage.csvActiveEmployees"), keyMetrics.activeEmployees].join(","),
            [t("reportsPage.csvAttendanceRate"), `${keyMetrics.attendanceRate}%`].join(","),
            [t("reportsPage.csvTotalExpenses"), `৳${keyMetrics.totalExpenses.toLocaleString()}`].join(","),
            [t("reportsPage.csvPendingExpenses"), `৳${keyMetrics.pendingExpenses.toLocaleString()}`].join(","),
            [t("reportsPage.csvApprovedLeaves"), keyMetrics.approvedLeaves].join(","),
            [t("reportsPage.csvPendingLeaves"), keyMetrics.pendingLeaves].join(","),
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

      if (type === "all") {
        toast.success(t("reportsPage.exportSuccessAll"));
      } else {
        const label =
          type === "attendance"
            ? t("reportsPage.typeAttendance")
            : type === "leave"
              ? t("reportsPage.typeLeave")
              : t("reportsPage.typeExpenses");
        toast.success(t("reportsPage.exportSuccess", { type: label }));
      }
    } catch (error) {
      toast.error(t("reportsPage.exportFailed"));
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
          <h1 className="text-2xl font-bold text-foreground">{t("reportsPage.title")}</h1>
          <p className="text-muted-foreground mt-1">
            {t("reportsPage.subtitle")}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full md:w-auto">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="w-full justify-start">
                <Calendar className="w-4 h-4 mr-2" />
                {t("reportsPage.from")}: {format(dateRange.from, "MMM d, yyyy")}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[calc(100vw-3rem)] sm:w-auto p-0" align="end">
              <CalendarComponent
                mode="single"
                selected={dateRange.from}
                onSelect={(d) => d && setDateRange((prev) => ({ from: d, to: prev.to }))}
                initialFocus
              />
            </PopoverContent>
          </Popover>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="w-full justify-start">
                <Calendar className="w-4 h-4 mr-2" />
                {t("reportsPage.to")}: {format(dateRange.to, "MMM d, yyyy")}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[calc(100vw-3rem)] sm:w-auto p-0" align="end">
              <CalendarComponent
                mode="single"
                selected={dateRange.to}
                onSelect={(d) => d && setDateRange((prev) => ({ from: prev.from, to: d }))}
                initialFocus
              />
            </PopoverContent>
          </Popover>
        </div>
      </motion.div>

      {/* Sections controlled by sidebar submenu */}
        {/* Overview */}
        {activeTab === "overview" && (<div className="space-y-6">
          {/* Key Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-gradient-to-br from-primary/20 via-primary/10 to-primary/5 rounded-xl p-4 shadow-lg border-2 border-primary/30"
            >
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                {t("reportsPage.totalEmployees")}
              </p>
              <p className="text-2xl sm:text-3xl font-bold text-primary">
                {employeesLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : keyMetrics.totalEmployees}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {t("reportsPage.activeCount", { count: keyMetrics.activeEmployees })}
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.1 }}
              className="bg-gradient-to-br from-success/20 via-success/10 to-success/5 rounded-xl p-4 shadow-lg border-2 border-success/30"
            >
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                {t("reportsPage.attendanceRate")}
              </p>
              <p className="text-2xl sm:text-3xl font-bold text-success">
                {keyMetrics.attendanceRate}%
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {t("reportsPage.last6MonthsAvg")}
              </p>
            </motion.div>

            {/* Total Expenses card hidden by request */}

            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.3 }}
              className="bg-gradient-to-br from-warning/20 via-warning/10 to-warning/5 rounded-xl p-4 shadow-lg border-2 border-warning/30"
            >
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                {t("reportsPage.leaveRequests")}
              </p>
              <p className="text-2xl sm:text-3xl font-bold text-warning">
                {keyMetrics.approvedLeaves + keyMetrics.pendingLeaves}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {t("reportsPage.pendingApproval", { count: keyMetrics.pendingLeaves })}
              </p>
            </motion.div>
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Attendance Chart */}
            <Card className="shadow-lg border-2 border-border/50">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <CardTitle className="text-lg">{t("reportsPage.attendanceTrends")}</CardTitle>
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => handleExport("attendance")}
                  className="w-full sm:w-auto"
                >
                  <Download className="w-4 h-4" />
                </Button>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <div className="h-[280px] min-w-[360px]">
                    <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={attendanceData} margin={{ top: 8, right: 12, left: 8, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(214 32% 91%)" />
                      <XAxis
                        dataKey="month"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "hsl(215 16% 47%)", fontSize: 12 }}
                        interval={0}
                        tickMargin={8}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "hsl(215 16% 47%)", fontSize: 12 }}
                        width={34}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(0 0% 100%)",
                          border: "1px solid hsl(214 32% 91%)",
                          borderRadius: "8px",
                        }}
                      />
                      <Bar dataKey="present" fill="#10b981" radius={[4, 4, 0, 0]} name={t("reportsPage.present")} />
                      <Bar dataKey="absent" fill="#ef4444" radius={[4, 4, 0, 0]} name={t("reportsPage.absent")} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                </div>
                <div className="flex items-center justify-center gap-4 flex-wrap text-sm pt-2">
                  <span className="inline-flex items-center gap-2 text-success">
                    <span className="w-3 h-3 rounded-[2px] bg-success" />
                    {t("reportsPage.present")}
                  </span>
                  <span className="inline-flex items-center gap-2 text-destructive">
                    <span className="w-3 h-3 rounded-[2px] bg-destructive" />
                    {t("reportsPage.absent")}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Leave Trends */}
            <Card className="shadow-lg border-2 border-border/50">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <CardTitle className="text-lg">{t("reportsPage.leaveTrends")}</CardTitle>
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => handleExport("leave")}
                  className="w-full sm:w-auto"
                >
                  <Download className="w-4 h-4" />
                </Button>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <div className="h-[280px] min-w-[360px]">
                    <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={leaveTrendData} margin={{ top: 8, right: 12, left: 8, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(214 32% 91%)" />
                      <XAxis
                        dataKey="month"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "hsl(215 16% 47%)", fontSize: 12 }}
                        interval={0}
                        tickMargin={8}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "hsl(215 16% 47%)", fontSize: 12 }}
                        width={34}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(0 0% 100%)",
                          border: "1px solid hsl(214 32% 91%)",
                          borderRadius: "8px",
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="approved"
                        stroke="#10b981"
                        strokeWidth={3}
                        dot={{ fill: "#10b981", strokeWidth: 2 }}
                        name={t("reportsPage.approvedDays")}
                      />
                      <Line
                        type="monotone"
                        dataKey="pending"
                        stroke="#f59e0b"
                        strokeWidth={3}
                        dot={{ fill: "#f59e0b", strokeWidth: 2 }}
                        name={t("reportsPage.pendingDays")}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                </div>
                <div className="grid grid-cols-1 sm:flex sm:items-center sm:justify-center gap-2 sm:gap-4 text-sm pt-2">
                  <span className="inline-flex items-center gap-2 text-success">
                    <span className="w-3 h-3 rounded-full bg-success" />
                    {t("reportsPage.approvedDays")}
                  </span>
                  <span className="inline-flex items-center gap-2 text-warning">
                    <span className="w-3 h-3 rounded-full bg-warning" />
                    {t("reportsPage.pendingDays")}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>)}

        {/* Attendance */}
        {activeTab === "attendance" && (<div className="space-y-6">
          <Card className="shadow-lg border-2 border-border/50">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <CardTitle className="text-lg">{t("reportsPage.monthlyAttendance")}</CardTitle>
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => handleExport("attendance")}
                className="w-full sm:w-auto"
              >
                <Download className="w-4 h-4 mr-2" />
                {t("reportsPage.export")}
              </Button>
            </CardHeader>
            <CardContent>
              <div className="h-[320px] sm:h-[400px]">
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
                    <Bar dataKey="present" fill="#10b981" radius={[4, 4, 0, 0]} name={t("reportsPage.presentDays")} />
                    <Bar dataKey="absent" fill="#ef4444" radius={[4, 4, 0, 0]} name={t("reportsPage.absentDays")} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>)}

        {/* Expenses - hidden by request */}
        {false && activeTab === "expenses" && (<div className="space-y-6">
          <Card className="shadow-lg border-2 border-border/50">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">{t("reportsPage.monthlyExpenseAnalysis")}</CardTitle>
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => handleExport("expenses")}
              >
                <Download className="w-4 h-4 mr-2" />
                {t("reportsPage.export")}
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
                      formatter={(value: number) => [`৳${value.toLocaleString()}`, t("reportsPage.amount")]}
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
            <CardHeader className="pb-2 sm:pb-4">
              <CardTitle className="text-lg break-words">{t("reportsPage.departmentDistribution")}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col lg:flex-row items-start lg:items-center gap-6 lg:gap-8">
                <div className="h-[220px] sm:h-[280px] lg:h-[300px] w-full lg:w-[300px] max-w-[300px] mx-auto">
                  <ResponsiveContainer width="100%" height="100%">
                <RePieChart>
                  <Pie
                    data={departmentChartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={88}
                        paddingAngle={2}
                        dataKey="value"
                      >
                        {departmentChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </RePieChart>
                  </ResponsiveContainer>
                </div>
                <div className="w-full flex-1 space-y-3">
                  {departmentChartData.map((item) => (
                    <div key={item.name} className="p-3 rounded-lg bg-muted/30">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div
                            className="w-4 h-4 rounded-full shrink-0 border border-border/60"
                            style={{ backgroundColor: item.color || "#64748b" }}
                          />
                          <span className="text-sm font-medium text-foreground leading-tight truncate" title={item.name}>
                            {item.name}
                          </span>
                        </div>
                        <span className="text-sm font-bold text-foreground whitespace-nowrap shrink-0 min-w-[64px] text-right">
                          {item.value}%
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground text-right mt-1">
                        {t("reportsPage.employeesPercent", { count: item.count })}
                      </p>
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
