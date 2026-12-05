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
import { ShiftChip, ShiftTemplateChip } from "@/components/shifts/ShiftVisuals";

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
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set());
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

  const openEditShift = (shift: { id: string; templateId: string }) => {
    setEditingShift({ id: shift.id, templateId: shift.templateId });
    setNextTemplateId(shift.templateId);
    setEditShiftOpen(true);
  };

  const askDeleteShift = (shiftId: string) =>
    confirm(
      t("common.confirmDelete"),
      async () => deleteShift.mutateAsync(shiftId),
      { title: t("common.delete"), confirmText: t("common.delete"), type: "delete" }
    );

  const toggleDayExpanded = (key: string) =>
    setExpandedDays((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const renderTemplates = (editable: boolean) => (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-2.5"
    >
      {templatesLoading ? (
        <div className="col-span-full flex items-center justify-center py-6">
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
        </div>
      ) : (
        shiftTemplates.map((template) => (
          <ShiftTemplateChip
            key={template.id}
            name={template.name}
            color={template.color}
            start={template.start_time}
            end={template.end_time}
            editLabel={t("common.edit")}
            deleteLabel={t("common.delete")}
            onEdit={
              editable && canCreateTemplate
                ? () => {
                    setEditingTemplate(template);
                    setTemplateDialogOpen(true);
                  }
                : undefined
            }
            onDelete={
              editable && canCreateTemplate
                ? () =>
                    confirm(
                      t("common.confirmDelete"),
                      async () => deleteTemplate.mutateAsync(template.id),
                      { title: t("common.delete"), confirmText: t("common.delete"), type: "delete" }
                    )
                : undefined
            }
          />
        ))
      )}
    </motion.div>
  );

  const renderCalendar = (isTeam: boolean) => {
    const canEdit = isTeam && canAssignShifts;
    const loading = isTeam ? shiftsLoading : myShiftsLoading;
    const isWeek = viewMode === "week";
    const visibleLimit = isWeek ? 8 : 3;

    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="surface overflow-hidden"
      >
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-border/70">
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigatePeriod("prev")} aria-label="Previous">
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <div className="flex items-center gap-2 px-1 min-w-0">
              <CalendarIcon className="w-4 h-4 text-primary" />
              <h3 className="text-base font-semibold text-foreground truncate">
                {currentDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
              </h3>
            </div>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigatePeriod("next")} aria-label="Next">
              <ChevronRight className="w-4 h-4" />
            </Button>
            <Button variant="outline" size="sm" className="ml-2" onClick={() => setCurrentDate(new Date())}>
              {t("common.today", "Today")}
            </Button>
          </div>
          <div className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5">
            {(["week", "month"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={cn(
                  "h-7 rounded-md px-3 text-xs font-semibold transition-all",
                  viewMode === mode
                    ? "bg-card text-primary shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {mode === "week" ? t("shiftsPage.week") : t("shiftsPage.month")}
              </button>
            ))}
          </div>
        </div>

        {/* Grid */}
        <div className="overflow-x-auto">
          <div className={cn("grid grid-cols-7", isWeek ? "min-w-[900px]" : "min-w-[860px]")}>
            {weekLabels.map((dayName) => (
              <div
                key={dayName}
                className="border-b border-r last:border-r-0 border-border/60 bg-muted/40 px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
              >
                {dayName}
              </div>
            ))}

            {scheduleData.map((dayData, dayIndex) => {
              const isCurrentMonth = dayData.isCurrentMonth !== false;
              const dayKey = formatAppDate(dayData.fullDate);
              const expanded = expandedDays.has(dayKey);
              const shown = expanded ? dayData.shifts : dayData.shifts.slice(0, visibleLimit);
              const hidden = dayData.shifts.length - shown.length;
              return (
                <div
                  key={`${dayKey}-${dayIndex}`}
                  className={cn(
                    "group/day border-b border-r border-border/60 p-1.5 transition-colors",
                    (dayIndex + 1) % 7 === 0 && "border-r-0",
                    isWeek ? "min-h-[160px]" : "min-h-[104px]",
                    dayData.isToday ? "bg-primary/[0.035]" : isCurrentMonth ? "bg-card hover:bg-muted/20" : "bg-muted/30"
                  )}
                >
                  <div className="mb-1 flex items-center justify-between px-0.5">
                    <span
                      className={cn(
                        "inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-semibold",
                        dayData.isToday
                          ? "bg-primary text-primary-foreground"
                          : isCurrentMonth
                          ? "text-foreground"
                          : "text-muted-foreground/60"
                      )}
                    >
                      {dayData.date}
                    </span>
                    <div className="flex items-center gap-1">
                      {dayData.shifts.length > 0 && (
                        <span className="text-[10px] font-medium text-muted-foreground">{dayData.shifts.length}</span>
                      )}
                      {canEdit && isCurrentMonth && (
                        <button
                          type="button"
                          onClick={() => setAssignDialogOpen(true)}
                          className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity hover:bg-primary/10 hover:text-primary group-hover/day:opacity-100"
                          title={t("shiftsPage.assignShifts")}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {loading ? (
                    <div className="flex h-10 items-center justify-center">
                      <Loader2 className="w-4 h-4 animate-spin text-primary" />
                    </div>
                  ) : dayData.shifts.length > 0 ? (
                    <div className="space-y-1">
                      {shown.map((shift: any, shiftIndex: number) => {
                        const template = shift.template;
                        if (!template) return null;
                        const label = isTeam
                          ? shift.employee?.full_name || template.name
                          : template.name;
                        return (
                          <ShiftChip
                            key={shift.id || shiftIndex}
                            label={label}
                            templateName={template.name}
                            color={template.color}
                            start={template.start_time}
                            end={template.end_time}
                            compact={!isWeek}
                            editLabel={t("common.edit")}
                            deleteLabel={t("common.delete")}
                            onEdit={canEdit ? () => openEditShift(shift) : undefined}
                            onDelete={canEdit ? () => askDeleteShift(shift.id) : undefined}
                          />
                        );
                      })}
                      {(hidden > 0 || expanded) && dayData.shifts.length > visibleLimit && (
                        <button
                          type="button"
                          onClick={() => toggleDayExpanded(dayKey)}
                          className="w-full rounded-md px-1.5 py-0.5 text-left text-[11px] font-medium text-primary hover:bg-primary/5"
                        >
                          {expanded ? t("common.showLess", "Show less") : `+${hidden} ${t("common.more", "more")}`}
                        </button>
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </motion.div>
    );
  };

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
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{t("shiftsPage.title")}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {t("shiftsPage.subtitle")}
          </p>
        </div>
        {(canCreateTemplate || canAssignShifts) && (
        <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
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

        <TabsContent value="my-shifts" className="space-y-5 mt-0">
          {renderTemplates(false)}
          {renderCalendar(false)}
        </TabsContent>

        {shouldShowTeamShifts && (
          <TabsContent value="team-shifts" className="space-y-5 mt-0">
            {renderTemplates(true)}
            {renderCalendar(true)}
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
