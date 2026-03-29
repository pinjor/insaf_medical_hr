import { useState, useMemo, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Clock, CheckCircle, XCircle, AlertCircle, Filter, Download, Loader2, Edit, Calendar, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
// Removed Tabs in favor of sidebar-controlled sections
import { format, subDays, startOfMonth, endOfMonth } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useAttendance, useEmployeeAttendance } from "@/hooks/useAttendance";
import { useEmployees } from "@/hooks/useEmployees";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useRole } from "@/hooks/useRole";
import { useAuth } from "@/contexts/AuthContext";
import { EditAttendanceDialog } from "@/components/attendance/EditAttendanceDialog";
import { CorrectionRequestForm } from "@/components/attendance/CorrectionRequestForm";
import { CorrectionRequestList } from "@/components/attendance/CorrectionRequestList";
import { PendingCorrectionsPanel } from "@/components/attendance/PendingCorrectionsPanel";
import { Attendance } from "@/services/attendance";
import { employeeService } from "@/services/employees";
import { useQuery } from "@tanstack/react-query";

// Removed mock data - using real API data
// Version: 2.0 - Removed totalHours card

const statusConfig = {
  present: { label: "Present", color: "bg-success/10 text-success", icon: CheckCircle },
  absent: { label: "Absent", color: "bg-destructive/10 text-destructive", icon: XCircle },
  leave: { label: "On Leave", color: "bg-info/10 text-info", icon: AlertCircle },
  late: { label: "Late", color: "bg-warning/10 text-warning", icon: Clock },
};

