import { useState, useMemo, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Clock, CheckCircle, XCircle, AlertCircle, Filter, Loader2, Edit, Calendar, User, Mic, MicOff, ChevronLeft, ChevronRight } from "lucide-react";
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
/* removed advanced Select filters */
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
// Removed Tabs in favor of sidebar-controlled sections
import { subDays, startOfMonth, endOfMonth } from "date-fns";
import { formatAppDate, formatAppTime, normalizeAppDateString } from "@/lib/app-timezone";
import { useShifts, useShiftTemplates } from "@/hooks/useShifts";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useAttendance, useEmployeeAttendance } from "@/hooks/useAttendance";
import type { Attendance } from "@/services/attendance";
import { useEmployees } from "@/hooks/useEmployees";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useRole } from "@/hooks/useRole";
import { useAuth } from "@/contexts/AuthContext";
import { useSettings } from "@/hooks/useSettings";
import { EditAttendanceDialog } from "@/components/attendance/EditAttendanceDialog";
import { CorrectionRequestForm } from "@/components/attendance/CorrectionRequestForm";
import { CorrectionRequestList } from "@/components/attendance/CorrectionRequestList";
import { PendingCorrectionsPanel } from "@/components/attendance/PendingCorrectionsPanel";
import { PunchClock } from "@/components/attendance/PunchClock";
import { Attendance, attendanceService } from "@/services/attendance";
import { employeeService } from "@/services/employees";
import { useQuery } from "@tanstack/react-query";
import { FileDown } from "lucide-react";
import { API_BASE_URL } from "@/lib/api-endpoints";

// Removed mock data - using real API data
// Version: 2.0 - Removed totalHours card

