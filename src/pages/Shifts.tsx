import { useState, useMemo, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Plus, Clock, Loader2, Calendar as CalendarIcon, Users, User, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { formatAppDate } from "@/lib/app-timezone";
import { toast } from "sonner";
import { useShiftTemplates, useShifts, useEmployeeShifts, useDeleteShiftTemplate, useUpdateShift, useDeleteShift } from "@/hooks/useShifts";
import { ShiftTemplateDialog } from "@/components/shifts/ShiftTemplateDialog";
import { AssignShiftsDialog } from "@/components/shifts/AssignShiftsDialog";
import { useEmployees } from "@/hooks/useEmployees";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useRole } from "@/hooks/useRole";
import { employeeService } from "@/services/employees";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { useConfirmDialog } from "@/hooks/useConfirmDialog";

// Mock templates for fallback
const mockShiftTemplates = [
  { id: 1, name: "Morning", time: "06:00 - 14:00", color: "bg-primary" },
  { id: 2, name: "Day", time: "09:00 - 17:00", color: "bg-secondary" },
  { id: 3, name: "Evening", time: "14:00 - 22:00", color: "bg-warning" },
  { id: 4, name: "Night", time: "22:00 - 06:00", color: "bg-info" },
];

const generateCalendarDays = (weekDate: Date = new Date(), weekLabels: string[]) => {
  const days = [];
  const start = new Date(weekDate);
  const day = start.getDay();
  const diff = start.getDate() - day + (day === 0 ? -6 : 1); // Adjust to Monday
  start.setDate(diff);
  start.setHours(0, 0, 0, 0);
  
  for (let i = 0; i < 7; i++) {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    days.push({
      day: weekLabels[i],
      date: date.getDate(),
      fullDate: date,
      isToday: new Date().toDateString() === date.toDateString(),
    });
  }
  return days;
};

const generateMonthDays = (monthDate: Date = new Date(), weekLabels: string[]) => {
  const days = [];
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  
  // First day of the month
  const firstDay = new Date(year, month, 1);
  // Last day of the month
  const lastDay = new Date(year, month + 1, 0);
  
  // Get the day of week for the first day (0 = Sunday, 1 = Monday, etc.)
  // Convert to Monday = 0 format
  let firstDayOfWeek = firstDay.getDay();
  firstDayOfWeek = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1; // Monday = 0
  
  // Get the last day of the previous month to fill the grid
  const prevMonthLastDay = new Date(year, month, 0).getDate();
  
  // Add days from previous month to fill the first week
  for (let i = 0; i < firstDayOfWeek; i++) {
    const date = new Date(year, month - 1, prevMonthLastDay - firstDayOfWeek + i + 1);
    const dayOfWeek = date.getDay();
    const dayIndex = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // Monday = 0
    days.push({
      day: weekLabels[dayIndex],
      date: prevMonthLastDay - firstDayOfWeek + i + 1,
      fullDate: date,
      isToday: false,
      isCurrentMonth: false,
    });
  }
  
  // Add all days of the current month
  for (let i = 1; i <= lastDay.getDate(); i++) {
    const date = new Date(year, month, i);
    const dayOfWeek = date.getDay();
    const dayIndex = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // Monday = 0
    days.push({
      day: weekLabels[dayIndex],
      date: i,
      fullDate: date,
      isToday: new Date().toDateString() === date.toDateString(),
      isCurrentMonth: true,
    });
  }
  
  // Add days from next month to fill the last week (up to 42 days total for 6 weeks)
  const remainingDays = 42 - days.length;
  for (let i = 1; i <= remainingDays; i++) {
    const date = new Date(year, month + 1, i);
    const dayOfWeek = date.getDay();
    const dayIndex = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // Monday = 0
    days.push({
      day: weekLabels[dayIndex],
      date: i,
      fullDate: date,
      isToday: false,
      isCurrentMonth: false,
    });
  }
  
  return days;
};

