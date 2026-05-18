import { useEffect, useState, useMemo, useRef } from "react";
import { useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Plus, Calendar, CheckCircle, XCircle, Clock, Filter, Loader2, TrendingUp, TrendingDown, CalendarDays, BarChart3, FileText, Mic, MicOff, User, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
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
    if ((isAdmin || isManagerOrAdmin) && historyEmployeeQuery.trim()) {
      const q = historyEmployeeQuery.trim().toLowerCase();
      reqs = reqs.filter((r: any) => {
        const emp = employeeMap.get(r.employee_id);
        const name = (emp?.full_name || "").toLowerCase();
        const email = (emp?.email || "").toLowerCase();
        return name.includes(q) || email.includes(q);
      });
    }
    return reqs;
  }, [leaveRequests, historyEmployeeQuery, isAdmin, isManagerOrAdmin, employeeMap]);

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
        if (transcript) setHistoryEmployeeQuery(transcript);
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
  }, [historyEmployeeId, historyEmployeeQuery, filteredHistoryRequests.length]);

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
          <h1 className="text-2xl font-bold text-foreground">{t("leavePage.title")}</h1>
          <p className="text-muted-foreground mt-1">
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
              <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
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
              className="bg-gradient-to-r from-warning/20 via-warning/10 to-transparent border-2 border-warning/30 rounded-xl p-4 shadow-lg"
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
                  className="gradient-primary text-primary-foreground shadow-glow w-full sm:w-auto"
                >
                  {t("leavePage.reviewNow")}
                </Button>
              </div>
            </motion.div>
          )}

          <div className="bg-gradient-to-br from-card via-card to-card/50 rounded-xl shadow-lg border-2 border-border/50 overflow-hidden">
            <div className="p-4 border-b border-border/50 bg-gradient-to-r from-primary/5 to-transparent">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-foreground">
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
                    <Button variant="ghost" size="sm" className="w-full sm:w-auto">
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
                    <Button variant="ghost" size="sm" className="w-full sm:w-auto">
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

            <div className="divide-y divide-border">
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

                  return (
                    <motion.div
                      key={request.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="p-4 hover:bg-muted/50 transition-colors border-b border-border/50 bg-card"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4 w-full">
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                          {avatarUrl ? (
                            <img
                              src={avatarUrl}
                              alt={employeeName}
                              className="w-10 h-10 sm:w-12 sm:h-12 rounded-full object-cover flex-shrink-0 min-w-10 min-h-10 sm:min-w-12 sm:min-h-12"
                              onError={(e) => {
                                const target = e.currentTarget as HTMLImageElement;
                                target.style.display = 'none';
                              }}
                            />
                          ) : (
                            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-primary/10 flex items-center justify-center text-sm font-semibold text-primary flex-shrink-0" style={{ minWidth: '40px', minHeight: '40px' }}>
                              {avatarInitials}
                            </div>
                          )}
                          <div className="flex-1 min-w-0" style={{ flex: '1 1 auto', overflow: 'visible' }}>
                            <div className="flex items-start gap-2 mb-2 flex-wrap">
                              <h4 className="font-semibold text-base break-words" style={{ fontSize: '16px', fontWeight: '600', color: '#1a1a1a', lineHeight: '1.5', marginBottom: '4px' }}>
                                {employeeName || t("leavePage.unknownEmployee")}
                              </h4>
                              <Badge 
                                variant="secondary" 
                                className={cn(
                                  "text-xs font-semibold border-2 shadow-sm flex-shrink-0",
                                  leaveType?.name?.includes('Annual') && "bg-blue-100 text-blue-700 border-blue-300 hover:bg-blue-200",
                                  leaveType?.name?.includes('Sick') && "bg-red-100 text-red-700 border-red-300 hover:bg-red-200",
                                  leaveType?.name?.includes('Casual') && "bg-purple-100 text-purple-700 border-purple-300 hover:bg-purple-200",
                                  leaveType?.name?.includes('Personal') && "bg-purple-100 text-purple-700 border-purple-300 hover:bg-purple-200"
                                )}
                                style={{ display: 'inline-block' }}
                              >
                                {request.leave_type_name || leaveType?.name || t("leavePage.leaveTypeFallback")}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-2 text-sm mb-1 flex-wrap min-w-0" style={{ fontSize: '14px', color: '#718096' }}>
                              <span className="font-medium" style={{ color: '#2d3748', fontWeight: '500' }}>
                                {formatAppDate(new Date(request.start_date), "MMM d, yyyy")} - {formatAppDate(new Date(request.end_date), "MMM d, yyyy")}
                              </span>
                              <span style={{ color: '#718096' }}>•</span>
                              <span style={{ color: '#718096' }}>
                                {t("leavePage.dayCount", { count: request.days })}
                              </span>
                            </div>
                            {request.reason && (
                              <p className="text-sm break-words" style={{ fontSize: '13px', color: '#718096', lineHeight: '1.5' }}>
                                {request.reason}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Right Side: Status and Actions */}
                        <div className="flex flex-col sm:items-end gap-2 sm:flex-shrink-0 w-full sm:w-auto sm:min-w-[120px]">
                          {/* Status Badge */}
                          <Badge 
                            className={cn(
                              "gap-1.5 text-xs font-bold px-3 py-1.5 border-2 shadow-md transition-all duration-200",
                              request.status === "approved" && "bg-gradient-to-r from-green-500 to-green-600 text-white border-green-400 hover:from-green-600 hover:to-green-700 shadow-green-500/50",
                              request.status === "pending" && "bg-gradient-to-r from-yellow-500 to-yellow-600 text-white border-yellow-400 hover:from-yellow-600 hover:to-yellow-700 shadow-yellow-500/50 animate-pulse",
                              request.status === "rejected" && "bg-gradient-to-r from-red-500 to-red-600 text-white border-red-400 hover:from-red-600 hover:to-red-700 shadow-red-500/50"
                            )}
                            style={{ alignSelf: "flex-start" }}
                          >
                            <StatusIcon className="w-3.5 h-3.5" />
                            {status.label}
                          </Badge>
                          
                          {/* Action Buttons - Show for pending requests assigned to current manager/admin, or all pending for admins */}
                      {request.status === "pending" && isManagerOrAdmin && currentEmployee?.id && (
                        (isAdmin || (request.approver_id && request.approver_id === currentEmployee.id)) && (
                          <div className="flex flex-col sm:flex-row gap-2 mt-1 w-full sm:w-auto">
                            <Button 
                              size="sm" 
                              type="button"
                              className={cn(
                                "h-7 text-xs font-bold px-3 shadow-lg transition-all duration-200",
                                "bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700",
                                "text-white border-2 border-green-400 hover:border-green-500",
                                "hover:scale-105 active:scale-95",
                                "h-8 sm:h-7 w-full sm:w-auto"
                              )}
                              onClick={(e) => {
                                console.log("[Leave] Approve button clicked", { 
                                  requestId: request.id, 
                                  employeeId: currentEmployee?.id,
                                  currentEmployee: currentEmployee,
                                  isAdmin,
                                  approverId: request.approver_id
                                });
                                if (!currentEmployee?.id) {
                                  console.error("[Leave] Cannot approve: currentEmployee.id is missing");
                                  toast.error(t("leavePage.cannotApprove"));
                                  return;
                                }
                                e.preventDefault();
                                e.stopPropagation();
                                handleApprove(request.id, currentEmployee.id);
                              }}
                              disabled={processingRequestId === request.id || !currentEmployee?.id}
                            >
                              <CheckCircle className="w-3.5 h-3.5 mr-1" />
                              {t("leavePage.approve")}
                            </Button>
                            <Button 
                              size="sm" 
                              className={cn(
                                "h-7 text-xs font-bold px-3 shadow-lg transition-all duration-200",
                                "bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700",
                                "text-white border-2 border-red-400 hover:border-red-500",
                                "hover:scale-105 active:scale-95",
                                "h-8 sm:h-7 w-full sm:w-auto"
                              )}
                              onClick={() => handleReject(request.id, currentEmployee.id, employeeName)}
                              disabled={processingRequestId === request.id}
                            >
                              <XCircle className="w-3.5 h-3.5 mr-1" />
                              {t("leavePage.reject")}
                            </Button>
                          </div>
                        )
                      )}
                        </div>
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
                <div className="relative w-full">
                  <Input
                    placeholder={t("leavePage.searchEmployeePlaceholder")}
                    value={historyEmployeeQuery}
                    onChange={(e) => setHistoryEmployeeQuery(e.target.value)}
                    className="w-full pr-20 rounded-xl border-2"
                  />
                  <User className="w-4 h-4 text-muted-foreground absolute right-12 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Button
                    type="button"
                    variant={isListening ? "destructive" : "ghost"}
                    size="icon"
                    className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8"
                    onClick={toggleVoiceSearch}
                    title={isListening ? t("leavePage.voiceStop") : t("leavePage.voiceSearch")}
                  >
                    {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </Button>
                </div>
                <select
                  className="h-9 rounded-xl border-2 border-primary/40 bg-primary/5 px-3 text-sm font-medium w-full sm:w-auto"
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
            <div className="bg-gradient-to-br from-card via-card to-card/50 rounded-xl shadow-lg border-2 border-border/50 overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-border/50 bg-gradient-to-r from-success/5 to-transparent">
                <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-success" />
                  {t("leavePage.takenLeavesHistory")}
                </h3>
                <p className="text-sm text-muted-foreground mt-1 break-words">
                  {t("leavePage.approvedRequestsSubtitle", { count: summaryStats.approvedRequestsCount })}
                </p>
              </div>
              <div className="divide-y divide-border/50">
                {paginatedHistoryRequests
                  .map((request, index) => {
                    const employee = employeeMap.get(request.employee_id);
                    const leaveType = leaveTypes.find(lt => lt.id === request.leave_type_id);
                    
                    return (
                      <motion.div
                        key={request.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.05 }}
                        className="p-4 sm:p-5 hover:bg-muted/30 transition-colors"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                          <div className="flex items-start gap-3 flex-1 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-success/20 flex items-center justify-center flex-shrink-0">
                              <CheckCircle className="w-4 h-4 text-success" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1 flex-wrap">
                                <h4 className="font-semibold text-foreground text-sm break-words">
                                  {(isAdmin || isManagerOrAdmin) && (employee?.full_name ? `${employee.full_name} • ` : "")}
                                  {leaveType?.name || t("leavePage.leaveTypeFallback")}
                                </h4>
                                <Badge className="bg-success/10 text-success hover:bg-success/20 text-xs whitespace-nowrap">
                                  {t("leavePage.dayCount", { count: request.days })}
                                </Badge>
                              </div>
                              <p className="text-xs text-muted-foreground mb-1 break-words">
                                {formatAppDate(new Date(request.start_date), "MMM d, yyyy")} - {formatAppDate(new Date(request.end_date), "MMM d, yyyy")}
                              </p>
                              {request.reason && (
                                <p className="text-xs text-muted-foreground italic break-words">
                                  "{request.reason}"
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="text-left sm:text-right sm:pl-4">
                            <p className="text-xs text-muted-foreground">{t("leavePage.approvedOn")}</p>
                            <p className="text-sm font-medium text-foreground whitespace-nowrap">
                              {formatAppDate(new Date(request.updated_at), "MMM d, yyyy")}
                            </p>
                          </div>
                        </div>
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