const Attendance = () => {
  const { t } = useTranslation();
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [myAttendanceStartDate, setMyAttendanceStartDate] = useState(startOfMonth(subDays(new Date(), 30)));
  const [myAttendanceEndDate, setMyAttendanceEndDate] = useState(endOfMonth(new Date()));
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedAttendance, setSelectedAttendance] = useState<Attendance | null>(null);
  // Default to "my-attendance" for all users, but will be adjusted based on permissions
  const [activeTab, setActiveTab] = useState("my-attendance");
  const { pathname } = useLocation();
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string | null>(null);
  const [teamEmployeeQuery, setTeamEmployeeQuery] = useState("");
  const [teamDepartment, setTeamDepartment] = useState<string>("all");
  const [teamStartDate, setTeamStartDate] = useState<Date>(new Date());
  const [teamEndDate, setTeamEndDate] = useState<Date>(new Date());
  const [appliedTeamEmployeeQuery, setAppliedTeamEmployeeQuery] = useState("");
  const [appliedTeamDepartment, setAppliedTeamDepartment] = useState<string>("all");
  const [appliedTeamStartDate, setAppliedTeamStartDate] = useState<Date>(new Date());
  const [appliedTeamEndDate, setAppliedTeamEndDate] = useState<Date>(new Date());
  const [isListening, setIsListening] = useState(false);
  const [myAttendancePage, setMyAttendancePage] = useState(1);
  const [myAttendancePerPage, setMyAttendancePerPage] = useState(10);
  const [allAttendancePage, setAllAttendancePage] = useState(1);
  const [allAttendancePerPage, setAllAttendancePerPage] = useState(10);
  const recognitionRef = useRef<any>(null);
  
  const { user } = useAuth();
  const { isAdmin, isManagerOrAdmin } = useRole();
  const { data: currentEmployee } = useCurrentEmployee();

  const statusConfig = useMemo(
    () => ({
      present: { label: t("attendancePage.statusPresent"), color: "bg-success/10 text-success", icon: CheckCircle },
      absent: { label: t("attendancePage.statusAbsent"), color: "bg-destructive/10 text-destructive", icon: XCircle },
      leave: { label: t("attendancePage.statusLeave"), color: "bg-info/10 text-info", icon: AlertCircle },
      late: { label: t("attendancePage.statusLate"), color: "bg-warning/10 text-warning", icon: Clock },
      "early-leave": {
        label: t("attendancePage.statusEarlyLeave", "Early leave"),
        color: "bg-orange-500/10 text-orange-600",
        icon: Clock,
      },
      "half-day": {
        label: t("attendancePage.statusHalfDay", "Half day"),
        color: "bg-amber-500/10 text-amber-700",
        icon: Clock,
      },
    }),
    [t]
  );
  const unknownStatus = useMemo(
    () => ({ label: t("common.unknown"), color: "bg-muted/30 text-muted-foreground", icon: AlertCircle }),
    [t]
  );
  
  const dateString = formatAppDate(selectedDate);
  const { data: allAttendanceData = [], isLoading: isLoadingAll } = useAttendance(dateString);
  const { data: employees = [] } = useEmployees();
  const employeeMap = useMemo(() => new Map(employees.map(e => [e.id, e])), [employees]);
  const uniqueDepartments = useMemo(() => {
    const set = new Set<string>();
    employees.forEach((e) => {
      if (e.department && typeof e.department === "string") set.add(e.department);
    });
    return Array.from(set).sort();
  }, [employees]);
  const { data: systemSettings } = useSettings();
  const teamRangeStart = formatAppDate(appliedTeamStartDate);
  const teamRangeEnd = formatAppDate(appliedTeamEndDate);
  const { data: teamShifts = [] } = useShifts(teamRangeStart, teamRangeEnd);
  const { data: shiftTemplates = [] } = useShiftTemplates();
  const shiftTemplateById = useMemo(
    () => new Map(shiftTemplates.map((t) => [t.id, t])),
    [shiftTemplates]
  );
  const rosterShiftByEmployeeDate = useMemo(() => {
    const map = new Map<
      string,
      Pick<Attendance, "shift_id" | "shift_name" | "shift_start_time" | "shift_end_time">
    >();
    for (const shift of teamShifts) {
      if (shift.status === "cancelled") continue;
      const day = normalizeAppDateString(shift.shift_date);
      const template = shiftTemplateById.get(shift.shift_template_id);
      map.set(`${shift.employee_id}|${day}`, {
        shift_id: shift.id,
        shift_name: template?.name,
        shift_start_time: shift.start_time,
        shift_end_time: shift.end_time,
      });
    }
    return map;
  }, [teamShifts, shiftTemplateById]);

  const attachRosterShift = (record: Attendance, day: string): Attendance => {
    const normalizedDate = normalizeAppDateString(record.date) || day;
    if (record.shift_name?.trim()) {
      return { ...record, date: normalizedDate };
    }
    const roster = rosterShiftByEmployeeDate.get(`${record.employee_id}|${day}`);
    if (!roster) {
      return { ...record, date: normalizedDate };
    }
    return { ...record, date: normalizedDate, ...roster };
  };
  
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
  const myAttendanceStart = formatAppDate(myAttendanceStartDate);
  const myAttendanceEnd = formatAppDate(myAttendanceEndDate);
  const { data: myAttendanceData = [], isLoading: isLoadingMyAttendance } = useEmployeeAttendance(
    currentEmployee?.id || "",
    myAttendanceStart,
    myAttendanceEnd
  );

  const { data: teamAttendanceData = [], isLoading: isLoadingTeamAttendance } = useQuery({
    queryKey: [
      "team-attendance-range",
      formatAppDate(appliedTeamStartDate),
      formatAppDate(appliedTeamEndDate),
      shouldShowTeamAttendance,
      activeTab,
    ],
    queryFn: async () => {
      const start = new Date(appliedTeamStartDate);
      const end = new Date(appliedTeamEndDate);
      if (start > end) {
        return [] as Attendance[];
      }
      const rows: Attendance[] = [];
      const cursor = new Date(start);
      // Keep request volume bounded and responsive.
      const maxDays = 31;
      let dayCount = 0;
      while (cursor <= end && dayCount < maxDays) {
        const dateStr = formatAppDate(cursor);
        const dayRows = await attendanceService.getByDate(dateStr);
        rows.push(...dayRows);
        cursor.setDate(cursor.getDate() + 1);
        dayCount += 1;
      }
      return rows;
    },
    enabled: shouldShowTeamAttendance && activeTab === "team-attendance",
  });

  const applyTeamFilters = () => {
    setAppliedTeamStartDate(teamStartDate);
    setAppliedTeamEndDate(teamEndDate);
    setAppliedTeamEmployeeQuery(teamEmployeeQuery.trim());
    setAppliedTeamDepartment(teamDepartment);
    setSelectedDate(teamStartDate);
  };
  
  // Filter attendance data based on role
  const attendanceData = useMemo(() => {
    let filtered = [];
    const sourceData = activeTab === "team-attendance" ? teamAttendanceData : allAttendanceData;
    if (isAdmin) {
      // Admin sees all attendance
      filtered = sourceData;
    } else if (isManagerOrAdmin && subordinates.length > 0) {
      // Manager sees only subordinates' attendance
      const subordinateIds = new Set(subordinates.map(s => s.id));
      filtered = sourceData.filter(a => subordinateIds.has(a.employee_id));
    } else {
      // Employee sees empty (they use My Attendance tab)
      filtered = [];
    }

    // For single-day team view, ensure all active employees are visible (missing rows appear as absent).
    const isSingleDay =
      formatAppDate(appliedTeamStartDate) === formatAppDate(appliedTeamEndDate);
    if (activeTab === "team-attendance" && isSingleDay) {
      const day = formatAppDate(appliedTeamStartDate);
      filtered = filtered.map((a: Attendance) => attachRosterShift(a, day));
      const existing = new Set(
        filtered
          .filter((a: Attendance) => normalizeAppDateString(a.date) === day)
          .map((a: Attendance) => a.employee_id)
      );
      const expectedEmployees =
        isAdmin
          ? employees.filter((e: any) => e.status === "active")
          : subordinates.filter((e: any) => e.status === "active");
      for (const emp of expectedEmployees as any[]) {
        if (existing.has(emp.id)) continue;
        const roster = rosterShiftByEmployeeDate.get(`${emp.id}|${day}`);
        filtered.push({
          id: `absent-${emp.id}-${day}`,
          employee_id: emp.id,
          date: day,
          status: "absent",
          clock_in: null,
          clock_out: null,
          hours_worked: 0,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          ...(roster || {}),
        } as Attendance);
      }
    } else if (activeTab === "team-attendance") {
      filtered = filtered.map((a: Attendance) =>
        attachRosterShift(a, normalizeAppDateString(a.date))
      );
    }
    
    // Build lateness helpers from Settings
    const workStartStr =
      (systemSettings as any)?.work_hours?.workStart ||
      (systemSettings as any)?.work_hours?.start_time ||
      "09:00";
    const graceMinutes =
      (systemSettings as any)?.work_hours?.lateGracePeriod ??
      (systemSettings as any)?.attendance_policy?.late_threshold_minutes ??
      0;
    const [wh, wm] = String(workStartStr).split(":").map((n: any) => parseInt(n, 10));
    const startBase = new Date(selectedDate);
    startBase.setHours(isNaN(wh) ? 9 : wh, isNaN(wm) ? 0 : wm, 0, 0);
    const startGrace = new Date(startBase.getTime() + Math.max(0, Number(graceMinutes)) * 60 * 1000);
    const isLateRecord = (r: any) => {
      if (!r?.clock_in || r.status === "leave") return false;
      const cin = new Date(r.clock_in);
      if (Number.isNaN(cin.getTime())) return false;
      return cin.getTime() > startGrace.getTime();
    };

    // Apply status filter if selected (special handling for derived "late" and "present")
    if (selectedStatusFilter === "late") {
      filtered = filtered.filter((a: any) => isLateRecord(a));
    } else if (selectedStatusFilter === "present") {
      filtered = filtered.filter((a: any) => {
        const hasAttendance = !!a.clock_in || a.status === "present";
        return hasAttendance && !isLateRecord(a) && a.status !== "leave";
      });
    } else if (selectedStatusFilter) {
      filtered = filtered.filter((a: any) => a.status === selectedStatusFilter);
    }
    // Apply employee name filter (team view)
    if (appliedTeamEmployeeQuery.trim()) {
      const q = appliedTeamEmployeeQuery.toLowerCase();
      filtered = filtered.filter(a => {
        const emp = employeeMap.get(a.employee_id);
        const name = emp?.full_name?.toLowerCase() || "";
        const email = emp?.email?.toLowerCase() || "";
        return name.includes(q) || email.includes(q);
      });
    }
    // Apply department filter (team view)
    if (appliedTeamDepartment && appliedTeamDepartment !== "all") {
      filtered = filtered.filter(a => {
        const emp = employeeMap.get(a.employee_id);
        return (emp?.department || "") === appliedTeamDepartment;
      });
    }
    return filtered;
  }, [
    activeTab,
    allAttendanceData,
    teamAttendanceData,
    subordinates,
    isAdmin,
    isManagerOrAdmin,
    selectedStatusFilter,
    appliedTeamEmployeeQuery,
    appliedTeamDepartment,
    appliedTeamStartDate,
    appliedTeamEndDate,
    employees,
    employeeMap,
    systemSettings,
    selectedDate,
    rosterShiftByEmployeeDate,
  ]);
  
  // Filter my attendance by status
  const filteredMyAttendance = useMemo(() => {
    if (!selectedStatusFilter) return myAttendanceData;
    return myAttendanceData.filter(a => a.status === selectedStatusFilter);
  }, [myAttendanceData, selectedStatusFilter]);

  const totalMyAttendancePages = Math.max(1, Math.ceil(filteredMyAttendance.length / myAttendancePerPage));
  const paginatedMyAttendance = useMemo(() => {
    const start = (myAttendancePage - 1) * myAttendancePerPage;
    return filteredMyAttendance.slice(start, start + myAttendancePerPage);
  }, [filteredMyAttendance, myAttendancePage, myAttendancePerPage]);

  const totalAllAttendancePages = Math.max(1, Math.ceil(attendanceData.length / allAttendancePerPage));
  const paginatedAllAttendance = useMemo(() => {
    const start = (allAttendancePage - 1) * allAttendancePerPage;
    return attendanceData.slice(start, start + allAttendancePerPage);
  }, [attendanceData, allAttendancePage, allAttendancePerPage]);

  useEffect(() => {
    setMyAttendancePage(1);
  }, [myAttendanceStart, myAttendanceEnd, selectedStatusFilter]);

  useEffect(() => {
    setAllAttendancePage(1);
  }, [selectedDate, selectedStatusFilter, appliedTeamEmployeeQuery, appliedTeamDepartment, appliedTeamStartDate, appliedTeamEndDate]);

  useEffect(() => {
    if (myAttendancePage > totalMyAttendancePages) setMyAttendancePage(totalMyAttendancePages);
  }, [myAttendancePage, totalMyAttendancePages]);

  useEffect(() => {
    if (allAttendancePage > totalAllAttendancePages) setAllAttendancePage(totalAllAttendancePages);
  }, [allAttendancePage, totalAllAttendancePages]);

  // Defensive text normalizer to avoid long tokens overflowing UI
  const normalizeText = (value?: string, max = 48) => {
    const v = (value || "").replace(/\s+/g, " ").trim();
    if (!v) return "-";
    return v.length > max ? `${v.slice(0, max - 3)}...` : v;
  };

  // Aggressive sanitizer to remove token-like/base64 blobs
  const sanitizeBlob = (value?: string) => {
    if (!value) return "";
    // Replace very long base64-ish segments with ellipsis
    return String(value).replace(/[A-Za-z0-9+/=]{24,}/g, "…");
  };

  const isReadableName = (value?: string) => {
    if (!value) return false;
    const v = String(value).trim();
    if (v.length === 0 || v.length > 80) return false;
    // Reject base64-ish long tokens
    if (/[A-Za-z0-9+/=]{40,}/.test(v)) return false;
    // Accept if contains letters and spaces/dots/hyphens
    return /^[A-Za-z\s.\-']{2,}$/.test(v);
  };

  const sanitizeName = (value?: string) => {
    if (!value) return t("common.employee");
    let v = String(value);
    // If it contains obvious token/url chars, drop entirely and let caller fallback
    if (/[+\/=]/.test(v)) return t("common.employee");
    // Strip any URL-like or token-like segments just in case
    v = v.replace(/[A-Za-z0-9+/=]{24,}/g, "");
    v = v.replace(/https?:\/\/\S+/g, "");
    // Allow only letters, spaces and a few punctuation marks
    v = v.replace(/[^A-Za-z\s.\-']/g, " ");
    v = v.replace(/\s+/g, " ").trim();
    // Limit to first 5 words
    v = v.split(" ").slice(0, 5).join(" ");
    if (v.length === 0) return t("common.employee");
    return v;
  };
  // Stats for team/all attendance tab (calculate from unfiltered data)
  const teamStats = useMemo(() => {
    let dataToUse = [];
    const sourceData = activeTab === "team-attendance" ? teamAttendanceData : allAttendanceData;
    if (isAdmin) {
      dataToUse = sourceData;
    } else if (isManagerOrAdmin && subordinates.length > 0) {
      const subordinateIds = new Set(subordinates.map(s => s.id));
      dataToUse = sourceData.filter(a => subordinateIds.has(a.employee_id));
    } else {
      dataToUse = [];
    }

    // Derive lateness based on Settings -> Work Hours
    const workStartStr =
      (systemSettings as any)?.work_hours?.workStart ||
      (systemSettings as any)?.work_hours?.start_time ||
      "09:00";
    const graceMinutes =
      (systemSettings as any)?.work_hours?.lateGracePeriod ??
      (systemSettings as any)?.attendance_policy?.late_threshold_minutes ??
      0;

    const getStartWithGrace = () => {
      // Build a Date at selectedDate with workStartStr + grace
      const [hh, mm] = String(workStartStr).split(":").map((n: any) => parseInt(n, 10));
      const base = new Date(selectedDate);
      base.setHours(isNaN(hh) ? 9 : hh, isNaN(mm) ? 0 : mm, 0, 0);
      const withGrace = new Date(base.getTime() + Math.max(0, Number(graceMinutes)) * 60 * 1000);
      return withGrace;
    };
    const startWithGrace = getStartWithGrace();

    const isLateRecord = (r: any) => {
      if (!r?.clock_in) return false;
      const cin = new Date(r.clock_in);
      if (Number.isNaN(cin.getTime())) return false;
      return cin.getTime() > startWithGrace.getTime() && r.status !== "leave";
    };

    // Determine expected employees set (admin -> all active, manager -> subordinates)
    let expectedIds: Set<string>;
    if (isAdmin) {
      expectedIds = new Set(employees.filter((e: any) => e.status === "active").map((e: any) => e.id));
    } else if (isManagerOrAdmin && subordinates.length > 0) {
      expectedIds = new Set(subordinates.filter((e: any) => e.status === "active").map((e: any) => e.id));
    } else {
      expectedIds = new Set();
    }

    // Unique per-employee presence and leave
    const attendedIds = new Set<string>();
    const onLeaveIds = new Set<string>();
    let lateCount = 0;
    let presentCount = 0;

    dataToUse.forEach((r: any) => {
      if (r.status === "leave") {
        onLeaveIds.add(r.employee_id);
        return;
      }
      if (isLateRecord(r)) {
        lateCount += 1;
        attendedIds.add(r.employee_id);
      } else if (r.clock_in || r.status === "present") {
        presentCount += 1;
        attendedIds.add(r.employee_id);
      }
    });

    // Absent = expected - attended - onLeave
    let absentCount = 0;
    expectedIds.forEach((id) => {
      if (!attendedIds.has(id) && !onLeaveIds.has(id)) {
        absentCount += 1;
      }
    });

    return {
      present: presentCount,
      absent: absentCount,
      leave: onLeaveIds.size,
      late: lateCount,
    };
  }, [activeTab, teamAttendanceData, allAttendanceData, subordinates, isAdmin, isManagerOrAdmin, employees, systemSettings, selectedDate]);
  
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

  // CSV export removed

  // Helper functions
  const isValidDate = (v?: any) => {
    if (!v) return false;
    const d = new Date(v);
    return !Number.isNaN(d.getTime());
  };

  const formatTime = (timeStr?: string) => {
    if (!timeStr || !isValidDate(timeStr)) return "-";
    return formatAppTime(timeStr);
  };

  const formatHours = (hours?: number) => {
    if (typeof hours !== "number" || Number.isNaN(hours)) return "-";
    const h = Math.floor(hours);
    const m = Math.floor((hours - h) * 60);
    return `${h}h ${m}m`;
  };

  const getWorkedHours = (record: Attendance): number | undefined => {
    if (typeof record.hours_worked === "number" && !Number.isNaN(record.hours_worked)) {
      return record.hours_worked;
    }
    if (!record.clock_in || !record.clock_out) return undefined;
    const cin = new Date(record.clock_in).getTime();
    const cout = new Date(record.clock_out).getTime();
    if (Number.isNaN(cin) || Number.isNaN(cout) || cout <= cin) return undefined;
    const hours = (cout - cin) / (1000 * 60 * 60);
    if (hours <= 0 || hours > 24) return undefined;
    return Math.round(hours * 100) / 100;
  };

  const formatHoursForRecord = (record: Attendance) => formatHours(getWorkedHours(record));

  const formatShiftLabel = (record: Attendance) => {
    if (record.shift_name?.trim()) {
      if (record.shift_start_time && record.shift_end_time) {
        return `${record.shift_name.trim()} (${formatTime(record.shift_start_time)} – ${formatTime(record.shift_end_time)})`;
      }
      return record.shift_name.trim();
    }
    if (record.shift_start_time && record.shift_end_time) {
      return `${formatTime(record.shift_start_time)} – ${formatTime(record.shift_end_time)}`;
    }
    return "-";
  };

  const formatRecordDate = (record: Attendance) => {
    const raw = normalizeAppDateString(record.date);
    if (!raw) return "-";
    try {
      return formatAppDate(new Date(`${raw}T12:00:00+06:00`), "MMM d, yyyy");
    } catch {
      return raw;
    }
  };

  // Check if a string looks like a safe image URL or data URL
  const isLikelyImageUrl = (value?: string) => {
    if (!value || typeof value !== "string") return false;
    const v = value.trim();
    if (v.length > 2048) return false;
    // Allow http(s) URLs (with or without image extension) and data URLs
    if (/^https?:\/\/.+/i.test(v)) return true;
    if (/^data:image\/(png|jpeg|jpg|gif|webp);base64,/i.test(v)) return true;
    return false;
  };

  const getApiOrigin = () => {
    try {
      const u = new URL(API_BASE_URL);
      return `${u.protocol}//${u.host}`;
    } catch {
      return "";
    }
  };

  const toAbsoluteImageUrl = (value?: string) => {
    if (!value) return undefined;
    const v = String(value).trim();
    if (/^https?:\/\//i.test(v) || /^data:image\//i.test(v)) return v;
    const origin = getApiOrigin();
    if (!origin) return undefined;
    if (v.startsWith("/")) return `${origin}${v}`;
    return `${origin}/${v}`;
  };

  // CSV export removed per request

  // Voice search (Web Speech API) for Team/All Attendance
  const ensureSpeechRecognition = () => {
    const anyWin = window as any;
    const SR = anyWin.SpeechRecognition || anyWin.webkitSpeechRecognition;
    if (!SR) return null;
    if (recognitionRef.current) return recognitionRef.current;
    const rec = new SR();
    rec.lang = "en-US";
    rec.continuous = false;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e: any) => {
      try {
        const transcript = e?.results?.[0]?.[0]?.transcript || "";
        if (transcript) setTeamEmployeeQuery(transcript);
      } finally {
        setIsListening(false);
      }
    };
    rec.onend = () => setIsListening(false);
    rec.onerror = () => setIsListening(false);
    recognitionRef.current = rec;
    return rec;
  };

  const toggleVoiceSearch = () => {
    const rec = ensureSpeechRecognition();
    if (!rec) {
      toast.error(t("attendancePage.voiceNotSupported"));
      return;
    }
    if (isListening) {
      try { rec.stop(); } catch {}
      setIsListening(false);
    } else {
      try {
        setIsListening(true);
        rec.start();
      } catch {
        setIsListening(false);
      }
    }
  };

  useEffect(() => {
    return () => {
      try { recognitionRef.current?.stop?.(); } catch {}
    };
  }, []);

  // Lightweight jsPDF loader (via UMD on CDN)
  const loadJsPDF = async () => {
    const anyWin = window as any;
    if (anyWin.jspdf?.jsPDF) return anyWin.jspdf.jsPDF;
    await new Promise<void>((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js";
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("Failed to load jsPDF"));
      document.head.appendChild(s);
    });
    return (window as any).jspdf.jsPDF;
  };

  const loadAutoTable = async () => {
    const anyWin = window as any;
    // If plugin already present on API, skip
    if (anyWin.jspdf?.jsPDF?.API?.autoTable) return;
    await new Promise<void>((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js";
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("Failed to load jsPDF-AutoTable"));
      document.head.appendChild(s);
    });
  };

  const drawAutoTable = (doc: any, head: string[][], body: string[][], widthsPct?: number[], bandLabel?: string) => {
    const anyWin = window as any;
    const hasAuto = typeof (doc as any).autoTable === "function" || anyWin.jspdf?.jsPDF?.API?.autoTable;
    if (!hasAuto) {
      // Fallback: very simple manual rows if plugin failed to load
      const pageWidth = doc.internal.pageSize.getWidth();
      const left = 28;
      const right = pageWidth - 28;
      const widths = widthsPct && widthsPct.length === head[0].length
        ? widthsPct.map((p) => (right - left) * p)
        : new Array(head[0].length).fill((right - left) / head[0].length);
      let y = 100;
      // draw outer border like a table
      doc.setDrawColor(55, 65, 81);
      doc.setLineWidth(1);
      doc.setFontSize(10);
      doc.setTextColor(100, 116, 139);
      let x = left;
      head[0].forEach((h, i) => {
        doc.text(h, x, y);
        x += widths[i];
      });
      y += 16;
      // horizontal header underline
      doc.line(left, y - 12, right, y - 12);
      doc.setTextColor(15, 23, 42);
      body.forEach((r) => {
        x = left;
        r.forEach((cell, i) => {
          const text = doc.splitTextToSize(String(cell ?? ""), widths[i] - 6);
          doc.text(text, x, y);
          x += widths[i];
        });
        // row line
        doc.line(left, y - 10, right, y - 10);
        y += 16;
      });
      // vertical lines
      let vx = left;
      for (let i = 0; i <= head[0].length; i++) {
        doc.line(vx, 88, vx, y - 10);
        vx += widths[i] || 0;
      }
      return;
    }

    // Build columnStyles from widthsPct if provided
    let columnStyles: any = undefined;
    if (widthsPct && widthsPct.length === head[0].length) {
      columnStyles = {};
      widthsPct.forEach((p, idx) => {
        columnStyles[idx] = { cellWidth: `${Math.round(p * 100)}%` };
      });
    }

    // If bandLabel is provided, insert a band row spanning all columns at the top of head
    const effectiveHead: any[] = [];
    if (bandLabel) {
      // Add a single cell in first column; the rest will be spanned in didParseCell
      const bandRow = new Array(head[0].length).fill("");
      bandRow[0] = bandLabel.toUpperCase();
      effectiveHead.push(bandRow);
    }
    effectiveHead.push(...head);

    // Use plugin via doc.autoTable
    const runAuto = (docObj: any, opts: any) => {
      if (typeof docObj.autoTable === "function") docObj.autoTable(opts);
      else anyWin.jspdf.jsPDF.API.autoTable.call(docObj, opts);
    };

    runAuto(doc, {
      head: effectiveHead,
      body,
      theme: "grid",
      styles: { font: "helvetica", fontSize: 10, cellPadding: 6, overflow: "ellipsize", lineColor: [55, 65, 81], valign: "middle" },
      headStyles: { fillColor: [241, 245, 249], textColor: [30, 41, 59], lineWidth: 1, lineColor: [55, 65, 81], fontStyle: "bold", halign: "center" },
      bodyStyles: { lineWidth: 0.8, lineColor: [55, 65, 81] },
      margin: { top: 90, right: 28, left: 28, bottom: 40 },
      tableWidth: "auto",
      columnStyles,
      didParseCell: (data: any) => {
        // Style the band row similar to the sample (light band across the table)
        if (bandLabel && data.section === "head" && data.row.index === 0) {
          if (data.column.index === 0) {
            data.cell.colSpan = head[0].length;
            data.cell.styles.fillColor = [247, 250, 252];
            data.cell.styles.textColor = [33, 37, 41];
            data.cell.styles.halign = "left";
            data.cell.styles.fontStyle = "bold";
            data.cell.styles.cellPadding = { top: 8, right: 6, bottom: 8, left: 6 };
          } else {
            data.cell.colSpan = 0; // hide the rest of the cells in this band row
          }
        }
        // Compact numeric/short columns (layout depends on column count)
        if (data.section === "body") {
          const colCount = head[0].length;
          const lastIdx = colCount - 1;
          if (data.column.index === 0) data.cell.styles.halign = "center"; // SL
          if (data.column.index === 1) data.cell.styles.halign = "center"; // date
          if (colCount <= 6) {
            if (data.column.index >= 2 && data.column.index <= 4) {
              data.cell.styles.halign = "center"; // clock in/out, hours
            }
          } else {
            if (data.column.index === 4) {
              data.cell.styles.overflow = "linebreak"; // shift label
            }
            if (data.column.index >= 5 && data.column.index <= 7) {
              data.cell.styles.halign = "center"; // clock in/out, hours
            }
          }
          if (data.column.index === lastIdx) data.cell.styles.halign = "center"; // status
        }
      },
    });
  };

  const handleMyAttendanceExportPdf = async () => {
    try {
      const jsPDF = await loadJsPDF();
      await loadAutoTable();
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const appTitle = "Innovasi Hrm";
      const docTitle = t("attendancePage.pdfTitleMy");
      const period = `${formatAppDate(myAttendanceStartDate, "MMM d, yyyy")} – ${formatAppDate(myAttendanceEndDate, "MMM d, yyyy")}`;
      const generatedAt = new Date().toLocaleString();
      const rows = (filteredMyAttendance.length ? filteredMyAttendance : myAttendanceData).map((r: any) => [
        "", // SL will be filled by autoNumber below
        formatAppDate(new Date(r.date)),
        formatShiftLabel(r),
        formatTime(r.clock_in),
        formatTime(r.clock_out),
        formatHoursForRecord(r),
        (r.status || "").toUpperCase(),
      ]);
      // Auto-number SL column
      rows.forEach((r, i) => (r[0] = String(i + 1)));

      // Header
      doc.setFontSize(16);
      doc.setFont("helvetica", "bold");
      doc.text(appTitle, 300, 40, { align: "center" });
      doc.setFontSize(11);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(100, 116, 139);
      doc.text(docTitle, 300, 58, { align: "center" });
      doc.setTextColor(15, 23, 42);
      // Employee name on top-left
      const employeeNameForPdf = sanitizeName(currentEmployee?.full_name) || t("common.employee");
      doc.text(`${t("common.employee")}: ${employeeNameForPdf}`, 28, 58, { align: "left" });
      doc.text(`${t("attendancePage.pdfReportingPeriod")}: ${period}`, 580, 58, { align: "right" });

      // Table (autoTable for proper layout) with widths: SL 8%, others spread
      drawAutoTable(
        doc,
        [
          [
            t("common.sl"),
            t("common.date"),
            t("attendancePage.shift"),
            t("attendancePage.clockIn"),
            t("attendancePage.clockOut"),
            t("attendancePage.hours"),
            t("common.status"),
          ],
        ],
        rows,
        [0.06, 0.14, 0.2, 0.14, 0.14, 0.12, 0.2],
        t("attendancePage.pdfBandAttendance")
      );

      // Footer
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text(t("attendancePage.pdfFooter"), 28, 820, { align: "left" });
      doc.text(`${t("attendancePage.pdfGenerated")}: ${generatedAt}`, 580, 820, { align: "right" });

      doc.save(`my-attendance-${myAttendanceStart}-${myAttendanceEnd}.pdf`);
      toast.success(t("attendancePage.pdfDownloaded"));
    } catch (e) {
      toast.error(t("attendancePage.pdfFailed"));
      console.error(e);
    }
  };

  const handleTeamAttendanceExportPdf = async () => {
    try {
      const jsPDF = await loadJsPDF();
      await loadAutoTable();
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const appTitle = "Innovasi Hrm";
      const docTitle = t("attendancePage.pdfTitleTeam");
      const period =
        formatAppDate(appliedTeamStartDate) === formatAppDate(appliedTeamEndDate)
          ? formatAppDate(appliedTeamStartDate, "PPP")
          : `${formatAppDate(appliedTeamStartDate, "PPP")} – ${formatAppDate(appliedTeamEndDate, "PPP")}`;
      const generatedAt = new Date().toLocaleString();
      const rows = attendanceData.map((r: Attendance) => {
        const emp = employeeMap.get(r.employee_id);
        return [
          "", // SL
          formatRecordDate(r),
          emp?.full_name || r.employee_name || r.employee_id,
          emp?.department || "-",
          formatShiftLabel(r),
          formatTime(r.clock_in),
          formatTime(r.clock_out),
          formatHoursForRecord(r),
          (r.status || "").toUpperCase(),
        ];
      });
      rows.forEach((r, i) => (r[0] = String(i + 1)));

      // Header
      doc.setFontSize(16);
      doc.setFont("helvetica", "bold");
      doc.text(appTitle, 300, 40, { align: "center" });
      doc.setFontSize(11);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(100, 116, 139);
      doc.text(docTitle, 300, 58, { align: "center" });
      doc.setTextColor(15, 23, 42);
      doc.text(`${t("attendancePage.pdfReportingPeriod")}: ${period}`, 580, 58, { align: "right" });

      // Table with structured widths and top band to mimic sample
      drawAutoTable(
        doc,
        [
          [
            t("common.sl"),
            t("attendancePage.date"),
            t("attendancePage.pdfColEmployee"),
            t("attendancePage.pdfColDepartment"),
            t("attendancePage.shift"),
            t("attendancePage.clockIn"),
            t("attendancePage.clockOut"),
            t("attendancePage.hours"),
            t("attendancePage.pdfColStatus"),
          ],
        ],
        rows,
        [0.04, 0.09, 0.17, 0.11, 0.16, 0.1, 0.1, 0.09, 0.14],
        t("attendancePage.pdfBandTeamAttendance")
      );

      // Footer
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text(t("attendancePage.pdfFooter"), 28, 820, { align: "left" });
      doc.text(`${t("attendancePage.pdfGenerated")}: ${generatedAt}`, 580, 820, { align: "right" });

      doc.save(
        `team-attendance-${formatAppDate(appliedTeamStartDate)}-${formatAppDate(appliedTeamEndDate)}.pdf`
      );
      toast.success(t("attendancePage.pdfDownloaded"));
    } catch (e) {
      toast.error(t("attendancePage.pdfFailed"));
      console.error(e);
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
          <h1 className="text-2xl font-bold text-foreground">{t("attendancePage.title")}</h1>
          <p className="text-muted-foreground mt-1">
            {t("attendancePage.subtitle")}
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 w-full">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="gap-2 w-full justify-start">
                    <Calendar className="w-4 h-4" />
                    {t("attendancePage.from")}: {formatAppDate(myAttendanceStartDate, "MMM d, yyyy")}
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
                  <Button variant="outline" className="gap-2 w-full justify-start">
                    <Calendar className="w-4 h-4" />
                    {t("attendancePage.to")}: {formatAppDate(myAttendanceEndDate, "MMM d, yyyy")}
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
                variant="default"
                onClick={handleMyAttendanceExportPdf}
                disabled={myAttendanceData.length === 0}
                className="gradient-primary text-primary-foreground w-full"
                title={t("attendancePage.exportMyPdfTitle")}
              >
                <FileDown className="w-4 h-4 mr-2" />
                {t("attendancePage.exportPdf")}
              </Button>
            </div>
          </motion.div>

          {/* My Attendance Stats */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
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
            <div className="p-4 sm:p-6 border-b border-border/50 bg-gradient-to-r from-primary/5 to-transparent flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-foreground">{t("attendancePage.historyTitle")}</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {t("attendancePage.recordsFound", { count: filteredMyAttendance.length })}
                  {selectedStatusFilter && (
                    <span className="ml-2">
                      ({t("attendancePage.filtered", { label: statusConfig[selectedStatusFilter as keyof typeof statusConfig]?.label })})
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
                  {t("attendancePage.clearFilter")}
                </Button>
              )}
            </div>
            <div className="lg:hidden p-4 space-y-3">
              {isLoadingMyAttendance ? (
                <div className="text-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto text-primary" />
                </div>
              ) : filteredMyAttendance.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  {selectedStatusFilter
                    ? t("attendancePage.noRecordsFiltered", {
                        status: statusConfig[selectedStatusFilter as keyof typeof statusConfig]?.label ?? "",
                      })
                    : t("attendancePage.noRecordsRange")}
                </div>
              ) : (
                paginatedMyAttendance.map((record) => {
                  const status = statusConfig[record.status as keyof typeof statusConfig] || unknownStatus;
                  const StatusIcon = status.icon;
                  return (
                    <div key={record.id} className="rounded-xl border border-border/60 bg-card/70 p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-foreground break-words">
                          {formatAppDate(new Date(record.date), "EEEE, MMM d, yyyy")}
                        </p>
                        <div className="flex items-center gap-1 flex-wrap justify-end">
                          <Badge className={cn("gap-1", status.color)}>
                            <StatusIcon className="w-3 h-3" />
                            {status.label}
                          </Badge>
                          {record.is_adjusted && (
                            <Badge variant="outline" className="text-xs border-primary/50 text-primary bg-primary/5">
                              <AlertCircle className="w-3 h-3 mr-1" />
                              {t("attendancePage.adjusted")}
                            </Badge>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div>
                          <p className="text-muted-foreground">{t("attendancePage.clockIn")}</p>
                          <p className="font-mono font-medium">{record.clock_in ? formatTime(record.clock_in) : "-"}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">{t("attendancePage.clockOut")}</p>
                          <p className="font-mono font-medium">{record.clock_out ? formatTime(record.clock_out) : "-"}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">{t("attendancePage.hours")}</p>
                          <p className="font-mono font-semibold text-primary">{formatHoursForRecord(record)}</p>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="hidden lg:block overflow-x-auto">
            <Table className="min-w-[640px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>{t("common.date")}</TableHead>
                  <TableHead>{t("attendancePage.clockIn")}</TableHead>
                  <TableHead>{t("attendancePage.clockOut")}</TableHead>
                  <TableHead>{t("attendancePage.hours")}</TableHead>
                  <TableHead>{t("common.status")}</TableHead>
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
                        ? t("attendancePage.noRecordsFiltered", {
                            status: statusConfig[selectedStatusFilter as keyof typeof statusConfig]?.label ?? "",
                          })
                        : t("attendancePage.noRecordsRange")}
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedMyAttendance.map((record, index) => {
                    const status = statusConfig[record.status as keyof typeof statusConfig] || unknownStatus;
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
                          {formatAppDate(new Date(record.date), "EEEE, MMMM d, yyyy")}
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
                          <span className="font-mono text-primary font-semibold truncate inline-block max-w-[96px] whitespace-nowrap align-middle">
                            {formatHoursForRecord(record)}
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
                                {t("attendancePage.adjusted")}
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
            </div>
            {filteredMyAttendance.length > 0 && (
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 sm:p-6 border-t border-border/50">
                <div className="text-sm text-muted-foreground">
                  {t("common.showing")} <span className="font-semibold text-foreground">{(myAttendancePage - 1) * myAttendancePerPage + 1}</span> {t("common.to")}{" "}
                  <span className="font-semibold text-foreground">{Math.min(myAttendancePage * myAttendancePerPage, filteredMyAttendance.length)}</span> {t("common.of")}{" "}
                  <span className="font-semibold text-foreground">{filteredMyAttendance.length}</span>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={String(myAttendancePerPage)}
                    onChange={(e) => {
                      setMyAttendancePerPage(Number(e.target.value));
                      setMyAttendancePage(1);
                    }}
                    className="h-9 rounded-md border bg-background px-2 text-sm"
                  >
                    <option value="5">{t("common.perPage", { n: 5 })}</option>
                    <option value="10">{t("common.perPage", { n: 10 })}</option>
                    <option value="20">{t("common.perPage", { n: 20 })}</option>
                    <option value="50">{t("common.perPage", { n: 50 })}</option>
                  </select>
                  <Button variant="outline" size="sm" onClick={() => setMyAttendancePage((p) => Math.max(1, p - 1))} disabled={myAttendancePage === 1}>
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="text-sm min-w-[70px] text-center text-muted-foreground">{myAttendancePage}/{totalMyAttendancePages}</span>
                  <Button variant="outline" size="sm" onClick={() => setMyAttendancePage((p) => Math.min(totalMyAttendancePages, p + 1))} disabled={myAttendancePage === totalMyAttendancePages}>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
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

        {/* Punch Clock Tab */}
        {activeTab === "punch-clock" && (
          <div className="space-y-6">
            <PunchClock />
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
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-3 items-center w-full">
              {/* From Date */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="gap-2 w-full justify-start">
                    <Calendar className="w-4 h-4" />
                    {t("attendancePage.from")}: {formatAppDate(teamStartDate, "MMM d, yyyy")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={teamStartDate}
                    onSelect={(date) => date && setTeamStartDate(date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
              {/* To Date */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="gap-2 w-full justify-start">
                    <Calendar className="w-4 h-4" />
                    {t("attendancePage.to")}: {formatAppDate(teamEndDate, "MMM d, yyyy")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={teamEndDate}
                    onSelect={(date) => date && setTeamEndDate(date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
              <div className="relative w-full xl:col-span-2">
                <Input
                  placeholder={t("attendancePage.searchPlaceholder")}
                  value={teamEmployeeQuery}
                  onChange={(e) => setTeamEmployeeQuery(e.target.value)}
                  className="w-full sm:w-[260px] pr-20"
                />
                <User className="w-4 h-4 text-muted-foreground absolute right-12 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Button
                  type="button"
                  variant={isListening ? "destructive" : "ghost"}
                  size="icon"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8"
                  onClick={toggleVoiceSearch}
                  title={isListening ? t("attendancePage.voiceStop") : t("attendancePage.voiceSearch")}
                >
                  {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </Button>
              </div>
              {/* Department filter - more eye catching */}
              <div className="flex items-center w-full">
                <select
                  value={teamDepartment}
                  onChange={(e) => setTeamDepartment(e.target.value)}
                  className="h-10 w-full sm:w-auto rounded-xl border-2 border-primary/40 bg-primary/5 px-4 text-sm font-medium text-foreground shadow-sm hover:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/40"
                  title={t("attendancePage.filterByDepartment")}
                >
                  <option value="all">{t("attendancePage.allDepartments")}</option>
                  {uniqueDepartments.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <Button
                variant="secondary"
                onClick={applyTeamFilters}
                className="w-full"
                title={t("common.filter")}
              >
                <Filter className="w-4 h-4 mr-2" />
                {t("common.filter")}
              </Button>
              <Button
                variant="default"
                onClick={handleTeamAttendanceExportPdf}
                className="gradient-primary text-primary-foreground w-full"
                title={t("attendancePage.exportTeamPdfTitle")}
              >
                <FileDown className="w-4 h-4 mr-2" />
                {t("attendancePage.exportPdf")}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setTeamEmployeeQuery("");
                  setTeamDepartment("all");
                  setTeamStartDate(new Date());
                  setTeamEndDate(new Date());
                  setAppliedTeamEmployeeQuery("");
                  setAppliedTeamDepartment("all");
                  setAppliedTeamStartDate(new Date());
                  setAppliedTeamEndDate(new Date());
                  setSelectedDate(new Date());
                }}
                className="w-full"
                title={t("attendancePage.clearFilters")}
              >
                {t("common.clear")}
              </Button>
            </div>
          </motion.div>


          {/* Team Stats Cards */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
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
                    "bg-gradient-to-br rounded-xl p-4 sm:p-5 shadow-lg border-2 transition-all duration-300 text-left cursor-pointer",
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
                        "text-2xl sm:text-3xl font-bold",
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
            <div className="p-4 sm:p-6 border-b border-border/50 bg-gradient-to-r from-primary/5 to-transparent flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-foreground">{t("attendancePage.allAttendance")}</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {t("attendancePage.employeesRecorded", { count: attendanceData.length })}
                  {isManagerOrAdmin && !isAdmin && subordinates.length > 0 && (
                    <span className="ml-2">
                      {t("attendancePage.subordinates", { count: subordinates.length })}
                    </span>
                  )}
                  {selectedStatusFilter && (
                    <span className="ml-2">
                      ({t("attendancePage.filtered", { label: statusConfig[selectedStatusFilter as keyof typeof statusConfig]?.label })})
                    </span>
                  )}
                </p>
              </div>
              <div className="flex gap-2 flex-wrap">
                {selectedStatusFilter && (
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => setSelectedStatusFilter(null)}
                    className="hover:bg-primary/10"
                  >
                    {t("attendancePage.clearFilter")}
                  </Button>
                )}
                {/* More Filters removed by request */}
              </div>
            </div>
            <div className="md:hidden p-4 space-y-3">
              {isLoadingAll || isLoadingTeamAttendance ? (
                <div className="text-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto text-primary" />
                </div>
              ) : attendanceData.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  {selectedStatusFilter
                    ? t("attendancePage.noRecordsFilteredDate", {
                        status: statusConfig[selectedStatusFilter as keyof typeof statusConfig]?.label ?? "",
                      })
                    : isManagerOrAdmin && !isAdmin && subordinates.length === 0
                    ? t("attendancePage.noSubordinates")
                    : t("attendancePage.noRecordsDate")}
                </div>
              ) : (
                paginatedAllAttendance.map((record) => {
                  const rawName = employeeMap.get(record.employee_id)?.full_name || t("common.employee");
                  const rawDept = employeeMap.get(record.employee_id)?.department || "-";
                  const fallbackEmail = employeeMap.get(record.employee_id)?.email || (record as any).email;
                  let chosenNameRaw = employeeMap.get(record.employee_id)?.full_name || rawName || fallbackEmail || t("common.employee");
                  if (!isReadableName(chosenNameRaw)) {
                    chosenNameRaw = employeeMap.get(record.employee_id)?.full_name || fallbackEmail || t("common.employee");
                  }
                  const chosenName = sanitizeName(chosenNameRaw);
                  const safeDept = sanitizeBlob(rawDept);
                  const employeeName = normalizeText(chosenName, 36);
                  const employeeDepartment = normalizeText(safeDept, 24);

                  const workStartStr =
                    (systemSettings as any)?.work_hours?.workStart ||
                    (systemSettings as any)?.work_hours?.start_time ||
                    "09:00";
                  const graceMinutes =
                    (systemSettings as any)?.work_hours?.lateGracePeriod ??
                    (systemSettings as any)?.attendance_policy?.late_threshold_minutes ??
                    0;
                  const [hh, mm] = String(workStartStr).split(":").map((n: any) => parseInt(n, 10));
                  const recordDayMobile = normalizeAppDateString(record.date);
                  const startBase = recordDayMobile
                    ? new Date(`${recordDayMobile}T12:00:00`)
                    : new Date(selectedDate);
                  startBase.setHours(isNaN(hh) ? 9 : hh, isNaN(mm) ? 0 : mm, 0, 0);
                  const startGrace = new Date(startBase.getTime() + Math.max(0, Number(graceMinutes)) * 60 * 1000);
                  const clockInDate = isValidDate(record.clock_in) ? new Date(record.clock_in) : null;
                  const isLateDisplay = !!clockInDate && clockInDate.getTime() > startGrace.getTime() && record.status !== "leave";
                  const status = statusConfig[record.status as keyof typeof statusConfig] || unknownStatus;
                  const effectiveStatus = isLateDisplay ? statusConfig["late"] : status;
                  const EffectiveStatusIcon = isLateDisplay ? statusConfig["late"].icon : status.icon;

                  return (
                    <div key={record.id} className="rounded-xl border border-border/60 bg-card/70 p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs text-muted-foreground">{formatRecordDate(record)}</p>
                          <p className="font-semibold text-foreground break-words">{employeeName}</p>
                          <p className="text-xs text-muted-foreground break-words">{employeeDepartment}</p>
                        </div>
                        <Badge className={cn("gap-1", effectiveStatus?.color || "bg-muted/30 text-muted-foreground")}>
                          <EffectiveStatusIcon className="w-3 h-3" />
                          {isLateDisplay ? statusConfig["late"].label : (status?.label || t("common.unknown"))}
                        </Badge>
                      </div>

                      <p className="text-xs text-muted-foreground">
                        {t("attendancePage.shift")}: <span className="text-foreground">{formatShiftLabel(record)}</span>
                      </p>

                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div>
                          <p className="text-muted-foreground">{t("attendancePage.clockIn")}</p>
                          <p className="font-mono font-medium">{isValidDate(record.clock_in) ? formatTime(record.clock_in) : "-"}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">{t("attendancePage.clockOut")}</p>
                          <p className="font-mono font-medium">{isValidDate(record.clock_out) ? formatTime(record.clock_out) : "-"}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">{t("attendancePage.hours")}</p>
                          <p className="font-mono font-semibold text-primary">{formatHoursForRecord(record)}</p>
                        </div>
                      </div>

                      {(isAdmin || isManagerOrAdmin) && (
                        <div className="flex justify-end">
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-2"
                            onClick={() => handleEdit(record)}
                            title={t("attendancePage.editAttendance")}
                          >
                            <Edit className="w-4 h-4" />
                            {t("attendancePage.editAttendance")}
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="hidden lg:block overflow-x-auto">
            <Table className="table-fixed min-w-[1100px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-[11%]">{t("attendancePage.date")}</TableHead>
                  <TableHead className="w-[18%]">{t("common.employee")}</TableHead>
                  <TableHead className="w-[12%]">{t("attendancePage.department")}</TableHead>
                  <TableHead className="w-[12%]">{t("attendancePage.shift")}</TableHead>
                  <TableHead className="w-[10%]">{t("attendancePage.clockIn")}</TableHead>
                  <TableHead className="w-[10%]">{t("attendancePage.clockOut")}</TableHead>
                  <TableHead className="w-[9%]">{t("attendancePage.hours")}</TableHead>
                  <TableHead className="w-[12%]">{t("common.status")}</TableHead>
                  {(isAdmin || isManagerOrAdmin) && <TableHead>{t("common.actions")}</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoadingAll || isLoadingTeamAttendance ? (
                  <TableRow>
                    <TableCell colSpan={isAdmin || isManagerOrAdmin ? 9 : 8} className="text-center py-8">
                      <Loader2 className="w-6 h-6 animate-spin mx-auto text-primary" />
                    </TableCell>
                  </TableRow>
                ) : attendanceData.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={isAdmin || isManagerOrAdmin ? 9 : 8} className="text-center py-8 text-muted-foreground">
                      {selectedStatusFilter
                        ? t("attendancePage.noRecordsFilteredDate", {
                            status: statusConfig[selectedStatusFilter as keyof typeof statusConfig]?.label ?? "",
                          })
                        : isManagerOrAdmin && !isAdmin && subordinates.length === 0
                        ? t("attendancePage.noSubordinates")
                        : t("attendancePage.noRecordsDate")}
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedAllAttendance.map((record, index) => {
                    // Use backend fields if present; normalize to avoid overflowing tokens
                    // Prefer canonical employee master data; ignore possibly corrupted fields from listing payload
                    const rawName = employeeMap.get(record.employee_id)?.full_name || t("common.employee");
                    const rawDept = employeeMap.get(record.employee_id)?.department || "-";
                    const fallbackEmail = employeeMap.get(record.employee_id)?.email || (record as any).email;
                    let chosenNameRaw = employeeMap.get(record.employee_id)?.full_name || rawName || fallbackEmail || t("common.employee");
                    if (!isReadableName(chosenNameRaw)) {
                      chosenNameRaw = employeeMap.get(record.employee_id)?.full_name || fallbackEmail || t("common.employee");
                    }
                    const chosenName = sanitizeName(chosenNameRaw);
                    const safeDept = sanitizeBlob(rawDept);
                    const employeeName = normalizeText(chosenName, 36);
                    const employeeDepartment = normalizeText(safeDept, 24);
                    const employee = employeeMap.get(record.employee_id);
                    const status = statusConfig[record.status as keyof typeof statusConfig] || unknownStatus;
                    const StatusIcon = status.icon;
                    // Derive safe avatar text: prefer initials; ignore long/base64 or non-letter avatar strings
                    const initials = (employeeName || "U")
                      .split(" ")
                      .map((n: string) => n[0])
                      .join("")
                      .toUpperCase()
                      .slice(0, 2) || "U";
                    const avatarRaw = (employee as any)?.avatar as string | undefined;
                    const isShortLetters = typeof avatarRaw === "string" && /^[A-Za-z]{1,3}$/.test(avatarRaw);
                    const avatar = isShortLetters ? avatarRaw.toUpperCase() : initials;
                    const avatarImageUrl = typeof avatarRaw === "string" && (avatarRaw.startsWith("data:image") || avatarRaw.startsWith("http") || avatarRaw.startsWith("/")) ? avatarRaw : undefined;

                    // Derive late status for display if backend didn't set it
                    const workStartStr =
                      (systemSettings as any)?.work_hours?.workStart ||
                      (systemSettings as any)?.work_hours?.start_time ||
                      "09:00";
                    const graceMinutes =
                      (systemSettings as any)?.work_hours?.lateGracePeriod ??
                      (systemSettings as any)?.attendance_policy?.late_threshold_minutes ??
                      0;
                    const [hh, mm] = String(workStartStr).split(":").map((n: any) => parseInt(n, 10));
                    const recordDay = normalizeAppDateString(record.date);
                    const startBase = recordDay
                      ? new Date(`${recordDay}T12:00:00`)
                      : new Date(selectedDate);
                    startBase.setHours(isNaN(hh) ? 9 : hh, isNaN(mm) ? 0 : mm, 0, 0);
                    const startGrace = new Date(startBase.getTime() + Math.max(0, Number(graceMinutes)) * 60 * 1000);
                    const clockInDate = isValidDate(record.clock_in) ? new Date(record.clock_in) : null;
                    const isLateDisplay = !!clockInDate && clockInDate.getTime() > startGrace.getTime() && record.status !== "leave";

                    const effectiveStatus = isLateDisplay ? statusConfig["late"] : status;
                    const EffectiveStatusIcon = isLateDisplay ? statusConfig["late"].icon : StatusIcon;

                    return (
                      <motion.tr
                        key={record.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.3 + index * 0.05 }}
                        className="hover:bg-muted/50 transition-colors cursor-pointer"
                      >
                        <TableCell className="text-muted-foreground whitespace-nowrap text-sm">
                          {formatRecordDate(record)}
                        </TableCell>
                        <TableCell className="min-w-0 overflow-hidden">
                      <div className="flex items-center gap-3 min-w-0 overflow-hidden">
                        <div className="w-8 h-8 rounded-full overflow-hidden bg-primary/10 flex items-center justify-center text-xs font-medium text-primary shrink-0">
                          {avatarImageUrl ? (
                            <img
                              src={avatarImageUrl}
                              alt={employeeName}
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                const target = e.target as HTMLImageElement;
                                target.style.display = "none";
                                const parent = target.parentElement;
                                if (parent) {
                                  parent.textContent = avatar;
                                }
                              }}
                            />
                          ) : (
                            <span>{avatar}</span>
                          )}
                        </div>
                        <span className="font-medium truncate block max-w-[220px] whitespace-nowrap min-w-0">
                              {employeeName}
                            </span>
                          </div>
                        </TableCell>
                    <TableCell className="text-muted-foreground max-w-[160px] truncate overflow-hidden">
                      <span className="block truncate whitespace-nowrap">{employeeDepartment}</span>
                        </TableCell>
                        <TableCell className="text-muted-foreground truncate text-sm" title={formatShiftLabel(record)}>
                          {formatShiftLabel(record)}
                        </TableCell>
                        <TableCell>
                          {isValidDate(record.clock_in) ? (
                            <span className="font-mono truncate inline-block max-w-[96px] align-middle">{formatTime(record.clock_in)}</span>
                          ) : (
                            <span className="text-muted-foreground truncate inline-block max-w-[96px] align-middle">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {isValidDate(record.clock_out) ? (
                            <span className="font-mono truncate inline-block max-w-[96px] align-middle">{formatTime(record.clock_out)}</span>
                          ) : (
                            <span className="text-muted-foreground truncate inline-block max-w-[96px] align-middle">-</span>
                          )}
                        </TableCell>
                        <TableCell className="font-medium">
                          <span className="font-mono text-primary font-semibold truncate inline-block max-w-[96px] whitespace-nowrap align-middle">
                            {formatHoursForRecord(record)}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge className={cn("gap-1", (effectiveStatus?.color || "bg-muted/30 text-muted-foreground"))}>
                            <EffectiveStatusIcon className="w-3 h-3" />
                            {(isLateDisplay ? statusConfig["late"].label : (status?.label || t("common.unknown")))}
                          </Badge>
                        </TableCell>
                        {(isAdmin || isManagerOrAdmin) && (
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 hover:bg-primary/10 hover:text-primary transition-colors"
                              onClick={() => handleEdit(record)}
                              title={t("attendancePage.editAttendance")}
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
            </div>
            {attendanceData.length > 0 && (
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 sm:p-6 border-t border-border/50">
                <div className="text-sm text-muted-foreground">
                  {t("common.showing")} <span className="font-semibold text-foreground">{(allAttendancePage - 1) * allAttendancePerPage + 1}</span> {t("common.to")}{" "}
                  <span className="font-semibold text-foreground">{Math.min(allAttendancePage * allAttendancePerPage, attendanceData.length)}</span> {t("common.of")}{" "}
                  <span className="font-semibold text-foreground">{attendanceData.length}</span>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={String(allAttendancePerPage)}
                    onChange={(e) => {
                      setAllAttendancePerPage(Number(e.target.value));
                      setAllAttendancePage(1);
                    }}
                    className="h-9 rounded-md border bg-background px-2 text-sm"
                  >
                    <option value="5">{t("common.perPage", { n: 5 })}</option>
                    <option value="10">{t("common.perPage", { n: 10 })}</option>
                    <option value="20">{t("common.perPage", { n: 20 })}</option>
                    <option value="50">{t("common.perPage", { n: 50 })}</option>
                  </select>
                  <Button variant="outline" size="sm" onClick={() => setAllAttendancePage((p) => Math.max(1, p - 1))} disabled={allAttendancePage === 1}>
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="text-sm min-w-[70px] text-center text-muted-foreground">{allAttendancePage}/{totalAllAttendancePages}</span>
                  <Button variant="outline" size="sm" onClick={() => setAllAttendancePage((p) => Math.min(totalAllAttendancePages, p + 1))} disabled={allAttendancePage === totalAllAttendancePages}>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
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