const Attendance = () => {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [myAttendanceStartDate, setMyAttendanceStartDate] = useState(startOfMonth(subDays(new Date(), 30)));
  const [myAttendanceEndDate, setMyAttendanceEndDate] = useState(endOfMonth(new Date()));
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedAttendance, setSelectedAttendance] = useState<Attendance | null>(null);
  // Default to "my-attendance" for all users, but will be adjusted based on permissions
  const [activeTab, setActiveTab] = useState("my-attendance");
  const { pathname } = useLocation();
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string | null>(null);
  
  const { user } = useAuth();
  const { isAdmin, isManagerOrAdmin } = useRole();
  const { data: currentEmployee } = useCurrentEmployee();
  
  const dateString = selectedDate.toISOString().split("T")[0];
  const { data: allAttendanceData = [], isLoading: isLoadingAll } = useAttendance(dateString);
  const { data: employees = [] } = useEmployees();
  
  // Debug: Log attendance data when it changes
  useEffect(() => {
    if (allAttendanceData.length > 0) {
      console.log("[Attendance Frontend] Received data:", {
        date: dateString,
        totalRecords: allAttendanceData.length,
        leaveRecords: allAttendanceData.filter(a => a.status === "leave"),
        allRecords: allAttendanceData.map(a => ({
          id: a.id,
          employee_id: a.employee_id,
          status: a.status,
          date: a.date,
          notes: a.notes
        }))
      });
    } else if (!isLoadingAll) {
      console.log("[Attendance Frontend] No attendance data received for date:", dateString);
    }
  }, [allAttendanceData, dateString, isLoadingAll]);
  
  // Get subordinates for managers/admins only
  // Normal employees don't have permission to access this endpoint, so we only fetch for managers/admins
  const { data: subordinates = [], error: subordinatesError } = useQuery({
    queryKey: ["subordinates", currentEmployee?.id],
    queryFn: () => {
      if (!currentEmployee?.id) return [];
      return employeeService.getReports(currentEmployee.id);
    },
    enabled: !!currentEmployee?.id && (isAdmin || isManagerOrAdmin), // Only fetch for admins/managers
    retry: false, // Don't retry on 403 errors
    onError: (error: any) => {
      // Silently handle 403 errors - normal employees don't have access, which is expected
      if (error?.status !== 403 && error?.status !== 401) {
        console.error("Error fetching subordinates:", error);
      }
    },
  });
  
  // Determine if user should see Team Attendance tab
  // Show Team Attendance only if: Admin OR (Manager with subordinates)
  const shouldShowTeamAttendance = isAdmin || (isManagerOrAdmin && subordinates.length > 0);

  // Sync active section with route once permissions are known
  useEffect(() => {
    const seg = pathname.split("/")[2];
    if (!seg) return;
    if (seg === "team-attendance" && !shouldShowTeamAttendance) {
      setActiveTab("my-attendance");
    } else {
      setActiveTab(seg);
    }
  }, [pathname, shouldShowTeamAttendance]);
  
  // Ensure normal employees without subordinates can only access "my-attendance"
  useEffect(() => {
    if (!shouldShowTeamAttendance && activeTab === "team-attendance") {
      setActiveTab("my-attendance");
    }
  }, [shouldShowTeamAttendance, activeTab]);
  
  // Get my attendance (day-to-day)
  const myAttendanceStart = myAttendanceStartDate.toISOString().split("T")[0];
  const myAttendanceEnd = myAttendanceEndDate.toISOString().split("T")[0];
  const { data: myAttendanceData = [], isLoading: isLoadingMyAttendance } = useEmployeeAttendance(
    currentEmployee?.id || "",
    myAttendanceStart,
    myAttendanceEnd
  );
  
  // Filter attendance data based on role
  const attendanceData = useMemo(() => {
    let filtered = [];
    if (isAdmin) {
      // Admin sees all attendance
      filtered = allAttendanceData;
    } else if (isManagerOrAdmin && subordinates.length > 0) {
      // Manager sees only subordinates' attendance
      const subordinateIds = new Set(subordinates.map(s => s.id));
      filtered = allAttendanceData.filter(a => subordinateIds.has(a.employee_id));
    } else {
      // Employee sees empty (they use My Attendance tab)
      filtered = [];
    }
    
    // Apply status filter if selected
    if (selectedStatusFilter) {
      filtered = filtered.filter(a => a.status === selectedStatusFilter);
    }
    
    return filtered;
  }, [allAttendanceData, subordinates, isAdmin, isManagerOrAdmin, selectedStatusFilter]);
  
  // Filter my attendance by status
  const filteredMyAttendance = useMemo(() => {
    if (!selectedStatusFilter) return myAttendanceData;
    return myAttendanceData.filter(a => a.status === selectedStatusFilter);
  }, [myAttendanceData, selectedStatusFilter]);

  // Create a map of employee data for quick lookup
  const employeeMap = new Map(employees.map(emp => [emp.id, emp]));

  // Stats for team/all attendance tab (calculate from unfiltered data)
  const teamStats = useMemo(() => {
    let dataToUse = [];
    if (isAdmin) {
      dataToUse = allAttendanceData;
    } else if (isManagerOrAdmin && subordinates.length > 0) {
      const subordinateIds = new Set(subordinates.map(s => s.id));
      dataToUse = allAttendanceData.filter(a => subordinateIds.has(a.employee_id));
    } else {
      dataToUse = [];
    }
    
    // Debug logging
    if (process.env.NODE_ENV === "development") {
      console.log("[Attendance] Team Stats Calculation:", {
        totalRecords: dataToUse.length,
        byStatus: {
          present: dataToUse.filter((a) => a.status === "present").length,
          absent: dataToUse.filter((a) => a.status === "absent").length,
          leave: dataToUse.filter((a) => a.status === "leave").length,
          late: dataToUse.filter((a) => a.status === "late").length,
        },
        allStatuses: dataToUse.map(a => ({ id: a.id, employee_id: a.employee_id, status: a.status }))
      });
    }
    
    return {
      present: dataToUse.filter((a) => a.status === "present").length,
      absent: dataToUse.filter((a) => a.status === "absent").length,
      leave: dataToUse.filter((a) => a.status === "leave").length,
      late: dataToUse.filter((a) => a.status === "late").length,
    };
  }, [allAttendanceData, subordinates, isAdmin, isManagerOrAdmin]);
  
  // Stats for my attendance - calculate from the user's own attendance data
  const myStats = useMemo(() => {
    return {
      present: myAttendanceData.filter((a) => a.status === "present").length,
      absent: myAttendanceData.filter((a) => a.status === "absent").length,
      leave: myAttendanceData.filter((a) => a.status === "leave").length,
      late: myAttendanceData.filter((a) => a.status === "late").length,
    };
  }, [myAttendanceData]);

  const handleEdit = (record: Attendance) => {
    setSelectedAttendance(record);
    setEditDialogOpen(true);
  };

  const handleExport = () => {
    try {
      // Prepare CSV data
      const headers = ["Employee", "Department", "Clock In", "Clock Out", "Hours Worked", "Status"];
      const rows = attendanceData.map((record) => {
        const employee = employeeMap.get(record.employee_id);
        return [
          employee?.full_name || "Unknown",
          employee?.department || "-",
          formatTime(record.clock_in),
          formatTime(record.clock_out),
          formatHours(record.hours_worked),
          record.status.toUpperCase(),
        ];
      });

      // Create CSV content
      const csvContent = [
        headers.join(","),
        ...rows.map((row) => row.map((cell) => `"${cell}"`).join(",")),
      ].join("\n");

      // Create blob and download
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute("download", `attendance-${dateString}.csv`);
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast.success("Attendance data exported successfully!");
    } catch (error) {
      toast.error("Failed to export attendance data");
      console.error("Export error:", error);
    }
  };

  // Helper functions
  const formatTime = (timeStr?: string) => {
    if (!timeStr) return "-";
    return new Date(timeStr).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  };

  const formatHours = (hours?: number) => {
    if (!hours) return "-";
    const h = Math.floor(hours);
    const m = Math.floor((hours - h) * 60);
    return `${h}h ${m}m`;
  };

  const handleMyAttendanceExport = () => {
    try {
      const headers = ["Date", "Clock In", "Clock Out", "Hours Worked", "Status"];
      const rows = myAttendanceData.map((record) => [
        format(new Date(record.date), "yyyy-MM-dd"),
        formatTime(record.clock_in),
        formatTime(record.clock_out),
        formatHours(record.hours_worked),
        record.status.toUpperCase(),
      ]);

      const csvContent = [
        headers.join(","),
        ...rows.map((row) => row.map((cell) => `"${cell}"`).join(",")),
      ].join("\n");

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute("download", `my-attendance-${myAttendanceStart}-${myAttendanceEnd}.csv`);
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast.success("My attendance data exported successfully!");
    } catch (error) {
      toast.error("Failed to export attendance data");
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
          <h1 className="text-2xl font-bold text-foreground">Attendance Management</h1>
          <p className="text-muted-foreground mt-1">
            Track daily attendance and manage working hours
          </p>
        </div>
      </motion.div>

      {/* Sections (submenu lives in sidebar) */}

        {/* My Attendance Tab */}
        {activeTab === "my-attendance" && (<div className="space-y-6">
          {/* Date Range Picker for My Attendance */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col md:flex-row md:items-center md:justify-between gap-4"
          >
            <div className="flex gap-3 flex-wrap">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="gap-2">
                    <Calendar className="w-4 h-4" />
                    From: {format(myAttendanceStartDate, "MMM d, yyyy")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={myAttendanceStartDate}
                    onSelect={(date) => date && setMyAttendanceStartDate(date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="gap-2">
                    <Calendar className="w-4 h-4" />
                    To: {format(myAttendanceEndDate, "MMM d, yyyy")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={myAttendanceEndDate}
                    onSelect={(date) => date && setMyAttendanceEndDate(date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
              <Button 
                variant="outline"
                onClick={handleMyAttendanceExport}
                disabled={myAttendanceData.length === 0}
              >
                <Download className="w-4 h-4 mr-2" />
                Export CSV
              </Button>
            </div>
          </motion.div>

          {/* My Attendance Stats */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="grid grid-cols-2 md:grid-cols-4 gap-4"
          >
            {Object.entries(statusConfig).map(([key, config], index) => {
              const StatusIcon = config.icon;
              const isPrimary = key === "present";
              const isSelected = selectedStatusFilter === key;
              const count = myStats[key as keyof typeof myStats];
              return (
                <motion.button
                  key={key}
                  type="button"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.1 + index * 0.05 }}
                  whileHover={{ scale: 1.02, y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    if (selectedStatusFilter === key) {
                      setSelectedStatusFilter(null);
                    } else {
                      setSelectedStatusFilter(key);
                    }
                  }}
                  className={cn(
                    "bg-gradient-to-br rounded-xl p-5 shadow-lg border-2 transition-all duration-300 text-left cursor-pointer",
                    isSelected
                      ? "ring-2 ring-primary ring-offset-2"
                      : "",
                    isPrimary 
                      ? "from-success/20 to-success/5 border-success/30 hover:border-success/50"
                      : "from-card to-card/50 border-border/50 hover:border-border"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                        {config.label}
                      </p>
                      <p className={cn(
                        "text-3xl font-bold",
                        isPrimary ? "text-success" : "text-foreground"
                      )}>
                        {count}
                      </p>
                    </div>
                    <div className={cn(
                      "p-3 rounded-xl shadow-sm",
                      config.color
                    )}>
                      <StatusIcon className="w-5 h-5" />
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </motion.div>

          {/* My Attendance Table */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-gradient-to-br from-card via-card to-card/50 rounded-2xl shadow-2xl border-2 border-border/50 overflow-hidden backdrop-blur-sm"
          >
            <div className="p-6 border-b border-border/50 bg-gradient-to-r from-primary/5 to-transparent flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-foreground">My Attendance History</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {filteredMyAttendance.length} record{filteredMyAttendance.length !== 1 ? "s" : ""} found
                  {selectedStatusFilter && (
                    <span className="ml-2">
                      (Filtered: {statusConfig[selectedStatusFilter as keyof typeof statusConfig]?.label})
                    </span>
                  )}
                </p>
              </div>
              {selectedStatusFilter && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedStatusFilter(null)}
                  className="gap-2"
                >
                  Clear Filter
                </Button>
              )}
            </div>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Date</TableHead>
                  <TableHead>Clock In</TableHead>
                  <TableHead>Clock Out</TableHead>
                  <TableHead>Hours</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoadingMyAttendance ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8">
                      <Loader2 className="w-6 h-6 animate-spin mx-auto text-primary" />
                    </TableCell>
                  </TableRow>
                ) : filteredMyAttendance.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      {selectedStatusFilter
                        ? `No ${statusConfig[selectedStatusFilter as keyof typeof statusConfig]?.label.toLowerCase()} records found for the selected date range`
                        : "No attendance records found for the selected date range"}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredMyAttendance.map((record, index) => {
                    const status = statusConfig[record.status as keyof typeof statusConfig];
                    const StatusIcon = status.icon;
                    return (
                      <motion.tr
                        key={record.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.3 + index * 0.05 }}
                        className="hover:bg-muted/50 transition-colors"
                      >
                        <TableCell className="font-medium">
                          {format(new Date(record.date), "EEEE, MMMM d, yyyy")}
                        </TableCell>
                        <TableCell>
                          {record.clock_in ? (
                            <span className="font-mono">{formatTime(record.clock_in)}</span>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {record.clock_out ? (
                            <span className="font-mono">{formatTime(record.clock_out)}</span>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell className="font-medium">
                          <span className="font-mono text-primary font-semibold">
                            {formatHours(record.hours_worked)}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Badge className={cn("gap-1", status.color)}>
                              <StatusIcon className="w-3 h-3" />
                              {status.label}
                            </Badge>
                            {record.is_adjusted && (
                              <Badge variant="outline" className="text-xs border-primary/50 text-primary bg-primary/5">
                                <AlertCircle className="w-3 h-3 mr-1" />
                                Adjusted
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                      </motion.tr>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </motion.div>
        </div>)}

        {/* Request Correction Tab */}
        {activeTab === "request-correction" && (<div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <CorrectionRequestForm />
            <CorrectionRequestList />
          </div>
        </div>)}

        {/* Pending Corrections Tab (Manager/Admin only) */}
        {(isAdmin || isManagerOrAdmin) && activeTab === "pending-corrections" && (
          <div className="space-y-6">
            <PendingCorrectionsPanel />
          </div>
        )}

        {/* Team/All Attendance Tab */}
        {activeTab === "team-attendance" && (<div className="space-y-6">
          {/* Date Picker for Team Attendance */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col md:flex-row md:items-center md:justify-between gap-4"
          >
            <div className="flex gap-3">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="gap-2">
                    <Calendar className="w-4 h-4" />
                    {format(selectedDate, "PPP")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="end">
                  <CalendarComponent
                    mode="single"
                    selected={selectedDate}
                    onSelect={(date) => date && setSelectedDate(date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
              <Button 
                variant="outline"
                onClick={handleExport}
                disabled={attendanceData.length === 0}
              >
                <Download className="w-4 h-4 mr-2" />
                Export CSV
              </Button>
            </div>
          </motion.div>

          {/* Team Stats Cards */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="grid grid-cols-2 md:grid-cols-4 gap-4"
          >
            {Object.entries(statusConfig).map(([key, config], index) => {
              const StatusIcon = config.icon;
              const isPrimary = key === "present";
              const isSelected = selectedStatusFilter === key;
              const count = teamStats[key as keyof typeof teamStats];
              return (
                <motion.button
                  key={key}
                  type="button"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.1 + index * 0.05 }}
                  whileHover={{ scale: 1.02, y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    if (selectedStatusFilter === key) {
                      setSelectedStatusFilter(null);
                    } else {
                      setSelectedStatusFilter(key);
                    }
                  }}
                  className={cn(
                    "bg-gradient-to-br rounded-xl p-5 shadow-lg border-2 transition-all duration-300 text-left cursor-pointer",
                    isSelected
                      ? "ring-2 ring-primary ring-offset-2"
                      : "",
                    isPrimary 
                      ? "from-success/20 to-success/5 border-success/30 hover:border-success/50"
                      : "from-card to-card/50 border-border/50 hover:border-border"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                        {config.label}
                      </p>
                      <p className={cn(
                        "text-3xl font-bold",
                        isPrimary ? "text-success" : "text-foreground"
                      )}>
                        {count}
                      </p>
                    </div>
                    <div className={cn(
                      "p-3 rounded-xl shadow-sm",
                      config.color
                    )}>
                      <StatusIcon className="w-5 h-5" />
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </motion.div>

          {/* Team Attendance Table */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-gradient-to-br from-card via-card to-card/50 rounded-2xl shadow-2xl border-2 border-border/50 overflow-hidden backdrop-blur-sm"
          >
            <div className="p-6 border-b border-border/50 bg-gradient-to-r from-primary/5 to-transparent flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-foreground">
                  {format(selectedDate, "EEEE, MMMM d, yyyy")}
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {attendanceData.length} employee{attendanceData.length !== 1 ? "s" : ""} recorded
                  {isManagerOrAdmin && !isAdmin && subordinates.length > 0 && (
                    <span className="ml-2">({subordinates.length} subordinate{subordinates.length !== 1 ? "s" : ""})</span>
                  )}
                  {selectedStatusFilter && (
                    <span className="ml-2">
                      (Filtered: {statusConfig[selectedStatusFilter as keyof typeof statusConfig]?.label})
                    </span>
                  )}
                </p>
              </div>
              <div className="flex gap-2">
                {selectedStatusFilter && (
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => setSelectedStatusFilter(null)}
                    className="hover:bg-primary/10"
                  >
                    Clear Filter
                  </Button>
                )}
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => toast.info("Advanced filtering coming soon!")}
                  className="hover:bg-primary/10"
                >
                  <Filter className="w-4 h-4 mr-2" />
                  More Filters
                </Button>
              </div>
            </div>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Employee</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Shift</TableHead>
                  <TableHead>Clock In</TableHead>
                  <TableHead>Clock Out</TableHead>
                  <TableHead>Hours</TableHead>
                  <TableHead>Status</TableHead>
                  {(isAdmin || isManagerOrAdmin) && <TableHead>Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoadingAll ? (
                  <TableRow>
                    <TableCell colSpan={isAdmin || isManagerOrAdmin ? 8 : 7} className="text-center py-8">
                      <Loader2 className="w-6 h-6 animate-spin mx-auto text-primary" />
                    </TableCell>
                  </TableRow>
                ) : attendanceData.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={isAdmin || isManagerOrAdmin ? 8 : 7} className="text-center py-8 text-muted-foreground">
                      {selectedStatusFilter
                        ? `No ${statusConfig[selectedStatusFilter as keyof typeof statusConfig]?.label.toLowerCase()} records found for this date`
                        : isManagerOrAdmin && !isAdmin && subordinates.length === 0
                        ? "No subordinates assigned. You can view your own attendance in the 'My Attendance' tab."
                        : "No attendance records for this date"}
                    </TableCell>
                  </TableRow>
                ) : (
                  attendanceData.map((record, index) => {
                    // Use employee data from backend if available, otherwise fallback to employeeMap
                    const employeeName = (record as any).employee_name || employeeMap.get(record.employee_id)?.full_name || "Unknown";
                    const employeeDepartment = (record as any).department || employeeMap.get(record.employee_id)?.department || "-";
                    const employee = employeeMap.get(record.employee_id);
                    const status = statusConfig[record.status as keyof typeof statusConfig];
                    const StatusIcon = status.icon;
                    const avatar = employee?.avatar || employeeName?.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2) || "U";

                    return (
                      <motion.tr
                        key={record.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.3 + index * 0.05 }}
                        className="hover:bg-muted/50 transition-colors cursor-pointer"
                      >
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-medium text-primary">
                              {avatar}
                            </div>
                            <span className="font-medium">{employeeName}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{employeeDepartment}</TableCell>
                        <TableCell className="text-muted-foreground">-</TableCell>
                        <TableCell>
                          {record.clock_in ? (
                            <span className="font-mono">{formatTime(record.clock_in)}</span>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {record.clock_out ? (
                            <span className="font-mono">{formatTime(record.clock_out)}</span>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell className="font-medium">
                          <span className="font-mono text-primary font-semibold">
                            {formatHours(record.hours_worked)}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge className={cn("gap-1", status.color)}>
                            <StatusIcon className="w-3 h-3" />
                            {status.label}
                          </Badge>
                        </TableCell>
                        {(isAdmin || isManagerOrAdmin) && (
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 hover:bg-primary/10 hover:text-primary transition-colors"
                              onClick={() => handleEdit(record)}
                              title="Edit attendance"
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                          </TableCell>
                        )}
                      </motion.tr>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </motion.div>
        </div>)}

      {/* Edit Attendance Dialog */}
      <EditAttendanceDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        attendance={selectedAttendance}
      />
    </>
  );
};

export default Attendance;