const Shifts = () => {
  const { t } = useTranslation();
  const weekLabels = useMemo(
    () => [
      t("shiftsPage.weekMon"),
      t("shiftsPage.weekTue"),
      t("shiftsPage.weekWed"),
      t("shiftsPage.weekThu"),
      t("shiftsPage.weekFri"),
      t("shiftsPage.weekSat"),
      t("shiftsPage.weekSun"),
    ],
    [t]
  );
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<"week" | "month">("week");
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<any | null>(null);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [editShiftOpen, setEditShiftOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<{ id: string; templateId: string } | null>(null);
  const [nextTemplateId, setNextTemplateId] = useState<string>("");
  const [activeTab, setActiveTab] = useState("my-shifts");
  const navigate = useNavigate();
  const { section } = useParams();
  
  const { isAdmin, isManagerOrAdmin } = useRole();
  const { data: currentEmployee } = useCurrentEmployee();
  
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
  
  // Managers and admins can access Team/All Shifts; employees only see My Shifts
  const shouldShowTeamShifts = isAdmin || isManagerOrAdmin;
  
  // Sync tab with URL section and permissions
  useEffect(() => {
    const sectionToTab = (s?: string) =>
      s === "team" ? "team-shifts" : "my-shifts";

    const desiredTab = sectionToTab(section);

    if (desiredTab === "team-shifts" && !shouldShowTeamShifts) {
      setActiveTab("my-shifts");
      navigate("/shifts/my", { replace: true });
      return;
    }

    setActiveTab(desiredTab);
  }, [section, shouldShowTeamShifts, navigate]);
  
  // Check if user can create templates and assign shifts
  const canCreateTemplate = isAdmin || isManagerOrAdmin;
  const canAssignShifts = isAdmin || (isManagerOrAdmin && subordinates.length > 0);
  
  const calendarDays = useMemo(() => {
    return viewMode === "week"
      ? generateCalendarDays(currentDate, weekLabels)
      : generateMonthDays(currentDate, weekLabels);
  }, [currentDate, viewMode, weekLabels]);
  
  const { data: shiftTemplates = [], isLoading: templatesLoading } = useShiftTemplates();
  const deleteTemplate = useDeleteShiftTemplate();
  const updateShift = useUpdateShift();
  const deleteShift = useDeleteShift();
  const { confirm, Dialog: ConfirmDialog } = useConfirmDialog();
  const { data: employees = [] } = useEmployees();
  
  // Create employee map for quick lookup
  const employeeMap = useMemo(() => {
    const map = new Map();
    employees.forEach((emp) => {
      map.set(emp.id, emp);
    });
    return map;
  }, [employees]);
  
  // Calculate date range based on view mode
  const dateRange = useMemo(() => {
    if (viewMode === "week") {
      const start = new Date(currentDate);
      const day = start.getDay();
      const diff = start.getDate() - day + (day === 0 ? -6 : 1); // Adjust to Monday
      start.setDate(diff);
      start.setHours(0, 0, 0, 0);
      
      const end = new Date(start);
      end.setDate(start.getDate() + 6); // Sunday
      end.setHours(23, 59, 59, 999);
      
      return {
        start: formatAppDate(start),
        end: formatAppDate(end),
      };
    } else {
      // Month view - get first and last day of the month
      const year = currentDate.getFullYear();
      const month = currentDate.getMonth();
      const start = new Date(year, month, 1);
      start.setHours(0, 0, 0, 0);
      const end = new Date(year, month + 1, 0);
      end.setHours(23, 59, 59, 999);
      
      return {
        start: formatAppDate(start),
        end: formatAppDate(end),
      };
    }
  }, [currentDate, viewMode]);
  
  // Get all shifts (filtered by backend based on role)
  const { data: allShifts = [], isLoading: shiftsLoading } = useShifts(dateRange.start, dateRange.end);
  
  // Get my shifts (for My Shifts tab)
  const { data: myShifts = [], isLoading: myShiftsLoading } = useEmployeeShifts(
    currentEmployee?.id || "",
    dateRange.start,
    dateRange.end
  );
  
  // Filter shifts based on active tab and role
  const shifts = useMemo(() => {
    if (activeTab === "my-shifts") {
      return myShifts;
    } else {
      // Team/All Shifts tab
      if (isAdmin) {
        return allShifts; // Admin sees all
      } else if (isManagerOrAdmin && subordinates.length > 0) {
        // Manager sees only subordinates' shifts
        const subordinateIds = new Set(subordinates.map(s => s.id));
        return allShifts.filter(s => subordinateIds.has(s.employee_id));
      } else {
        return []; // Employee with no subordinates sees empty
      }
    }
  }, [activeTab, allShifts, myShifts, subordinates, isAdmin, isManagerOrAdmin]);

  // Create a map of shift templates by ID for quick lookup
  const templateMap = useMemo(() => {
    const map = new Map();
    shiftTemplates.forEach((template) => {
      map.set(template.id, template);
    });
    return map;
  }, [shiftTemplates]);

  // Group shifts by date
  const scheduleData = useMemo(() => {
    const grouped = new Map<string, any[]>();
    
    // Initialize all days with empty arrays
    calendarDays.forEach((day) => {
      const dateKey = formatAppDate(day.fullDate);
      grouped.set(dateKey, []);
    });
    
    // Group shifts by date
    shifts.forEach((shift) => {
      const shiftDate = new Date(shift.shift_date);
      const dateKey = formatAppDate(shiftDate);
      
      const template = templateMap.get(shift.shift_template_id);
      
      if (template && grouped.has(dateKey)) {
        const employee = employeeMap.get(shift.employee_id);
        const existingShifts = grouped.get(dateKey) || [];
        existingShifts.push({
          id: shift.id,
          templateId: shift.shift_template_id,
          template: template,
          employeeId: shift.employee_id,
          employee: employee,
        });
        grouped.set(dateKey, existingShifts);
      }
    });
    
    // Convert to array format matching calendarDays
    return calendarDays.map((day) => {
      const dateKey = formatAppDate(day.fullDate);
      return {
        ...day,
        shifts: grouped.get(dateKey) || [],
      };
    });
  }, [shifts, templateMap, employeeMap, calendarDays]);

  const navigatePeriod = (direction: "prev" | "next") => {
    const newDate = new Date(currentDate);
    if (viewMode === "week") {
      newDate.setDate(newDate.getDate() + (direction === "next" ? 7 : -7));
    } else {
      // Month navigation
      newDate.setMonth(newDate.getMonth() + (direction === "next" ? 1 : -1));
    }
    setCurrentDate(newDate);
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
          <h1 className="text-2xl font-bold text-foreground">{t("shiftsPage.title")}</h1>
          <p className="text-muted-foreground mt-1">
            {t("shiftsPage.subtitle")}
          </p>
        </div>
        {(canCreateTemplate || canAssignShifts) && (
        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            {canCreateTemplate && (
          <Button 
            variant="outline"
            onClick={() => {
              setTemplateDialogOpen(true);
            }}
            className="w-full sm:w-auto"
          >
            <Clock className="w-4 h-4 mr-2" />
            {t("shiftsPage.newTemplate")}
          </Button>
            )}
            {canAssignShifts && (
          <Button 
            className="gradient-primary text-primary-foreground shadow-glow w-full sm:w-auto"
            onClick={() => setAssignDialogOpen(true)}
          >
            <Plus className="w-4 h-4 mr-2" />
            {t("shiftsPage.assignShifts")}
          </Button>
            )}
        </div>
        )}
      </motion.div>

      {/* Tabs (no visible tab bar; section controlled via URL) */}
      <Tabs 
        value={activeTab} 
        onValueChange={(value) => {
          // Only allow switching to team-shifts if user has permission
          if (value === "team-shifts" && !shouldShowTeamShifts) {
            return; // Prevent switching to team-shifts if not allowed
          }
          setActiveTab(value);
          navigate(value === "team-shifts" ? "/shifts/team" : "/shifts/my");
        }} 
        className="w-full mb-6"
      >
        {/* No TabsList to hide visual tabs */}

        <TabsContent value="my-shifts" className="space-y-6">
      {/* Shift Templates */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8"
      >
        {templatesLoading ? (
          <div className="col-span-4 flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : (
          shiftTemplates.map((template, index) => {
            const formatTime = (timeStr: string) => {
              return timeStr.slice(0, 5); // HH:MM
            };
            
            const colorClass = template.color || "bg-primary";
            const isPrimary = colorClass.includes("primary");
            const isSecondary = colorClass.includes("secondary");
            const isWarning = colorClass.includes("warning");
            const isInfo = colorClass.includes("info");
            
            return (
              <motion.div
                key={template.id}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.1 + index * 0.05 }}
                whileHover={{ scale: 1.05, y: -2 }}
                className={cn(
                  "bg-gradient-to-br rounded-xl p-5 shadow-lg border-2 cursor-pointer group transition-all duration-300",
                  isPrimary && "from-primary/20 to-primary/5 border-primary/30 hover:border-primary/50",
                  isSecondary && "from-secondary/20 to-secondary/5 border-secondary/30 hover:border-secondary/50",
                  isWarning && "from-warning/20 to-warning/5 border-warning/30 hover:border-warning/50",
                  isInfo && "from-info/20 to-info/5 border-info/30 hover:border-info/50",
                  !isPrimary && !isSecondary && !isWarning && !isInfo && "from-card to-card border-border/50"
                )}
              >
                <div className="flex items-start gap-3">
                  <div className={cn(
                    "w-4 h-4 rounded-full mt-1 shadow-sm",
                    template.color || "bg-primary"
                  )} />
                  <div className="flex-1">
                    <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors mb-1">
                      {template.name}
                    </h3>
                    <div className="flex items-center gap-2 text-sm">
                      <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="text-muted-foreground font-medium">
                        {formatTime(template.start_time)} - {formatTime(template.end_time)}
                      </span>
                    </div>
                  </div>
                  {/* Per request: no template edit/delete actions in My Shifts */}
                </div>
              </motion.div>
            );
          })
        )}
      </motion.div>

      {/* Calendar Navigation */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="bg-gradient-to-br from-card via-card to-card/50 rounded-2xl p-4 sm:p-6 shadow-2xl border-2 border-border/50 backdrop-blur-sm"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 mb-6 pb-4 border-b border-border/50">
          <div className="flex items-center justify-between sm:justify-start gap-2 sm:gap-4">
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => navigatePeriod("prev")}
              className="hover:bg-primary/10 hover:text-primary transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </Button>
            <div className="flex items-center gap-2 min-w-0">
              <CalendarIcon className="w-5 h-5 text-primary" />
              <h3 className="text-base sm:text-xl font-bold text-foreground truncate">
                {viewMode === "week" 
                  ? currentDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })
                  : currentDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
              </h3>
            </div>
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => navigatePeriod("next")}
              className="hover:bg-primary/10 hover:text-primary transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </Button>
          </div>
          <div className="flex gap-2 self-start lg:self-auto">
            <Button 
              variant={viewMode === "week" ? "default" : "outline"} 
              size="sm"
              onClick={() => setViewMode("week")}
              className={viewMode === "week" ? "gradient-primary text-primary-foreground shadow-glow" : ""}
            >
              {t("shiftsPage.week")}
            </Button>
            <Button 
              variant={viewMode === "month" ? "default" : "outline"} 
              size="sm"
              onClick={() => setViewMode("month")}
              className={viewMode === "month" ? "gradient-primary text-primary-foreground shadow-glow" : ""}
            >
              {t("shiftsPage.month")}
            </Button>
          </div>
        </div>

        {/* Calendar Grid */}
        <div className={cn(viewMode === "month" && "overflow-x-auto pb-2")}>
          <div className={cn(
            "grid gap-3",
            viewMode === "week"
              ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-7"
              : "grid-cols-7 min-w-[860px] sm:min-w-[980px]"
          )}>
          {/* Day Headers - Only show once */}
          {viewMode === "week" ? (
            // Week view: Show day headers
            weekLabels.map((dayName, index) => (
              <motion.div
                key={dayName}
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + index * 0.05 }}
                className="hidden lg:block text-center p-3 rounded-xl font-semibold transition-all duration-300 bg-muted/40 border border-border/30"
              >
                <p className="text-xs font-medium opacity-80 mb-1">{dayName}</p>
              </motion.div>
            ))
          ) : (
            // Month view: Show day headers
            weekLabels.map((dayName, index) => (
              <motion.div
                key={dayName}
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + index * 0.05 }}
                className="text-center p-2 rounded-xl font-semibold transition-all duration-300 bg-muted/40 border border-border/30"
              >
                <p className="text-sm font-medium">{dayName}</p>
              </motion.div>
            ))
          )}

          {/* Shift Slots */}
          {scheduleData.map((dayData, dayIndex) => {
            const isCurrentMonth = dayData.isCurrentMonth !== false;
            return (
              <motion.div
                key={`${dayData.fullDate.toISOString()}-${dayIndex}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 + (dayIndex % 7) * 0.01 }}
                className={cn(
                  "rounded-xl transition-all duration-300 border",
                  viewMode === "week" 
                    ? "space-y-2 min-h-[120px] sm:min-h-[150px] lg:min-h-[180px] p-3"
                    : "min-h-[120px] p-2",
                  dayData.isToday 
                    ? "bg-primary/5 border-2 border-primary/20" 
                    : isCurrentMonth
                    ? "bg-muted/20 border-border/20 hover:border-border/40"
                    : "bg-muted/5 border-border/10 opacity-50"
                )}
              >
                {/* Date number */}
                <div className={cn(
                  "mb-2",
                  viewMode === "month" && "flex items-center justify-between"
                )}>
                  {viewMode === "week" && (
                    <p className="text-xs font-medium text-muted-foreground lg:hidden mb-1">
                      {dayData.day}
                    </p>
                  )}
                  <p className={cn(
                    viewMode === "week" ? "text-xl font-bold" : "text-sm font-semibold",
                    dayData.isToday ? "text-primary" : isCurrentMonth ? "text-foreground" : "text-muted-foreground"
                  )}>
                    {dayData.date}
                  </p>
                </div>

                {(activeTab === "my-shifts" ? myShiftsLoading : shiftsLoading) ? (
                  <div className="h-full flex items-center justify-center">
                    <Loader2 className="w-4 h-4 animate-spin text-primary" />
                  </div>
                ) : dayData.shifts.length > 0 ? (
                  <div className={cn("space-y-1", viewMode === "month" && "overflow-y-auto max-h-[90px]")}>
                    {dayData.shifts.slice(0, viewMode === "month" ? 3 : undefined).map((shift, shiftIndex) => {
                      const template = shift.template;
                      const employee = shift.employee;
                      if (!template) return null;
                      
                      const colorClass = template.color || "bg-primary";
                      const isPrimary = colorClass.includes("primary");
                      const isSecondary = colorClass.includes("secondary");
                      const isWarning = colorClass.includes("warning");
                      const isInfo = colorClass.includes("info");
                      
                      return (
                        <motion.div
                          key={shift.id || shiftIndex}
                          whileHover={{ scale: 1.02, y: -1 }}
                          className={cn(
                            "rounded-lg cursor-pointer transition-all duration-300 shadow-sm hover:shadow-md border text-xs",
                            viewMode === "month" ? "p-1.5" : "p-3",
                            isPrimary && "bg-gradient-to-br from-primary/90 to-primary border-primary/30 hover:border-primary text-primary-foreground",
                            isSecondary && "bg-gradient-to-br from-secondary/90 to-secondary border-secondary/30 hover:border-secondary text-secondary-foreground",
                            isWarning && "bg-gradient-to-br from-warning/90 to-warning border-warning/30 hover:border-warning text-warning-foreground",
                            isInfo && "bg-gradient-to-br from-info/90 to-info border-info/30 hover:border-info text-info-foreground",
                            !isPrimary && !isSecondary && !isWarning && !isInfo && "bg-gradient-to-br from-primary/90 to-primary border-primary/30 text-primary-foreground"
                          )}
                        >
                          {viewMode === "month" ? (
                            <div className="space-y-0.5">
                              <p className="font-semibold text-[10px] truncate">{template.name}</p>
                              {employee && (
                                <p className="text-[9px] opacity-90 truncate">{employee.full_name}</p>
                              )}
                              <div className="flex items-center gap-1 text-[9px] opacity-90">
                                <Clock className="w-2.5 h-2.5" />
                                <span>{template.start_time?.slice(0, 5)} - {template.end_time?.slice(0, 5)}</span>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-start justify-between gap-2 mb-2">
                                <div className="flex-1 min-w-0">
                                  <p className="font-semibold text-sm truncate">{template.name}</p>
                                  {employee && (
                                    <div className="flex items-center gap-1 mt-1">
                                      <Users className="w-3 h-3 opacity-80" />
                                      <span className="text-xs opacity-90 truncate">
                                        {employee.full_name}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 text-xs opacity-90">
                                <Clock className="w-3.5 h-3.5" />
                                <span className="font-medium">
                                  {template.start_time?.slice(0, 5)} - {template.end_time?.slice(0, 5)}
                                </span>
                              </div>
                            </>
                          )}
                        </motion.div>
                      );
                    })}
                    {viewMode === "month" && dayData.shifts.length > 3 && (
                      <p className="text-[10px] text-muted-foreground mt-1">
                        +{dayData.shifts.length - 3} more
                      </p>
                    )}
                  </div>
                ) : isCurrentMonth ? (
                  <motion.div 
                    className="h-full flex flex-col items-center justify-center border-2 border-dashed border-border/40 rounded-lg hover:border-primary/40 hover:bg-primary/5 transition-all duration-300 group"
                  >
                    <span className="text-xs text-muted-foreground">{t("shiftsPage.noShifts")}</span>
                  </motion.div>
                ) : null}
              </motion.div>
            );
          })}
          </div>
        </div>
      </motion.div>
        </TabsContent>

        {/* Team Shifts Tab - Only show if user has subordinates or is admin */}
        {shouldShowTeamShifts && (
          <TabsContent value="team-shifts" className="space-y-6">
        {/* Shift Templates - Show in Team Shifts tab */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8"
        >
          {templatesLoading ? (
            <div className="col-span-4 flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : (
            shiftTemplates.map((template, index) => {
              const formatTime = (timeStr: string) => {
                return timeStr.slice(0, 5); // HH:MM
              };
              
              const colorClass = template.color || "bg-primary";
              const isPrimary = colorClass.includes("primary");
              const isSecondary = colorClass.includes("secondary");
              const isWarning = colorClass.includes("warning");
              const isInfo = colorClass.includes("info");
              
              return (
                <motion.div
                  key={template.id}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.1 + index * 0.05 }}
                  whileHover={{ scale: 1.05, y: -2 }}
                  className={cn(
                    "bg-gradient-to-br rounded-xl p-5 shadow-lg border-2 cursor-pointer group transition-all duration-300",
                    isPrimary && "from-primary/20 to-primary/5 border-primary/30 hover:border-primary/50",
                    isSecondary && "from-secondary/20 to-secondary/5 border-secondary/30 hover:border-secondary/50",
                    isWarning && "from-warning/20 to-warning/5 border-warning/30 hover:border-warning/50",
                    isInfo && "from-info/20 to-info/5 border-info/30 hover:border-info/50",
                    !isPrimary && !isSecondary && !isWarning && !isInfo && "from-card to-card border-border/50"
                  )}
                >
                  <div className="flex items-start gap-3">
                    <div className={cn(
                      "w-4 h-4 rounded-full mt-1 shadow-sm",
                      template.color || "bg-primary"
                    )} />
                    <div className="flex-1">
                      <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors mb-1">
                        {template.name}
                      </h3>
                      <div className="flex items-center gap-2 text-sm">
                        <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                        <span className="text-muted-foreground font-medium">
                          {formatTime(template.start_time)} - {formatTime(template.end_time)}
                        </span>
                      </div>
                    </div>
                    {canCreateTemplate && (
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingTemplate(template);
                            setTemplateDialogOpen(true);
                          }}
                          title={t("common.edit")}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:bg-destructive/10"
                          onClick={(e) => {
                            e.stopPropagation();
                            confirm(
                              t("common.confirmDelete"),
                              async () => deleteTemplate.mutateAsync(template.id),
                              { title: t("common.delete"), confirmText: t("common.delete"), type: "delete" }
                            );
                          }}
                          title={t("common.delete")}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })
          )}
        </motion.div>

        {/* Calendar Navigation */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-gradient-to-br from-card via-card to-card/50 rounded-2xl p-4 sm:p-6 shadow-2xl border-2 border-border/50 backdrop-blur-sm"
        >
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 mb-6 pb-4 border-b border-border/50">
            <div className="flex items-center justify-between sm:justify-start gap-2 sm:gap-4">
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => navigatePeriod("prev")}
                className="hover:bg-primary/10 hover:text-primary transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </Button>
              <div className="flex items-center gap-2 min-w-0">
                <CalendarIcon className="w-5 h-5 text-primary" />
                <h3 className="text-base sm:text-xl font-bold text-foreground truncate">
                  {viewMode === "week" 
                    ? currentDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })
                    : currentDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
                </h3>
              </div>
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => navigatePeriod("next")}
                className="hover:bg-primary/10 hover:text-primary transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </Button>
            </div>
            <div className="flex gap-2 self-start lg:self-auto">
              <Button 
                variant={viewMode === "week" ? "default" : "outline"} 
                size="sm"
                onClick={() => setViewMode("week")}
                className={viewMode === "week" ? "gradient-primary text-primary-foreground shadow-glow" : ""}
              >
                {t("shiftsPage.week")}
              </Button>
              <Button 
                variant={viewMode === "month" ? "default" : "outline"} 
                size="sm"
                onClick={() => setViewMode("month")}
                className={viewMode === "month" ? "gradient-primary text-primary-foreground shadow-glow" : ""}
              >
                {t("shiftsPage.month")}
              </Button>
            </div>
          </div>

          {/* Calendar Grid */}
          <div className={cn(viewMode === "month" && "overflow-x-auto pb-2")}>
            <div className={cn(
              "grid gap-3",
              viewMode === "week"
                ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-7"
                : "grid-cols-7 min-w-[860px] sm:min-w-[980px]"
            )}>
            {/* Day Headers */}
            {viewMode === "week" ? (
              weekLabels.map((dayName, index) => (
                <motion.div
                  key={dayName}
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 + index * 0.05 }}
                  className="hidden lg:block text-center p-3 rounded-xl font-semibold transition-all duration-300 bg-muted/40 border border-border/30"
                >
                  <p className="text-xs font-medium opacity-80 mb-1">{dayName}</p>
                </motion.div>
              ))
            ) : (
              weekLabels.map((dayName, index) => (
                <motion.div
                  key={dayName}
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 + index * 0.05 }}
                  className="text-center p-2 rounded-xl font-semibold transition-all duration-300 bg-muted/40 border border-border/30"
                >
                  <p className="text-sm font-medium">{dayName}</p>
                </motion.div>
              ))
            )}

            {/* Shift Slots */}
            {scheduleData.map((dayData, dayIndex) => {
              const isCurrentMonth = dayData.isCurrentMonth !== false;
              return (
                <motion.div
                  key={`${dayData.fullDate.toISOString()}-${dayIndex}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 + (dayIndex % 7) * 0.01 }}
                  className={cn(
                    "rounded-xl transition-all duration-300 border",
                    viewMode === "week" 
                      ? "space-y-2 min-h-[120px] sm:min-h-[150px] lg:min-h-[180px] p-3"
                      : "min-h-[120px] p-2",
                    dayData.isToday 
                      ? "bg-primary/5 border-2 border-primary/20" 
                      : isCurrentMonth
                      ? "bg-muted/20 border-border/20 hover:border-border/40"
                      : "bg-muted/5 border-border/10 opacity-50"
                  )}
                >
                  {/* Date number */}
                  <div className={cn(
                    "mb-2",
                    viewMode === "month" && "flex items-center justify-between"
                  )}>
                    {viewMode === "week" && (
                      <p className="text-xs font-medium text-muted-foreground lg:hidden mb-1">
                        {dayData.day}
                      </p>
                    )}
                    <p className={cn(
                      viewMode === "week" ? "text-xl font-bold" : "text-sm font-semibold",
                      dayData.isToday ? "text-primary" : isCurrentMonth ? "text-foreground" : "text-muted-foreground"
                    )}>
                      {dayData.date}
                    </p>
                  </div>

                  {(activeTab === "my-shifts" ? myShiftsLoading : shiftsLoading) ? (
                    <div className="h-full flex items-center justify-center">
                      <Loader2 className="w-4 h-4 animate-spin text-primary" />
                    </div>
                  ) : dayData.shifts.length > 0 ? (
                    <div className={cn("space-y-1", viewMode === "month" && "overflow-y-auto max-h-[90px]")}>
                      {dayData.shifts.slice(0, viewMode === "month" ? 3 : undefined).map((shift, shiftIndex) => {
                        const template = shift.template;
                        const employee = shift.employee;
                        if (!template) return null;
                        
                        const colorClass = template.color || "bg-primary";
                        const isPrimary = colorClass.includes("primary");
                        const isSecondary = colorClass.includes("secondary");
                        const isWarning = colorClass.includes("warning");
                        const isInfo = colorClass.includes("info");
                        
                        return (
                          <motion.div
                            key={shift.id || shiftIndex}
                            whileHover={{ scale: 1.02, y: -1 }}
                            className={cn(
                              "rounded-lg cursor-pointer transition-all duration-300 shadow-sm hover:shadow-md border text-xs",
                              viewMode === "month" ? "p-1.5" : "p-3",
                              isPrimary && "bg-gradient-to-br from-primary/90 to-primary border-primary/30 hover:border-primary text-primary-foreground",
                              isSecondary && "bg-gradient-to-br from-secondary/90 to-secondary border-secondary/30 hover:border-secondary text-secondary-foreground",
                              isWarning && "bg-gradient-to-br from-warning/90 to-warning border-warning/30 hover:border-warning text-warning-foreground",
                              isInfo && "bg-gradient-to-br from-info/90 to-info border-info/30 hover:border-info text-info-foreground",
                              !isPrimary && !isSecondary && !isWarning && !isInfo && "bg-gradient-to-br from-primary/90 to-primary border-primary/30 text-primary-foreground"
                            )}
                          >
                            {viewMode === "month" ? (
                              <div className="space-y-0.5">
                                <p className="font-semibold text-[10px] truncate">{template.name}</p>
                                {employee && (
                                  <p className="text-[9px] opacity-90 truncate">{employee.full_name}</p>
                                )}
                                <div className="flex items-center gap-1 text-[9px] opacity-90">
                                  <Clock className="w-2.5 h-2.5" />
                                  <span>{template.start_time?.slice(0, 5)} - {template.end_time?.slice(0, 5)}</span>
                                </div>
                                {activeTab === "team-shifts" && canAssignShifts && (
                                  <div className="flex items-center gap-1 pt-1">
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="h-5 w-5 text-primary-foreground/90 hover:bg-white/10"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setEditingShift({ id: shift.id, templateId: shift.templateId });
                                        setNextTemplateId(shift.templateId);
                                        setEditShiftOpen(true);
                                      }}
                                      title={t("common.edit")}
                                    >
                                      <Pencil className="w-3 h-3" />
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="h-5 w-5 text-primary-foreground/90 hover:bg-white/10"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        confirm(
                                          t("common.confirmDelete"),
                                          async () => deleteShift.mutateAsync(shift.id),
                                          { title: t("common.delete"), confirmText: t("common.delete"), type: "delete" }
                                        );
                                      }}
                                      title={t("common.delete")}
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </Button>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <>
                                <div className="flex items-start justify-between gap-2 mb-2">
                                  <div className="flex-1 min-w-0">
                                    <p className="font-semibold text-sm truncate">{template.name}</p>
                                    {employee && (
                                      <div className="flex items-center gap-1 mt-1">
                                        <Users className="w-3 h-3 opacity-80" />
                                        <span className="text-xs opacity-90 truncate">
                                          {employee.full_name}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                {activeTab === "team-shifts" && canAssignShifts && (
                                  <div className="flex items-center gap-1">
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="h-6 w-6 text-primary-foreground/90 hover:bg-white/10"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setEditingShift({ id: shift.id, templateId: shift.templateId });
                                        setNextTemplateId(shift.templateId);
                                        setEditShiftOpen(true);
                                      }}
                                      title={t("common.edit")}
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="h-6 w-6 text-primary-foreground/90 hover:bg-white/10"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        confirm(
                                          t("common.confirmDelete"),
                                          async () => deleteShift.mutateAsync(shift.id),
                                          { title: t("common.delete"), confirmText: t("common.delete"), type: "delete" }
                                        );
                                      }}
                                      title={t("common.delete")}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </Button>
                                  </div>
                                )}
                                </div>
                                <div className="flex items-center gap-1.5 text-xs opacity-90">
                                  <Clock className="w-3.5 h-3.5" />
                                  <span className="font-medium">
                                    {template.start_time?.slice(0, 5)} - {template.end_time?.slice(0, 5)}
                                  </span>
                                </div>
                              </>
                            )}
                          </motion.div>
                        );
                      })}
                      {viewMode === "month" && dayData.shifts.length > 3 && (
                        <p className="text-[10px] text-muted-foreground mt-1">
                          +{dayData.shifts.length - 3} more
                        </p>
                      )}
                    </div>
                  ) : isCurrentMonth ? (
                    <motion.div 
                      className="h-full flex flex-col items-center justify-center border-2 border-dashed border-border/40 rounded-lg hover:border-primary/40 hover:bg-primary/5 transition-all duration-300 group cursor-pointer"
                      whileHover={{ scale: 1.02 }}
                      onClick={() => activeTab === "team-shifts" && canAssignShifts && setAssignDialogOpen(true)}
                    >
                      {activeTab === "team-shifts" && canAssignShifts ? (
                        <>
                    <Plus className={cn(
                      "text-muted-foreground group-hover:text-primary transition-colors",
                      viewMode === "month" ? "w-4 h-4" : "w-5 h-5 mb-1"
                    )} />
                    {viewMode === "week" && (
                      <span className="text-xs text-muted-foreground group-hover:text-primary transition-colors">
                        Assign
                      </span>
                          )}
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">{t("shiftsPage.noShifts")}</span>
                    )}
                  </motion.div>
                ) : null}
              </motion.div>
            );
          })}
            </div>
          </div>
      </motion.div>
          </TabsContent>
        )}
      </Tabs>

      {/* Shift Template Dialog */}
      <ShiftTemplateDialog 
        open={templateDialogOpen} 
        onOpenChange={(open) => {
          setTemplateDialogOpen(open);
          if (!open) setEditingTemplate(null);
        }}
        editingTemplate={editingTemplate}
      />

      {/* Assign Shifts Dialog */}
      <AssignShiftsDialog 
        open={assignDialogOpen} 
        onOpenChange={setAssignDialogOpen} 
      />

      <Dialog open={editShiftOpen} onOpenChange={setEditShiftOpen}>
        <DialogContent className="w-[95vw] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("common.edit")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Select value={nextTemplateId} onValueChange={setNextTemplateId}>
              <SelectTrigger>
                <SelectValue placeholder={t("common.select")} />
              </SelectTrigger>
              <SelectContent>
                {shiftTemplates.map((template) => (
                  <SelectItem key={template.id} value={template.id}>
                    {template.name} ({template.start_time?.slice(0, 5)} - {template.end_time?.slice(0, 5)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditShiftOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={async () => {
                if (!editingShift?.id || !nextTemplateId) return;
                await updateShift.mutateAsync({
                  id: editingShift.id,
                  payload: { shift_template_id: nextTemplateId },
                });
                setEditShiftOpen(false);
                setEditingShift(null);
              }}
            >
              {t("common.update")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog />
    </>
  );
};

export default Shifts;
