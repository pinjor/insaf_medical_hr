import { useState, useMemo, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { Plus, Receipt, TrendingUp, Clock, CheckCircle, XCircle, FileText, Loader2, BarChart3, List, FolderOpen, Download, Filter } from "lucide-react";
import { TakaIcon } from "@/components/icons/TakaIcon";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useExpenseCategories, useExpenses, useUpdateExpenseStatus } from "@/hooks/useExpenses";
import { useEmployees } from "@/hooks/useEmployees";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useAuth } from "@/contexts/AuthContext";
import { useRole } from "@/hooks/useRole";
import { useConfirmDialog } from "@/hooks/useConfirmDialog";
import { Employee } from "@/services/employees";
import { Expense } from "@/services/expenses";
import { ExpenseClaimDialog } from "@/components/expenses/ExpenseClaimDialog";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { employeeService } from "@/services/employees";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { format } from "date-fns";
import { formatAppDate } from "@/lib/app-timezone";

const Expenses = () => {
  const { t } = useTranslation();
  const [expenseDialogOpen, setExpenseDialogOpen] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  // Default to "my" tab for employees without subordinates
  const [activeTab, setActiveTab] = useState("my");
  const { user } = useAuth();
  const { data: currentEmployee } = useCurrentEmployee();
  const { data: categories = [] } = useExpenseCategories();
  const { data: expenses = [], isLoading } = useExpenses(undefined, filterStatus === "all" ? undefined : filterStatus);
  // Fetch my expenses - MUST pass employeeId to filter to current user's expenses
  // For employees: backend auto-filters if no employeeId, but we pass it for consistency
  // For admins/managers: MUST pass employeeId to see only their own (otherwise they see all)
  const { data: myExpensesData = [], isLoading: myExpensesLoading, error: myExpensesError } = useExpenses(
    currentEmployee?.id, 
    undefined,
    { enabled: !!currentEmployee?.id } // Only fetch when we have the employee ID
  );
  const { data: employees = [] } = useEmployees();
  const updateExpenseStatus = useUpdateExpenseStatus();
  const { confirm, Dialog } = useConfirmDialog();
  const { isAdmin, isManagerOrAdmin, hasPermission } = useRole();
  const queryClient = useQueryClient();

  const statusConfig = useMemo(
    () => ({
      pending: { label: t("expensesPage.statusPending"), color: "bg-warning/10 text-warning", icon: Clock },
      approved: { label: t("expensesPage.statusApproved"), color: "bg-success/10 text-success", icon: CheckCircle },
      rejected: { label: t("expensesPage.statusRejected"), color: "bg-destructive/10 text-destructive", icon: XCircle },
      paid: { label: t("expensesPage.statusPaid"), color: "bg-info/10 text-info", icon: CheckCircle },
    }),
    [t]
  );

  // Get subordinates for managers/admins only - to determine if they can see "All Expenses"
  const { data: subordinates = [] } = useQuery<Employee[]>({
    queryKey: ["subordinates", currentEmployee?.id],
    queryFn: () => {
      if (!currentEmployee?.id) return [];
      return employeeService.getReports(currentEmployee.id);
    },
    enabled: !!currentEmployee?.id && (isAdmin || isManagerOrAdmin),
    retry: false,
  });

  // Determine if user should see "All Expenses" tab
  // Only admins or managers with subordinates can see all expenses
  const shouldShowAllExpenses = isAdmin || (isManagerOrAdmin && subordinates.length > 0);

  // Redirect to "my" tab if user tries to access restricted tabs
  useEffect(() => {
    if ((activeTab === "overview" || activeTab === "all") && !shouldShowAllExpenses) {
      setActiveTab("my");
    }
  }, [activeTab, shouldShowAllExpenses]);

  // Debug logging
  useEffect(() => {
    console.log("[Expenses] My Expenses Debug:", {
      currentEmployee: currentEmployee,
      currentEmployeeId: currentEmployee?.id,
      myExpensesDataLength: myExpensesData?.length || 0,
      myExpensesLoading,
      myExpensesError: myExpensesError?.message,
      myExpensesData: myExpensesData,
      expensesLength: expenses?.length || 0,
      isAdmin,
      isManagerOrAdmin,
      myExpensesDataRaw: myExpensesData, // Log full data to see what's returned
    });
    
    // Log first expense if available
    if (myExpensesData && myExpensesData.length > 0) {
      console.log("[Expenses] First expense in myExpensesData:", {
        ...myExpensesData[0],
        approver_id: myExpensesData[0].approver_id || 'NULL',
        hasApprover: !!myExpensesData[0].approver_id,
      });
    } else if (myExpensesData && myExpensesData.length === 0) {
      console.log("[Expenses] ⚠️ myExpensesData is an empty array - backend returned no expenses");
    }
    
    // Log expenses for managers/admins
    if (isManagerOrAdmin && expenses.length > 0) {
      console.log("[Expenses] Manager/Admin - All Expenses:", {
        total: expenses.length,
        expenses: expenses.map(exp => ({
          id: exp.id,
          employee_id: exp.employee_id,
          approver_id: exp.approver_id || 'NULL',
          status: exp.status,
          title: exp.title,
        })),
      });
    } else if (isManagerOrAdmin && expenses.length === 0) {
      console.log("[Expenses] ⚠️ Manager/Admin - No expenses found in 'All Expenses' tab");
    }
  }, [currentEmployee, currentEmployee?.id, myExpensesData, myExpensesLoading, myExpensesError, expenses, isAdmin, isManagerOrAdmin]);

  // Real data only - no demo fallback
  const myExpenses = useMemo(() => {
    return myExpensesData || [];
  }, [myExpensesData]);

  const employeeMap = new Map<string, Employee>(employees.map(emp => [emp.id, emp]));

  // Filter pending expenses that need approval
  // For admins: show ALL pending expenses (they can approve anything)
  // For managers: show pending expenses assigned to them OR with no approver (null)
  // For reporting approvers: show pending expenses assigned to them
  const pendingApprovals = useMemo(() => {
    if (!isManagerOrAdmin || !currentEmployee) return [];
    
    if (isAdmin) {
      // Admin sees ALL pending expenses
      return expenses.filter(exp => exp.status === "pending");
    } else {
      // Manager sees pending expenses assigned to them OR with no approver (null)
      return expenses.filter(exp => 
        exp.status === "pending" && 
        (exp.approver_id === currentEmployee.id || exp.approver_id === null)
      );
    }
  }, [expenses, isManagerOrAdmin, isAdmin, currentEmployee]);

  // Helper to get employee safely
  const getEmployee = (employeeId: string): Employee | null => {
    return employeeMap.get(employeeId) || null;
  };

  // Helper function to safely convert to number
  const toNumber = (value: any): number => {
    if (typeof value === 'number') return value;
    if (typeof value === 'string') {
      const parsed = parseFloat(value);
      return isNaN(parsed) ? 0 : parsed;
    }
    return 0;
  };

  // Calculate summary statistics (budget removed)
  const summaryStats = useMemo(() => {
    const totalUsed = expenses
      .filter((e) => e.status === "approved" || e.status === "paid")
      .reduce((sum, e) => sum + toNumber(e.amount), 0);
    const pendingAmount = expenses
      .filter((c) => c.status === "pending")
      .reduce((sum, c) => sum + toNumber(c.amount), 0);
    
    // Calculate this month's expenses
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    const thisMonthExpenses = expenses
      .filter((e) => {
        const expenseDate = new Date(e.expense_date);
        return expenseDate.getMonth() === currentMonth && expenseDate.getFullYear() === currentYear;
      })
      .filter((e) => e.status === "approved" || e.status === "paid")
      .reduce((sum, e) => sum + toNumber(e.amount), 0);
    
    // Calculate last month for comparison
    const lastMonthExpenses = expenses
      .filter((e) => {
        const expenseDate = new Date(e.expense_date);
        const lastMonth = currentMonth === 0 ? 11 : currentMonth - 1;
        const lastMonthYear = currentMonth === 0 ? currentYear - 1 : currentYear;
        return expenseDate.getMonth() === lastMonth && expenseDate.getFullYear() === lastMonthYear;
      })
      .filter((e) => e.status === "approved" || e.status === "paid")
      .reduce((sum, e) => sum + toNumber(e.amount), 0);
    
    const monthChange = lastMonthExpenses > 0 
      ? ((thisMonthExpenses - lastMonthExpenses) / lastMonthExpenses) * 100 
      : 0;

    return {
      totalUsed,
      pendingAmount,
      thisMonthExpenses,
      monthChange,
      pendingCount: expenses.filter((c) => c.status === "pending").length,
    };
  }, [expenses, categories]);

  const handleApprove = async (expenseId: string, approverId: string) => {
    try {
      await updateExpenseStatus.mutateAsync({
        id: expenseId,
        status: "approved",
        approverId,
      });
    } catch (error) {
      // Error handled by mutation
    }
  };

  const handleReject = async (expenseId: string, approverId: string, employeeName: string) => {
    confirm(
      t("expensesPage.rejectConfirm", { name: employeeName }),
      async () => {
        try {
          await updateExpenseStatus.mutateAsync({
            id: expenseId,
            status: "rejected",
            approverId,
            rejectionReason: t("expensesPage.rejectedByManager"),
          });
        } catch (error) {
          // Error handled by mutation
        }
      },
      {
        title: t("expensesPage.rejectTitle"),
        confirmText: t("expensesPage.reject"),
        cancelText: t("common.cancel"),
        type: "reject",
        variant: "destructive",
      }
    );
  };

  const handleClaim = async (expenseId: string, employeeId: string) => {
    if (!currentEmployee?.id) {
      toast.error(t("expensesPage.claimError"));
      return;
    }
    confirm(
      t("expensesPage.claimConfirm"),
      async () => {
        try {
          await updateExpenseStatus.mutateAsync({
            id: expenseId,
            status: "paid",
            approverId: employeeId, // Use employee's own ID for claiming
          });
          // Explicitly invalidate and refetch my expenses to ensure the claimed expense appears
          await queryClient.invalidateQueries({ 
            queryKey: ["expenses", currentEmployee.id],
            exact: false 
          });
          // Wait a bit for invalidation to complete, then refetch
          await new Promise(resolve => setTimeout(resolve, 100));
          await queryClient.refetchQueries({ 
            queryKey: ["expenses", currentEmployee.id],
            exact: false 
          });
          toast.success(t("expensesPage.claimSuccess"));
        } catch (error) {
          // Error handled by mutation
        }
      },
      {
        title: t("expensesPage.claimTitle"),
        confirmText: t("expensesPage.claim"),
        cancelText: t("common.cancel"),
        type: "default",
        variant: "default",
      }
    );
  };

  const handleExport = () => {
    try {
      const headers = [
        t("expensesPage.csvEmployee"),
        t("expensesPage.csvCategory"),
        t("expensesPage.csvTitle"),
        t("expensesPage.csvAmount"),
        t("expensesPage.csvDate"),
        t("expensesPage.csvStatus"),
        t("expensesPage.csvDescription"),
      ];
      const rows = expenses.map((expense) => {
        const employee = getEmployee(expense.employee_id);
        const category = categories.find(c => c.id === expense.category_id);
        return [
          employee?.full_name || t("common.unknown"),
          category?.name || t("common.unknown"),
          expense.title,
          `৳${toNumber(expense.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          format(new Date(expense.expense_date), "MMM d, yyyy"),
          expense.status.toUpperCase(),
          expense.description || "-",
        ];
      });

      const csvContent = [
        headers.join(","),
        ...rows.map((row) => row.map((cell) => `"${cell}"`).join(",")),
      ].join("\n");

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute("download", `expenses-${formatAppDate(new Date())}.csv`);
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast.success(t("expensesPage.exportSuccess"));
    } catch (error) {
      toast.error(t("expensesPage.exportFailed"));
      console.error("Export error:", error);
    }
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
          <h1 className="text-2xl font-bold text-foreground">{t("expensesPage.title")}</h1>
          <p className="text-muted-foreground mt-1">
            {t("expensesPage.subtitle")}
          </p>
        </div>
        <Button 
          className="gradient-primary text-primary-foreground shadow-glow"
          onClick={() => setExpenseDialogOpen(true)}
        >
          <Plus className="w-4 h-4 mr-2" />
          {t("expensesPage.newClaim")}
        </Button>
      </motion.div>

      {/* Tabs Navigation */}
      <Tabs 
        value={activeTab} 
        onValueChange={(value) => {
          // Prevent switching to restricted tabs
          if ((value === "overview" || value === "all") && !shouldShowAllExpenses) {
            return;
          }
          setActiveTab(value);
        }} 
        className="w-full"
      >
        <TabsList className={cn(
          "grid w-full mb-6 bg-muted/50",
          shouldShowAllExpenses ? "grid-cols-4" : "grid-cols-2"
        )}>
          {shouldShowAllExpenses && (
            <TabsTrigger value="overview" className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4" />
              {t("expensesPage.tabOverview")}
            </TabsTrigger>
          )}
          {shouldShowAllExpenses && (
            <TabsTrigger value="all" className="flex items-center gap-2">
              <List className="w-4 h-4" />
              {t("expensesPage.tabAll")}
            </TabsTrigger>
          )}
          <TabsTrigger value="my" className="flex items-center gap-2">
            <Receipt className="w-4 h-4" />
            {t("expensesPage.tabMy")}
          </TabsTrigger>
          <TabsTrigger value="categories" className="flex items-center gap-2">
            <FolderOpen className="w-4 h-4" />
            {t("expensesPage.tabCategories")}
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          {/* Summary Cards - Smaller */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

            {/* Pending Claims */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              whileHover={{ scale: 1.02, y: -2 }}
              className="bg-gradient-to-br from-warning/20 via-warning/10 to-warning/5 rounded-xl p-4 shadow-lg border-2 border-warning/30 hover:border-warning/50 transition-all duration-300"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 rounded-lg bg-warning/20">
                  <Receipt className="w-5 h-5 text-warning" />
                </div>
                <Badge className="bg-warning/20 text-warning text-xs border border-warning/30">{t("expensesPage.pendingBadge")}</Badge>
              </div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                {t("expensesPage.pendingClaims")}
              </p>
              <p className="text-3xl font-bold text-warning mb-2">
                ৳{summaryStats.pendingAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("expensesPage.claimsAwaiting", { count: summaryStats.pendingCount })}
              </p>
            </motion.div>

            {/* This Month */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              whileHover={{ scale: 1.02, y: -2 }}
              className="bg-gradient-to-br from-success/20 via-success/10 to-success/5 rounded-xl p-4 shadow-lg border-2 border-success/30 hover:border-success/50 transition-all duration-300"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 rounded-lg bg-success/20">
                  <TrendingUp className="w-5 h-5 text-success" />
                </div>
                <Badge className="bg-success/20 text-success text-xs border border-success/30">{t("expensesPage.thisMonthBadge")}</Badge>
              </div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                {t("expensesPage.thisMonth")}
              </p>
              <p className="text-3xl font-bold text-success mb-2">
                ৳{summaryStats.thisMonthExpenses.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              <p className={cn("text-xs", summaryStats.monthChange < 0 ? "text-success" : summaryStats.monthChange > 0 ? "text-destructive" : "text-muted-foreground")}>
                {summaryStats.monthChange !== 0 && (
                  <>
                    {t("expensesPage.vsLastMonth", {
                      arrow: summaryStats.monthChange > 0 ? "↑" : "↓",
                      pct: Math.abs(Math.round(summaryStats.monthChange)),
                    })}
                  </>
                )}
                {summaryStats.monthChange === 0 && t("expensesPage.noChangeMonth")}
              </p>
            </motion.div>
          </div>
        </TabsContent>

        {/* All Expenses Tab */}
        <TabsContent value="all" className="space-y-4">
          {/* Pending Approvals Alert for Managers */}
          {isManagerOrAdmin && pendingApprovals.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-gradient-to-r from-warning/20 via-warning/10 to-transparent border-2 border-warning/30 rounded-xl p-4 shadow-lg"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-warning/20 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-warning" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-foreground">
                      {t("expensesPage.pendingApprovals", { count: pendingApprovals.length })}
                    </h4>
                    <p className="text-sm text-muted-foreground">
                      {t("expensesPage.pendingExpenseDesc")}
                    </p>
                  </div>
                </div>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => setFilterStatus("pending")}
                  className="gradient-primary text-primary-foreground shadow-glow"
                >
                  {t("expensesPage.reviewNow")}
                </Button>
              </div>
            </motion.div>
          )}

          <div className="bg-gradient-to-br from-card via-card to-card/50 rounded-xl shadow-lg border-2 border-border/50">
            <div className="p-4 border-b border-border/50 bg-gradient-to-r from-primary/5 to-transparent flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-foreground">
                  {isManagerOrAdmin ? t("expensesPage.teamClaims") : t("expensesPage.myClaims")}
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {isManagerOrAdmin 
                    ? t("expensesPage.teamClaimsDesc")
                    : t("expensesPage.myClaimsDesc")}
                </p>
              </div>
              <div className="flex gap-2">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="ghost" size="sm">
                      <Filter className="w-4 h-4 mr-2" />
                      {t("expensesPage.filter")}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-56">
                    <div className="space-y-2">
                      <p className="text-sm font-medium">{t("expensesPage.filterByStatus")}</p>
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
                          {t("expensesPage.statusPending")}
                        </Button>
                        <Button
                          variant={filterStatus === "approved" ? "default" : "ghost"}
                          size="sm"
                          className="w-full justify-start"
                          onClick={() => setFilterStatus("approved")}
                        >
                          {t("expensesPage.statusApproved")}
                        </Button>
                        <Button
                          variant={filterStatus === "rejected" ? "default" : "ghost"}
                          size="sm"
                          className="w-full justify-start"
                          onClick={() => setFilterStatus("rejected")}
                        >
                          {t("expensesPage.statusRejected")}
                        </Button>
                        <Button
                          variant={filterStatus === "paid" ? "default" : "ghost"}
                          size="sm"
                          className="w-full justify-start"
                          onClick={() => setFilterStatus("paid")}
                        >
                          {t("expensesPage.statusPaid")}
                        </Button>
                      </div>
                    </div>
                  </PopoverContent>
                </Popover>
                <Button variant="ghost" size="sm" onClick={handleExport} disabled={expenses.length === 0}>
                  <Download className="w-4 h-4 mr-2" />
                  {t("expensesPage.export")}
                </Button>
              </div>
            </div>

            <div className="divide-y divide-border">
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
              ) : expenses.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  {t("expensesPage.noClaims")}
                </div>
              ) : (
                expenses.map((expense, index) => {
                  if (!expense || !expense.id) return null; // Safety check
                  
                  // Use employee_name from expense if available (from backend JOIN), otherwise fallback to employeeMap
                  const employee = getEmployee(expense.employee_id);
                  const category = categories.find(c => c.id === expense.category_id);
                  const status = statusConfig[expense.status as keyof typeof statusConfig] || statusConfig.pending;
                  const StatusIcon = status.icon;
                  // Debug: Log employee data
                  if (index === 0) {
                    console.log("[Expenses] First expense employee data:", {
                      expense_employee_id: expense.employee_id,
                      expense_employee_name: expense.employee_name,
                      employee_from_map: employee?.full_name,
                      employeeMap_has_key: employeeMap.has(expense.employee_id)
                    });
                  }
                  const unknownEmp = t("expensesPage.unknownEmployee");
                  const employeeName = expense.employee_name || employee?.full_name || unknownEmp;
                  const avatar = employee?.avatar || (employeeName !== unknownEmp ? employeeName.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) : "U");
                  
                  // Ensure we have the basic data
                  const expenseTitle = expense.title || t("expensesPage.untitled");
                  const expenseAmount = expense.amount || 0;
                  const expenseDate = expense.expense_date || new Date().toISOString();
                  const categoryName = category?.name || t("expensesPage.unknownCategory");

                  return (
                    <motion.div
                      key={expense.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="p-4 hover:bg-muted/50 transition-colors border-b border-border/50 bg-card"
                    >
                      <div className="flex items-start gap-4 w-full">
                        {/* Avatar */}
                        <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-sm font-semibold text-primary flex-shrink-0" style={{ minWidth: '48px', minHeight: '48px' }}>
                          {typeof avatar === 'string' && avatar.length <= 2 ? avatar : 'U'}
                        </div>
                        
                        {/* Main Content */}
                        <div className="flex-1 min-w-0" style={{ flex: '1 1 auto', overflow: 'visible' }}>
                          {/* Title and Category */}
                          <div className="flex items-start gap-2 mb-2 flex-wrap">
                            <h4 className="font-semibold text-base text-foreground" style={{ fontSize: '16px', fontWeight: '600', color: '#1a1a1a', lineHeight: '1.5', marginBottom: '4px' }}>
                              {expenseTitle || t("expensesPage.untitled")}
                            </h4>
                            <Badge
                              variant="secondary" 
                              className={cn(
                                "text-xs font-semibold border-2 shadow-sm flex-shrink-0",
                                category?.name?.includes('Travel') && "bg-blue-100 text-blue-700 border-blue-300 hover:bg-blue-200",
                                category?.name?.includes('Equipment') && "bg-purple-100 text-purple-700 border-purple-300 hover:bg-purple-200",
                                category?.name?.includes('Training') && "bg-green-100 text-green-700 border-green-300 hover:bg-green-200",
                                category?.name?.includes('Meal') && "bg-orange-100 text-orange-700 border-orange-300 hover:bg-orange-200"
                              )}
                              style={{ display: 'inline-block' }}
                            >
                              {categoryName || t("expensesPage.uncategorized")}
                            </Badge>
                          </div>
                          
                          {/* Employee Name and Date */}
                          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1 flex-wrap" style={{ fontSize: '14px', color: '#718096' }}>
                            <span className="font-medium" style={{ color: '#2d3748', fontWeight: '500' }}>
                              {employeeName || unknownEmp}
                            </span>
                            <span style={{ color: '#718096' }}>•</span>
                            <span style={{ color: '#718096' }}>
                              {format(new Date(expenseDate), "MMM d, yyyy")}
                            </span>
                            {expense.receipt_urls && expense.receipt_urls.length > 0 && (
                              <>
                                <span style={{ color: '#718096' }}>•</span>
                                <span className="flex items-center gap-1" style={{ color: '#718096' }}>
                                  <FileText className="w-3 h-3" />
                                  {t("expensesPage.receiptCount", { count: expense.receipt_urls.length })}
                                </span>
                              </>
                            )}
                          </div>
                          
                          {/* Description */}
                          {expense.description && (
                            <p className="text-sm text-muted-foreground line-clamp-1 mb-2" style={{ fontSize: '13px', color: '#718096' }}>
                              {expense.description}
                            </p>
                          )}
                        </div>

                        {/* Right Side: Amount, Status, Actions */}
                        <div className="flex flex-col items-end gap-2 flex-shrink-0" style={{ minWidth: '120px' }}>
                          {/* Amount */}
                          <div className="text-right">
                            <p className="text-xl font-bold text-foreground" style={{ fontSize: '20px', fontWeight: '700', color: '#1a1a1a', lineHeight: '1.5' }}>
                              ৳{toNumber(expenseAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </p>
                          </div>
                          {/* Status Badge */}
                          <Badge 
                            className={cn(
                              "gap-1.5 text-xs font-bold px-3 py-1.5 border-2 shadow-md transition-all duration-200",
                              expense.status === "approved" && "bg-gradient-to-r from-green-500 to-green-600 text-white border-green-400 hover:from-green-600 hover:to-green-700 shadow-green-500/50",
                              expense.status === "pending" && "bg-gradient-to-r from-yellow-500 to-yellow-600 text-white border-yellow-400 hover:from-yellow-600 hover:to-yellow-700 shadow-yellow-500/50 animate-pulse",
                              expense.status === "rejected" && "bg-gradient-to-r from-red-500 to-red-600 text-white border-red-400 hover:from-red-600 hover:to-red-700 shadow-red-500/50",
                              expense.status === "paid" && "bg-gradient-to-r from-blue-500 to-blue-600 text-white border-blue-400 hover:from-blue-600 hover:to-blue-700 shadow-blue-500/50"
                            )}
                          >
                            <StatusIcon className="w-3.5 h-3.5" />
                            {status.label}
                          </Badge>
                          
                          {/* Action Buttons */}
                          {expense.status === "pending" && isManagerOrAdmin && currentEmployee?.id && (
                            // Admin can approve ALL pending expenses
                            // Manager can approve expenses assigned to them OR with no approver (null)
                            (isAdmin || expense.approver_id === currentEmployee.id || expense.approver_id === null)
                          ) && (
                            <div className="flex gap-2 mt-1">
                              <Button 
                                size="sm" 
                                className={cn(
                                  "h-7 text-xs font-bold px-3 shadow-lg transition-all duration-200",
                                  "bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700",
                                  "text-white border-2 border-green-400 hover:border-green-500",
                                  "hover:scale-105 active:scale-95"
                                )}
                                onClick={() => handleApprove(expense.id, currentEmployee.id)}
                                disabled={updateExpenseStatus.isPending}
                              >
                                <CheckCircle className="w-3.5 h-3.5 mr-1" />
                                {t("expensesPage.approve")}
                              </Button>
                              <Button 
                                size="sm" 
                                className={cn(
                                  "h-7 text-xs font-bold px-3 shadow-lg transition-all duration-200",
                                  "bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700",
                                  "text-white border-2 border-red-400 hover:border-red-500",
                                  "hover:scale-105 active:scale-95"
                                )}
                                onClick={() => handleReject(expense.id, currentEmployee.id, employeeName || t("common.employee"))}
                                disabled={updateExpenseStatus.isPending}
                              >
                                <XCircle className="w-3.5 h-3.5 mr-1" />
                                {t("expensesPage.reject")}
                              </Button>
                            </div>
                          )}
                          {/* Claim Button for Approved Expenses - Only show for the expense owner */}
                          {expense.status === "approved" && currentEmployee?.id && expense.employee_id === currentEmployee.id && (
                            <Button 
                              size="sm" 
                              className={cn(
                                "h-7 text-xs font-bold px-3 shadow-lg transition-all duration-200 mt-1",
                                "bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700",
                                "text-white border-2 border-blue-400 hover:border-blue-500",
                                "hover:scale-105 active:scale-95"
                              )}
                              onClick={() => handleClaim(expense.id, currentEmployee.id)}
                              disabled={updateExpenseStatus.isPending}
                            >
                              <CheckCircle className="w-3.5 h-3.5 mr-1" />
                              {t("expensesPage.claim")}
                            </Button>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })
              )}
            </div>
          </div>
        </TabsContent>

        {/* My Expenses Tab */}
        <TabsContent value="my" className="space-y-4">
          <div className="bg-gradient-to-br from-card via-card to-card/50 rounded-xl shadow-lg border-2 border-border/50">
            <div className="p-4 border-b border-border/50 bg-gradient-to-r from-primary/5 to-transparent flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-foreground">{t("expensesPage.myExpenseClaimsHeading")}</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {t("expensesPage.trackSubmitted")}
                </p>
              </div>
              <div className="flex gap-2">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => {
                    queryClient.invalidateQueries({ queryKey: ["expenses", currentEmployee?.id] });
                    queryClient.refetchQueries({ queryKey: ["expenses", currentEmployee?.id] });
                  }}
                  disabled={!currentEmployee?.id}
                >
                  <Loader2 className="w-4 h-4 mr-2" />
                  {t("expensesPage.refresh")}
                </Button>
                <Button variant="ghost" size="sm" onClick={handleExport} disabled={myExpenses.length === 0}>
                  <Download className="w-4 h-4 mr-2" />
                  {t("expensesPage.export")}
                </Button>
              </div>
            </div>

            <div className="divide-y divide-border">
              {myExpensesLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
              ) : myExpensesError ? (
                <div className="text-center py-8">
                  <p className="text-destructive mb-2">
                    {t("expensesPage.myExpensesErrorTitle", {
                      message: myExpensesError.message || t("common.unknown"),
                    })}
                  </p>
                  <p className="text-sm text-muted-foreground">{t("expensesPage.myExpensesErrorHelp")}</p>
                </div>
              ) : myExpenses.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <p className="mb-2">{t("expensesPage.myExpensesEmpty")}</p>
                  <p className="text-xs mb-4">
                    {t("expensesPage.myExpensesEmployeeId", {
                      id: currentEmployee?.id || t("expensesPage.myExpensesEmployeeIdNotLoaded"),
                    })}
                  </p>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => {
                      queryClient.invalidateQueries({ queryKey: ["expenses", currentEmployee?.id] });
                      queryClient.refetchQueries({ queryKey: ["expenses", currentEmployee?.id] });
                    }}
                  >
                    {t("expensesPage.refreshData")}
                  </Button>
                </div>
              ) : (
                <>
                  {myExpenses.map((expense, index) => {
                  const category = categories.find(c => c.id === expense.category_id);
                  const status = statusConfig[expense.status as keyof typeof statusConfig] || statusConfig.pending;
                  const StatusIcon = status.icon;

                  return (
                    <motion.div
                      key={expense.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="p-4 hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-3 flex-1">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                            <Receipt className="w-4 h-4 text-primary" />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-medium text-foreground text-sm">{expense.title}</h4>
                              <Badge 
                                variant="secondary" 
                                className={cn(
                                  "text-xs font-semibold border-2 shadow-sm",
                                  category?.name?.includes('Travel') && "bg-blue-100 text-blue-700 border-blue-300",
                                  category?.name?.includes('Equipment') && "bg-purple-100 text-purple-700 border-purple-300",
                                  category?.name?.includes('Training') && "bg-green-100 text-green-700 border-green-300",
                                  category?.name?.includes('Meal') && "bg-orange-100 text-orange-700 border-orange-300"
                                )}
                              >
                                {category?.name || t("common.unknown")}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-3 text-xs text-muted-foreground mb-1">
                              <span>{format(new Date(expense.expense_date), "MMM d, yyyy")}</span>
                              {expense.receipt_urls && expense.receipt_urls.length > 0 && (
                                <>
                                  <span>•</span>
                                  <span className="flex items-center gap-1">
                                    <FileText className="w-3 h-3" />
                                    {t("expensesPage.receiptCount", { count: expense.receipt_urls.length })}
                                  </span>
                                </>
                              )}
                            </div>
                            {expense.description && (
                              <p className="text-xs text-muted-foreground line-clamp-2">
                                {expense.description}
                              </p>
                            )}
                            {expense.rejection_reason && (
                              <p className="text-xs text-destructive mt-1 italic">
                                {t("expensesPage.rejectionReasonLabel")}: {expense.rejection_reason}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-2">
                          <div className="text-right">
                            <p className="text-lg font-bold text-foreground">
                              ৳{toNumber(expense.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </p>
                          </div>
                          <Badge 
                            className={cn(
                              "gap-1.5 text-xs font-bold px-3 py-1.5 border-2 shadow-md transition-all duration-200",
                              expense.status === "approved" && "bg-gradient-to-r from-green-500 to-green-600 text-white border-green-400 shadow-green-500/50",
                              expense.status === "pending" && "bg-gradient-to-r from-yellow-500 to-yellow-600 text-white border-yellow-400 shadow-yellow-500/50 animate-pulse",
                              expense.status === "rejected" && "bg-gradient-to-r from-red-500 to-red-600 text-white border-red-400 shadow-red-500/50",
                              expense.status === "paid" && "bg-gradient-to-r from-blue-500 to-blue-600 text-white border-blue-400 shadow-blue-500/50"
                            )}
                          >
                            <StatusIcon className="w-3.5 h-3.5" />
                            {status.label}
                          </Badge>
                          {expense.status === "approved" && currentEmployee?.id && (
                            <Button
                              size="sm"
                              variant="default"
                              className="gradient-primary text-primary-foreground shadow-glow text-xs px-3 py-1.5 h-auto"
                              onClick={() => handleClaim(expense.id, currentEmployee.id)}
                              disabled={updateExpenseStatus.isPending}
                            >
                              {updateExpenseStatus.isPending ? (
                                <>
                                  <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                                  {t("expensesPage.claiming")}
                                </>
                              ) : (
                                <>
                                  <CheckCircle className="w-3 h-3 mr-1" />
                                  {t("expensesPage.claim")}
                                </>
                              )}
                            </Button>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
                </>
              )}
            </div>
          </div>
        </TabsContent>

        {/* Categories Tab */}
        <TabsContent value="categories" className="space-y-4">
          <div className="bg-gradient-to-br from-card via-card to-card/50 rounded-xl shadow-lg border-2 border-border/50 p-6">
            <h3 className="text-lg font-bold text-foreground mb-6 flex items-center gap-2">
              <FolderOpen className="w-5 h-5 text-primary" />
              {t("expensesPage.categoriesTitle")}
            </h3>
            <div className="space-y-4">
              {categories.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  {t("expensesPage.noCategories")}
                </div>
              ) : (
                categories.map((category, index) => {
                  const categoryExpenses = expenses.filter(e => e.category_id === category.id);
                  const categoryUsed = categoryExpenses
                    .filter((e) => e.status === "approved" || e.status === "paid")
                    .reduce((sum, e) => sum + toNumber(e.amount), 0);
                  const categoryCount = categoryExpenses.length;
                  
                  return (
                    <motion.div
                      key={category.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="p-4 bg-muted/30 rounded-lg border border-border/50"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-3 h-3 rounded-full bg-primary" />
                          <span className="text-sm font-semibold text-foreground">{category.name}</span>
                        </div>
                        <span className="text-sm font-medium text-muted-foreground">
                          ৳{categoryUsed.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>{t("expensesPage.categoryExpenseCount", { count: categoryCount })}</span>
                        <span className="font-semibold">
                          {categoryUsed > 0 ? t("expensesPage.categoryStatusActive") : t("expensesPage.categoryStatusNoExpenses")}
                        </span>
                      </div>
                    </motion.div>
                  );
                })
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Expense Claim Dialog */}
      <ExpenseClaimDialog open={expenseDialogOpen} onOpenChange={setExpenseDialogOpen} />
    </>
  );
};

export default Expenses;
