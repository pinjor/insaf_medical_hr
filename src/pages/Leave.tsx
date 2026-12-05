import { useEffect, useState, useMemo, useRef } from "react";
import { useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Plus, Calendar, CheckCircle, XCircle, Clock, Filter, Loader2, TrendingUp, TrendingDown, CalendarDays, BarChart3, FileText, Mic, MicOff, User, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { SearchInput } from "@/components/ui/search-input";
// Removed Tabs UI, using div sections controlled by sidebar submenu
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useLeaveTypes, useLeaveBalance, useLeaveRequests, useUpdateLeaveRequestStatus } from "@/hooks/useLeave";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useEmployees } from "@/hooks/useEmployees";
import { useRole } from "@/hooks/useRole";
import { LeaveRequestDialog } from "@/components/leave/LeaveRequestDialog";
import { useConfirmDialog } from "@/hooks/useConfirmDialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { formatAppDate } from "@/lib/app-timezone";
import { useTranslation } from "react-i18next";

const Leave = () => {
  const { t } = useTranslation();
  const [leaveRequestDialogOpen, setLeaveRequestDialogOpen] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [historyEmployeeId, setHistoryEmployeeId] = useState<string>("all");
  const [historyEmployeeQuery, setHistoryEmployeeQuery] = useState<string>("");
  // The query actually applied to the list (set on Enter / voice / clear)
  const [appliedHistoryQuery, setAppliedHistoryQuery] = useState<string>("");
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);
  const [showCalendar, setShowCalendar] = useState(false);
  const [requestsPage, setRequestsPage] = useState(1);
  const [requestsPerPage, setRequestsPerPage] = useState(10);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPerPage, setHistoryPerPage] = useState(10);
  const [activeTab, setActiveTab] = useState("overview");
  const { pathname } = useLocation();
  useEffect(() => {
    const seg = pathname.split("/")[2];
    if (seg) setActiveTab(seg);
  }, [pathname]);
  const [processingRequestId, setProcessingRequestId] = useState<string | null>(null);
  const { data: currentEmployee } = useCurrentEmployee();
  const { data: leaveTypes = [] } = useLeaveTypes();
  const { data: employees = [] } = useEmployees();
  const { isAdmin, isManagerOrAdmin } = useRole();
  const {
    data: leaveBalanceData = [],
    isLoading: balanceLoading,
    isError: balanceError,
    error: balanceErrorDetail,
  } = useLeaveBalance(new Date().getFullYear());
  
  // Real data only - no demo fallback
  const leaveBalance = useMemo(() => {
    return leaveBalanceData;
  }, [leaveBalanceData]);
  
  const { data: leaveRequests = [], isLoading } = useLeaveRequests(
    (isAdmin || isManagerOrAdmin) && historyEmployeeId !== "all" ? historyEmployeeId : undefined,
    filterStatus === "all" ? undefined : filterStatus
  );
  const updateRequestStatus = useUpdateLeaveRequestStatus();
  const { confirm, Dialog } = useConfirmDialog();

  const statusConfig = useMemo(
    () => ({
      pending: { label: t("leavePage.statusPending"), color: "bg-warning/10 text-warning", icon: Clock },
      approved: { label: t("leavePage.statusApproved"), color: "bg-success/10 text-success", icon: CheckCircle },
      rejected: { label: t("leavePage.statusRejected"), color: "bg-destructive/10 text-destructive", icon: XCircle },
    }),
    [t]
  );

  const employeeMap = new Map(employees.map(emp => [emp.id, emp]));

  // Filter pending requests that need manager approval
  const pendingApprovals = useMemo(() => {
    if (!isManagerOrAdmin || !currentEmployee) return [];
    // For admins: show all pending requests
    // For managers: show only requests assigned to them
    if (isAdmin) {
      return leaveRequests.filter(req => req.status === "pending");
    } else {
      return leaveRequests.filter(req => 
        req.status === "pending" && req.approver_id === currentEmployee.id
      );
    }
  }, [leaveRequests, isManagerOrAdmin, isAdmin, currentEmployee]);

  // Calculate summary statistics
  const summaryStats = useMemo(() => {
    const totalRemaining = leaveBalance.reduce((sum, balance) => sum + balance.remaining_days, 0);
    const totalTaken = leaveBalance.reduce((sum, balance) => sum + balance.used_days, 0);
    const totalAllocated = leaveBalance.reduce((sum, balance) => sum + balance.total_days, 0);
    
    // Get approved leave requests (taken leaves)
    const approvedRequests = leaveRequests.filter(req => req.status === "approved");
    const totalApprovedDays = approvedRequests.reduce((sum, req) => sum + req.days, 0);
    
    return {
      totalRemaining,
      totalTaken,
      totalAllocated,
      totalApprovedDays,
      approvedRequestsCount: approvedRequests.length,
    };
  }, [leaveBalance, leaveRequests]);

  // Filtered approved history (includes admin/manager name/email query filter)
  const filteredHistoryRequests = useMemo(() => {
    let reqs = leaveRequests.filter((r: any) => r.status === "approved");
    if ((isAdmin || isManagerOrAdmin) && appliedHistoryQuery.trim()) {
      const q = appliedHistoryQuery.trim().toLowerCase();
      reqs = reqs.filter((r: any) => {
        const emp = employeeMap.get(r.employee_id);
        const name = (emp?.full_name || "").toLowerCase();
        const email = (emp?.email || "").toLowerCase();
        return name.includes(q) || email.includes(q);
      });
    }
    return reqs;
  }, [leaveRequests, appliedHistoryQuery, isAdmin, isManagerOrAdmin, employeeMap]);

  const paginatedLeaveRequests = useMemo(() => {
    const start = (requestsPage - 1) * requestsPerPage;
    return leaveRequests.slice(start, start + requestsPerPage);
  }, [leaveRequests, requestsPage, requestsPerPage]);

  const totalRequestsPages = Math.max(1, Math.ceil(leaveRequests.length / requestsPerPage));

  const paginatedHistoryRequests = useMemo(() => {
    const start = (historyPage - 1) * historyPerPage;
    return filteredHistoryRequests.slice(start, start + historyPerPage);
  }, [filteredHistoryRequests, historyPage, historyPerPage]);

  const totalHistoryPages = Math.max(1, Math.ceil(filteredHistoryRequests.length / historyPerPage));

  // Filter employees by query for the dropdown
  const filteredEmployeesForHistory = useMemo(() => {
    const q = historyEmployeeQuery.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter((e: any) => {
      const name = (e.full_name || "").toLowerCase();
      const email = (e.email || "").toLowerCase();
      return name.includes(q) || email.includes(q);
    });
  }, [employees, historyEmployeeQuery]);

  // Voice search (Web Speech API) for employee filter
  const ensureSpeechRecognition = () => {
    const anyWin = window as any;
    const SR = anyWin.SpeechRecognition || anyWin.webkitSpeechRecognition;
    if (!SR) return null;
    if (recognitionRef.current) return recognitionRef.current;
    const rec = new SR();
    rec.lang = "en-US";
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onstart = () => {
      setIsListening(true);
    };
    rec.onresult = (e: any) => {
      try {
        // Prefer the last result (final if available)
        const lastIndex = e.results.length - 1;
        const result = e.results[lastIndex];
        const transcript = (result?.[0]?.transcript || "").trim();
        if (transcript) {
          setHistoryEmployeeQuery(transcript);
          setAppliedHistoryQuery(transcript.trim());
        }
      } finally {
        setIsListening(false);
      }
    };
    rec.onend = () => setIsListening(false);
    rec.onerror = (err: any) => {
      setIsListening(false);
      // Show useful guidance on permission errors
      const name = (err?.error || "").toString();
      if (name === "not-allowed" || name === "permission-denied") {
        toast.error(t("leavePage.micDenied"));
      } else if (name === "no-speech") {
        toast.error(t("leavePage.noSpeech"));
      }
    };
    recognitionRef.current = rec;
    return rec;
  };
  const toggleVoiceSearch = () => {
    const rec = ensureSpeechRecognition();
    if (!rec) {
      toast.error(t("leavePage.voiceNotSupported"));
      return;
    }
    if (isListening) {
      try { rec.stop(); } catch {}
      setIsListening(false);
    } else {
      try {
        // If the recognizer is already in a bad state, reset before starting
        try { rec.abort(); } catch {}
        // Small delay to ensure abort completes
        setTimeout(() => {
          try {
            rec.start();
          } catch (e: any) {
            setIsListening(false);
            toast.error(t("leavePage.voiceStartFailed"));
          }
        }, 150);
      } catch (e: any) {
        setIsListening(false);
        toast.error(t("leavePage.voiceStartFailed"));
      }
    }
  };

  // Stop recognition on unmount
  useEffect(() => {
    return () => {
      try { recognitionRef.current?.abort?.(); } catch {}
      try { recognitionRef.current?.stop?.(); } catch {}
    };
  }, []);

  useEffect(() => {
    setRequestsPage(1);
  }, [filterStatus, leaveRequests.length]);

  useEffect(() => {
    if (requestsPage > totalRequestsPages) setRequestsPage(totalRequestsPages);
  }, [requestsPage, totalRequestsPages]);

  useEffect(() => {
    setHistoryPage(1);
  }, [historyEmployeeId, appliedHistoryQuery, filteredHistoryRequests.length]);

  useEffect(() => {
    if (historyPage > totalHistoryPages) setHistoryPage(totalHistoryPages);
  }, [historyPage, totalHistoryPages]);

  const getPageItems = (current: number, total: number): Array<number | "ellipsis"> => {
    const pages: Array<number | "ellipsis"> = [];
    if (total <= 7) {
      for (let i = 1; i <= total; i++) pages.push(i);
      return pages;
    }
    pages.push(1);
    if (current <= 3) {
      pages.push(2, 3, 4, "ellipsis", total);
    } else if (current >= total - 2) {
      pages.push("ellipsis", total - 3, total - 2, total - 1, total);
    } else {
      pages.push("ellipsis", current - 1, current, current + 1, "ellipsis", total);
    }
    return pages;
  };

  // PDF export helpers for History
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
    if (anyWin.jspdf?.jsPDF?.API?.autoTable) return;
    await new Promise<void>((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js";
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("Failed to load jsPDF-AutoTable"));
      document.head.appendChild(s);
    });
  };
  const handleExportHistoryPdf = async () => {
    try {
      const jsPDF = await loadJsPDF();
      await loadAutoTable();
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const title = t("leavePage.pdfTitle");
      const subtitle = formatAppDate(new Date(), "PPP");
      const rows = filteredHistoryRequests
        .map((r: any, i: number) => {
          const empName = employeeMap.get(r.employee_id)?.full_name || (r as any).employee_name || "-";
          const type = leaveTypes.find((lt: any) => lt.id === r.leave_type_id)?.name || (r as any).leave_type_name || "-";
          const start = r.start_date ? formatAppDate(new Date(r.start_date)) : "-";
          const end = r.end_date ? formatAppDate(new Date(r.end_date)) : "-";
          const days = r.days || r.total_days || "-";
          return [String(i + 1), empName, type, start, end, String(days)];
        });
      doc.setFont("helvetica", "bold");
      doc.setFontSize(16);
      doc.text(title, 300, 40, { align: "center" });
      doc.setFontSize(11);
      doc.setFont("helvetica", "normal");
      doc.text(subtitle, 300, 58, { align: "center" });
      const anyWin = window as any;
      const runAuto = (docObj: any, opts: any) => {
        if (typeof docObj.autoTable === "function") docObj.autoTable(opts);
        else anyWin.jspdf.jsPDF.API.autoTable.call(docObj, opts);
      };
      runAuto(doc, {
        head: [
          [
            t("common.sl"),
            t("common.employee"),
            t("leavePage.pdfColType"),
            t("leavePage.pdfColStart"),
            t("leavePage.pdfColEnd"),
            t("leavePage.pdfColDays"),
          ],
        ],
        body: rows,
        styles: { font: "helvetica", fontSize: 10, cellPadding: 6 },
        headStyles: { fillColor: [241, 245, 249], textColor: [30, 41, 59] },
        margin: { top: 90, right: 28, left: 28, bottom: 40 },
      });
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text(t("attendancePage.pdfFooter"), 28, 820, { align: "left" });
      doc.text(`${t("attendancePage.pdfGenerated")}: ${new Date().toLocaleString()}`, 580, 820, { align: "right" });
      doc.save("leave-history.pdf");
      toast.success(t("leavePage.pdfDownloaded"));
    } catch (e) {
      console.error(e);
      toast.error(t("leavePage.pdfFailed"));
    }
  };

  const handleApprove = async (requestId: string, approverId: string) => {
    console.log("[Leave] handleApprove called", { requestId, approverId });
    setProcessingRequestId(requestId);
    try {
      console.log("[Leave] Calling updateRequestStatus.mutateAsync");
      await updateRequestStatus.mutateAsync({
        id: requestId,
        status: "approved",
        approverId,
      });
      console.log("[Leave] updateRequestStatus.mutateAsync completed successfully");
    } catch (error) {
      // Error handled by mutation
      console.error("[Leave] Error approving leave request:", error);
    } finally {
      setProcessingRequestId(null);
    }
  };

  const handleReject = async (requestId: string, approverId: string, employeeName: string) => {
    confirm(
      t("leavePage.rejectConfirm", { name: employeeName }),
      async () => {
        try {
          await updateRequestStatus.mutateAsync({
            id: requestId,
            status: "rejected",
            approverId,
            rejectionReason: t("leavePage.rejectedByManager"),
          });
        } catch (error) {
          // Error handled by mutation
        }
      },
      {
        title: t("leavePage.rejectTitle"),
        confirmText: t("leavePage.reject"),
        cancelText: t("common.cancel"),
        type: "reject",
        variant: "destructive",
      }
    );
  };

  return (
    <>
      <Dialog />
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6"
      >
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{t("leavePage.title")}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {t("leavePage.subtitle")}
          </p>
        </div>
        <Button 
          className="gradient-primary text-primary-foreground shadow-glow w-full sm:w-auto"
          onClick={() => setLeaveRequestDialogOpen(true)}
        >
          <Plus className="w-4 h-4 mr-2" />
          {t("leavePage.requestLeave")}
        </Button>
      </motion.div>

      {/* Sections controlled by sidebar submenu */}

        {/* Overview Tab */}
        {activeTab === "overview" && (<div className="space-y-6">
          {/* Summary Cards - Smaller */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {/* Total Remaining Leaves */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              whileHover={{ scale: 1.02, y: -2 }}
              className="bg-gradient-to-br from-success/20 via-success/10 to-success/5 rounded-xl p-4 shadow-lg border-2 border-success/30 hover:border-success/50 transition-all duration-300 relative overflow-hidden"
            >
              <div className="flex items-center justify-between mb-3 gap-2">
                <div className="p-2 rounded-lg bg-success/20">
                  <TrendingUp className="w-5 h-5 text-success" />
                </div>
                <Badge className="bg-success/20 text-success text-xs">{t("leavePage.badgeAvailable")}</Badge>
              </div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                {t("leavePage.remainingLeaves")}
              </p>
              <p className="text-2xl sm:text-3xl font-bold text-success mb-1">
                {summaryStats.totalRemaining}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("leavePage.ofTotalDays", { count: summaryStats.totalAllocated })}
              </p>
            </motion.div>

            {/* Total Taken Leaves */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              whileHover={{ scale: 1.02, y: -2 }}
              className="bg-gradient-to-br from-primary/20 via-primary/10 to-primary/5 rounded-xl p-4 shadow-lg border-2 border-primary/30 hover:border-primary/50 transition-all duration-300 relative overflow-hidden"
            >
              <div className="flex items-center justify-between mb-3 gap-2">
                <div className="p-2 rounded-lg bg-primary/20">
                  <TrendingDown className="w-5 h-5 text-primary" />
                </div>
                <Badge className="bg-primary/20 text-primary text-xs">{t("leavePage.badgeUsed")}</Badge>
              </div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                {t("leavePage.takenLeaves")}
              </p>
              <p className="text-2xl sm:text-3xl font-bold text-primary mb-1">
                {summaryStats.totalTaken}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("leavePage.approvedRequestsCount", { count: summaryStats.approvedRequestsCount })}
              </p>
            </motion.div>

            {/* Leave Requests Summary */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              whileHover={{ scale: 1.02, y: -2 }}
              className="bg-gradient-to-br from-info/20 via-info/10 to-info/5 rounded-xl p-4 shadow-lg border-2 border-info/30 hover:border-info/50 transition-all duration-300 relative overflow-hidden"
            >
              <div className="flex items-center justify-between mb-3 gap-2">
                <div className="p-2 rounded-lg bg-info/20">
                  <CalendarDays className="w-5 h-5 text-info" />
                </div>
                <Badge className="bg-info/20 text-info text-xs">{t("leavePage.badgeRequests")}</Badge>
              </div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                {t("leavePage.totalRequests")}
              </p>
              <p className="text-2xl sm:text-3xl font-bold text-info mb-1">
                {leaveRequests.length}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("leavePage.pendingCount", { count: leaveRequests.filter(r => r.status === "pending").length })}
              </p>
            </motion.div>
          </div>
        </div>)}

        {/* Balance Tab */}
        {activeTab === "balance" && (<div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
                <CalendarDays className="w-5 h-5 text-primary" />
                {t("leavePage.balanceTitle")}
              </h3>
              <p className="text-sm text-muted-foreground mt-1">
                {t("leavePage.balanceSubtitle", { year: new Date().getFullYear() })}
              </p>
            </div>
          </div>
          {balanceLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : balanceError ? (
            <div className="bg-destructive/10 rounded-xl p-8 text-center border-2 border-dashed border-destructive/30">
              <p className="text-destructive font-medium">{t("leavePage.balanceLoadError")}</p>
              <p className="text-sm text-muted-foreground mt-2 break-words">
                {(balanceErrorDetail as Error)?.message || ""}
              </p>
            </div>
          ) : leaveBalance.length === 0 ? (
            <div className="bg-muted/30 rounded-xl p-8 text-center border-2 border-dashed border-border">
              <CalendarDays className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground">{t("leavePage.noBalances")}</p>
              <p className="text-sm text-muted-foreground mt-1">{t("leavePage.contactHr")}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {leaveBalance.map((balance, index) => {
                const leaveType = leaveTypes.find(lt => lt.id === balance.leave_type_id);
                const displayName =
                  balance.leave_type_name ||
                  leaveType?.name ||
                  t("leavePage.leaveTypeFallback");
                
                const usagePercentage =
                  balance.total_days > 0 ? (balance.used_days / balance.total_days) * 100 : 0;
                
                const getLeaveTypeColor = (name: string) => {
                  if (name.includes('Annual') || name.includes('Vacation')) {
                    return {
                      bg: 'from-blue-500/20 via-blue-500/10 to-blue-500/5',
                      border: 'border-blue-500/30 hover:border-blue-500/50',
                      icon: 'text-blue-500',
                      iconBg: 'bg-blue-500/20',
                      remaining: 'text-blue-600',
                      taken: 'text-blue-500',
                    };
                  } else if (name.includes('Sick')) {
                    return {
                      bg: 'from-red-500/20 via-red-500/10 to-red-500/5',
                      border: 'border-red-500/30 hover:border-red-500/50',
                      icon: 'text-red-500',
                      iconBg: 'bg-red-500/20',
                      remaining: 'text-red-600',
                      taken: 'text-red-500',
                    };
                  } else if (name.includes('Casual') || name.includes('Personal')) {
                    return {
                      bg: 'from-purple-500/20 via-purple-500/10 to-purple-500/5',
                      border: 'border-purple-500/30 hover:border-purple-500/50',
                      icon: 'text-purple-500',
                      iconBg: 'bg-purple-500/20',
                      remaining: 'text-purple-600',
                      taken: 'text-purple-500',
                    };
                  } else {
                    return {
                      bg: 'from-primary/20 via-primary/10 to-primary/5',
                      border: 'border-primary/30 hover:border-primary/50',
                      icon: 'text-primary',
                      iconBg: 'bg-primary/20',
                      remaining: 'text-success',
                      taken: 'text-primary',
                    };
                  }
                };
                
                const colors = getLeaveTypeColor(displayName);
                
                return (
                  <motion.div
                    key={balance.leave_type_id}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: index * 0.05 }}
                    whileHover={{ scale: 1.02, y: -2 }}
                    className={cn(
                      "bg-gradient-to-br rounded-xl p-3 sm:p-4 shadow-lg border-2 transition-all duration-300 min-w-0",
                      colors.bg,
                      colors.border
                    )}
                  >
                    <div className="flex items-center gap-2 mb-3 min-w-0">
                      <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", colors.iconBg)}>
                        <CalendarDays className={cn("w-4 h-4", colors.icon)} />
                      </div>
                      <p className="text-sm font-semibold text-foreground break-words">{displayName}</p>
                    </div>
                    
                    <div className="mb-3">
                      <div className="flex items-baseline gap-1 mb-1">
                        <span className={cn("text-2xl sm:text-3xl font-bold", colors.remaining)}>
                          {balance.remaining_days}
                        </span>
                        <span className="text-xs text-muted-foreground">{t("leavePage.daysShort")}</span>
                      </div>
                      <p className="text-xs font-medium text-success/80 uppercase tracking-wide">
                        {t("leavePage.remaining")}
                      </p>
                    </div>

                    <div className="mb-3 pb-3 border-b border-border/30">
                      <div className="flex items-center justify-between">
                        <p className="text-xs text-muted-foreground">{t("leavePage.taken")}</p>
                        <span className={cn("text-lg font-bold", colors.taken)}>
                          {balance.used_days}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2 min-w-0">
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>{t("leavePage.usage")}</span>
                        <span className="font-semibold">{usagePercentage.toFixed(0)}%</span>
                      </div>
                      <Progress value={usagePercentage} className="h-1.5" />
                      <p className="text-xs text-muted-foreground text-center break-words">
                        {t("leavePage.totalDaysInCard", { count: balance.total_days })}
                      </p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>)}

        {/* Requests Tab */}
        {activeTab === "requests" && (<div className="space-y-4">
          {/* Pending Approvals Alert for Managers */}
          {isManagerOrAdmin && pendingApprovals.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-xl border border-warning/30 bg-warning/[0.07] px-4 py-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-warning/20 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-warning" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-semibold text-foreground">
                      {t("leavePage.pendingApprovals", { count: pendingApprovals.length })}
                    </h4>
                    <p className="text-sm text-muted-foreground break-words">
                      {t("leavePage.pendingApprovalsDesc")}
                    </p>
                  </div>
                </div>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => setFilterStatus("pending")}
                  className="w-full sm:w-auto"
                >
                  {t("leavePage.reviewNow")}
                </Button>
              </div>
            </motion.div>
          )}

          <div className="surface overflow-hidden">
            <div className="surface-header">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-foreground">
                  {isManagerOrAdmin ? t("leavePage.teamRequestsTitle") : t("leavePage.myRequestsTitle")}
                </h3>
                <p className="text-sm text-muted-foreground mt-1 break-words">
                  {isManagerOrAdmin 
                    ? t("leavePage.teamRequestsDesc")
                    : t("leavePage.myRequestsDesc")}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full sm:w-auto">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className="w-full sm:w-auto">
                      <Filter className="w-4 h-4 mr-2" />
                      {t("leavePage.filter")}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[calc(100vw-3rem)] sm:w-56">
                    <div className="space-y-2">
                      <p className="text-sm font-medium">{t("leavePage.filterByStatus")}</p>
                      <div className="space-y-1">
                        <Button
                          variant={filterStatus === "all" ? "default" : "ghost"}
                          size="sm"
                          className="w-full justify-start"
                          onClick={() => setFilterStatus("all")}
                        >
                          {t("common.all")}
                        </Button>
                        <Button
                          variant={filterStatus === "pending" ? "default" : "ghost"}
                          size="sm"
                          className="w-full justify-start"
                          onClick={() => setFilterStatus("pending")}
                        >
                          {t("leavePage.statusPending")}
                        </Button>
                        <Button
                          variant={filterStatus === "approved" ? "default" : "ghost"}
                          size="sm"
                          className="w-full justify-start"
                          onClick={() => setFilterStatus("approved")}
                        >
                          {t("leavePage.statusApproved")}
                        </Button>
                        <Button
                          variant={filterStatus === "rejected" ? "default" : "ghost"}
                          size="sm"
                          className="w-full justify-start"
                          onClick={() => setFilterStatus("rejected")}
                        >
                          {t("leavePage.statusRejected")}
                        </Button>
                      </div>
                    </div>
                  </PopoverContent>
                </Popover>
                <Popover open={showCalendar} onOpenChange={setShowCalendar}>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className="w-full sm:w-auto">
                      <Calendar className="w-4 h-4 mr-2" />
                      {t("leavePage.calendar")}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[calc(100vw-3rem)] sm:w-auto p-0" align="end">
                    <CalendarComponent
                      mode="single"
                      className="rounded-md border"
                      modifiers={{
                        hasLeave: (date) => {
                          return leaveRequests.some(req => {
                            const start = new Date(req.start_date);
                            const end = new Date(req.end_date);
                            return date >= start && date <= end;
                          });
                        }
                      }}
                      modifiersClassNames={{
                        hasLeave: "bg-primary/10"
                      }}
                    />
                  </PopoverContent>
                </Popover>
              </div>
              </div>
            </div>

            <div className="divide-y divide-border/60">
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
              ) : leaveRequests.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  {t("leavePage.noRequestsFound")}
                </div>
              ) : (
                paginatedLeaveRequests.map((request, index) => {
                  const employee = employeeMap.get(request.employee_id);
                  const leaveType = leaveTypes.find(lt => lt.id === request.leave_type_id);
                  const status = statusConfig[request.status as keyof typeof statusConfig];
                  const StatusIcon = status.icon;
                  
                  // Use employee_name from request (from backend join) or fallback to employee map
                  const employeeName = request.employee_name || employee?.full_name || t("common.unknown");
                  const avatarUrl = (employee?.avatar && typeof employee?.avatar === "string" && employee.avatar.trim())
                    ? employee.avatar
                    : null;
                  const avatarInitials = employeeName
                    .split(" ")
                    .map(n => n[0])
                    .join("")
                    .toUpperCase()
                    .slice(0, 2) || "U";

                  const canAct =
                    request.status === "pending" &&
                    isManagerOrAdmin &&
                    !!currentEmployee?.id &&
                    (isAdmin || (request.approver_id && request.approver_id === currentEmployee.id));
                  const leaveTypeName = request.leave_type_name || leaveType?.name || t("leavePage.leaveTypeFallback");

                  return (
                    <motion.div
                      key={request.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: Math.min(index, 10) * 0.02 }}
                      className="flex flex-col gap-2 px-4 py-2.5 transition-colors hover:bg-accent/40 lg:flex-row lg:items-center lg:gap-4"
                    >
                      {/* Who */}
                      <div className="flex min-w-0 items-center gap-3 lg:w-[30%]">
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt={employeeName}
                            className="h-8 w-8 shrink-0 rounded-full object-cover"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.display = "none";
                            }}
                          />
                        ) : (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                            {avatarInitials}
                          </div>
                        )}
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="truncate text-sm font-semibold text-foreground" title={employeeName}>
                            {employeeName || t("leavePage.unknownEmployee")}
                          </span>
                          <Badge
                            variant="outline"
                            className={cn(
                              "shrink-0 border-transparent",
                              leaveTypeName.includes("Annual") && "bg-primary/10 text-primary",
                              leaveTypeName.includes("Sick") && "bg-destructive/10 text-destructive",
                              (leaveTypeName.includes("Casual") || leaveTypeName.includes("Personal")) && "bg-violet-500/10 text-violet-700",
                              !/(Annual|Sick|Casual|Personal)/.test(leaveTypeName) && "bg-muted text-muted-foreground"
                            )}
                          >
                            {leaveTypeName}
                          </Badge>
                        </div>
                      </div>

                      {/* When */}
                      <div className="flex shrink-0 items-center gap-2 text-sm lg:w-[24%]">
                        <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="font-medium tabular-nums text-foreground">
                          {formatAppDate(new Date(request.start_date), "MMM d")} – {formatAppDate(new Date(request.end_date), "MMM d, yyyy")}
                        </span>
                        <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                          {t("leavePage.dayCount", { count: request.days })}
                        </span>
                      </div>

                      {/* Why */}
                      <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground" title={request.reason || ""}>
                        {request.reason || "—"}
                      </p>

                      {/* Status + actions */}
                      <div className="flex shrink-0 items-center gap-2 lg:justify-end">
                        <Badge
                          variant="outline"
                          className={cn(
                            "gap-1 border",
                            request.status === "approved" && "border-success/25 bg-success/10 text-success",
                            request.status === "pending" && "border-warning/30 bg-warning/10 text-amber-700",
                            request.status === "rejected" && "border-destructive/25 bg-destructive/10 text-destructive"
                          )}
                        >
                          <StatusIcon className="h-3 w-3" />
                          {status.label}
                        </Badge>
                        {canAct && (
                          <>
                            <Button
                              size="sm"
                              type="button"
                              variant="success"
                              className="h-7 px-2.5 text-xs"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                if (!currentEmployee?.id) {
                                  toast.error(t("leavePage.cannotApprove"));
                                  return;
                                }
                                handleApprove(request.id, currentEmployee.id);
                              }}
                              disabled={processingRequestId === request.id || !currentEmployee?.id}
                            >
                              <CheckCircle className="h-3.5 w-3.5" />
                              {t("leavePage.approve")}
                            </Button>
                            <Button
                              size="sm"
                              type="button"
                              variant="outline"
                              className="h-7 px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30"
                              onClick={() => handleReject(request.id, currentEmployee!.id, employeeName)}
                              disabled={processingRequestId === request.id}
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              {t("leavePage.reject")}
                            </Button>
                          </>
                        )}
                      </div>
                    </motion.div>
                  );
                })
              )}
            </div>
            {leaveRequests.length > 0 && (
              <div className="p-4 border-t border-border/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="text-sm text-muted-foreground">
                  {t("common.showing")}{" "}
                  <span className="font-semibold text-foreground">{(requestsPage - 1) * requestsPerPage + 1}</span> {t("common.to")}{" "}
                  <span className="font-semibold text-foreground">{Math.min(requestsPage * requestsPerPage, leaveRequests.length)}</span> {t("common.of")}{" "}
                  <span className="font-semibold text-foreground">{leaveRequests.length}</span>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={String(requestsPerPage)}
                    onChange={(e) => {
                      setRequestsPerPage(Number(e.target.value));
                      setRequestsPage(1);
                    }}
                    className="h-9 rounded-md border bg-background px-2 text-sm"
                  >
                    <option value="5">{t("common.perPage", { n: 5 })}</option>
                    <option value="10">{t("common.perPage", { n: 10 })}</option>
                    <option value="20">{t("common.perPage", { n: 20 })}</option>
                    <option value="50">{t("common.perPage", { n: 50 })}</option>
                  </select>
                  <Button variant="outline" size="sm" className="gap-1" onClick={() => setRequestsPage((p) => Math.max(1, p - 1))} disabled={requestsPage === 1}>
                    <ChevronLeft className="w-4 h-4" />
                    <span className="hidden sm:inline">{t("common.previous")}</span>
                  </Button>
                  <div className="flex items-center gap-1">
                    {getPageItems(requestsPage, totalRequestsPages).map((page, index) =>
                      page === "ellipsis" ? (
                        <span key={`req-ellipsis-${index}`} className="flex h-9 w-9 items-center justify-center text-muted-foreground">...</span>
                      ) : (
                        <Button
                          key={`req-page-${page}`}
                          variant={requestsPage === page ? "default" : "outline"}
                          size="sm"
                          className="min-w-[2.5rem]"
                          onClick={() => setRequestsPage(page)}
                        >
                          {page}
                        </Button>
                      )
                    )}
                  </div>
                  <Button variant="outline" size="sm" className="gap-1" onClick={() => setRequestsPage((p) => Math.min(totalRequestsPages, p + 1))} disabled={requestsPage === totalRequestsPages}>
                    <span className="hidden sm:inline">{t("common.next")}</span>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>)}

        {/* History Tab */}
        {activeTab === "history" && (<div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-3 items-start">
            {(isAdmin || isManagerOrAdmin) && (
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] xl:grid-cols-[1fr_auto_auto] gap-2 w-full">
                <SearchInput
                  placeholder={t("leavePage.searchEmployeePlaceholder")}
                  value={historyEmployeeQuery}
                  onChange={setHistoryEmployeeQuery}
                  onSearch={setAppliedHistoryQuery}
                  voice={{
                    listening: isListening,
                    onToggle: toggleVoiceSearch,
                    title: isListening ? t("leavePage.voiceStop") : t("leavePage.voiceSearch"),
                  }}
                />
                <select
                  className="h-9 rounded-lg border border-input bg-card px-3 text-sm shadow-sm w-full sm:w-auto hover:border-primary/30 focus:outline-none focus:border-primary/60 focus:ring-[3px] focus:ring-ring/15"
                  value={historyEmployeeId}
                  onChange={(e) => setHistoryEmployeeId(e.target.value)}
                  title={t("leavePage.filterByEmployee")}
                >
                  <option value="all">{t("common.all")}</option>
                  {filteredEmployeesForHistory.map((e: any) => (
                    <option key={e.id} value={e.id}>{e.full_name}</option>
                  ))}
                </select>
              </div>
            )}
            <Button variant="default" className="gradient-primary text-primary-foreground w-full lg:w-auto" onClick={handleExportHistoryPdf} title={t("leavePage.exportHistoryPdf")}>
              <FileText className="w-4 h-4 mr-2" /> {t("leavePage.exportPdf")}
            </Button>
          </div>
          {filteredHistoryRequests.length === 0 ? (
            <div className="bg-muted/30 rounded-xl p-8 text-center border-2 border-dashed border-border">
              <CheckCircle className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground">{t("leavePage.noApprovedHistory")}</p>
            </div>
          ) : (
            <div className="surface overflow-hidden">
              <div className="surface-header">
                <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-success" />
                  {t("leavePage.takenLeavesHistory")}
                </h3>
                <p className="text-sm text-muted-foreground mt-1 break-words">
                  {t("leavePage.approvedRequestsSubtitle", { count: summaryStats.approvedRequestsCount })}
                </p>
              </div>
              <div className="divide-y divide-border/60">
                {paginatedHistoryRequests
                  .map((request, index) => {
                    const employee = employeeMap.get(request.employee_id);
                    const leaveType = leaveTypes.find(lt => lt.id === request.leave_type_id);
                    
                    return (
                      <motion.div
                        key={request.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: Math.min(index, 10) * 0.02 }}
                        className="flex flex-col gap-1.5 px-4 py-2.5 transition-colors hover:bg-accent/40 lg:flex-row lg:items-center lg:gap-4"
                      >
                        <div className="flex min-w-0 items-center gap-2.5 lg:w-[34%]">
                          <CheckCircle className="h-4 w-4 shrink-0 text-success" />
                          <span className="truncate text-sm font-semibold text-foreground">
                            {(isAdmin || isManagerOrAdmin) && employee?.full_name ? `${employee.full_name} · ` : ""}
                            {leaveType?.name || t("leavePage.leaveTypeFallback")}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2 text-sm lg:w-[26%]">
                          <span className="tabular-nums text-foreground">
                            {formatAppDate(new Date(request.start_date), "MMM d")} – {formatAppDate(new Date(request.end_date), "MMM d, yyyy")}
                          </span>
                          <span className="rounded-md bg-success/10 px-1.5 py-0.5 text-[11px] font-semibold text-success">
                            {t("leavePage.dayCount", { count: request.days })}
                          </span>
                        </div>
                        <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground" title={request.reason || ""}>
                          {request.reason || "—"}
                        </p>
                        <p className="shrink-0 text-xs text-muted-foreground lg:text-right">
                          {t("leavePage.approvedOn")}{" "}
                          <span className="font-medium text-foreground">{formatAppDate(new Date(request.updated_at), "MMM d, yyyy")}</span>
                        </p>
                      </motion.div>
                    );
                  })}
              </div>
              <div className="p-4 sm:p-5 border-t border-border/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="text-sm text-muted-foreground">
                  {t("common.showing")}{" "}
                  <span className="font-semibold text-foreground">{(historyPage - 1) * historyPerPage + 1}</span> {t("common.to")}{" "}
                  <span className="font-semibold text-foreground">{Math.min(historyPage * historyPerPage, filteredHistoryRequests.length)}</span> {t("common.of")}{" "}
                  <span className="font-semibold text-foreground">{filteredHistoryRequests.length}</span>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={String(historyPerPage)}
                    onChange={(e) => {
                      setHistoryPerPage(Number(e.target.value));
                      setHistoryPage(1);
                    }}
                    className="h-9 rounded-md border bg-background px-2 text-sm"
                  >
                    <option value="5">{t("common.perPage", { n: 5 })}</option>
                    <option value="10">{t("common.perPage", { n: 10 })}</option>
                    <option value="20">{t("common.perPage", { n: 20 })}</option>
                    <option value="50">{t("common.perPage", { n: 50 })}</option>
                  </select>
                  <Button variant="outline" size="sm" className="gap-1" onClick={() => setHistoryPage((p) => Math.max(1, p - 1))} disabled={historyPage === 1}>
                    <ChevronLeft className="w-4 h-4" />
                    <span className="hidden sm:inline">{t("common.previous")}</span>
                  </Button>
                  <div className="flex items-center gap-1">
                    {getPageItems(historyPage, totalHistoryPages).map((page, index) =>
                      page === "ellipsis" ? (
                        <span key={`his-ellipsis-${index}`} className="flex h-9 w-9 items-center justify-center text-muted-foreground">...</span>
                      ) : (
                        <Button
                          key={`his-page-${page}`}
                          variant={historyPage === page ? "default" : "outline"}
                          size="sm"
                          className="min-w-[2.5rem]"
                          onClick={() => setHistoryPage(page)}
                        >
                          {page}
                        </Button>
                      )
                    )}
                  </div>
                  <Button variant="outline" size="sm" className="gap-1" onClick={() => setHistoryPage((p) => Math.min(totalHistoryPages, p + 1))} disabled={historyPage === totalHistoryPages}>
                    <span className="hidden sm:inline">{t("common.next")}</span>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>)}

      {/* Leave Request Dialog */}
      <LeaveRequestDialog open={leaveRequestDialogOpen} onOpenChange={setLeaveRequestDialogOpen} />
    </>
  );
};

export default Leave;
