import { useEffect, useMemo, useState, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Eye,
  Pencil,
  Plus,
  Trash2,
  FlaskConical,
  ClipboardList,
  FileText,
  ListChecks,
  FileCheck2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Mic, MicOff, X } from "lucide-react";
import { useEmployees } from "@/hooks/useEmployees";
import { useConfirmDialog } from "@/hooks/useConfirmDialog";
import {
  useCreatePayrollComponent,
  useCreatePayrollRun,
  useDeletePayrollComponent,
  useMarkPayslipDownloaded,
  useImportPayrollRuns,
  usePayrollComponents,
  usePayrollEmployeeSalaries,
  usePayrollPayslips,
  usePayrollRuns,
  useDeleteEmployeeSalary,
  useUpdateEmployeeSalary,
  useUpdatePayrollComponent,
  useUpsertEmployeeSalary,
  useGeneratePayslipsForRun,
} from "@/hooks/usePayroll";
import { payrollService } from "@/services/payroll";
import { useTranslation } from "react-i18next";
import { POPUP_TEMPLATE_CLASS } from "@/components/ui/popup-template";
import { MonthlyBonusesSection } from "@/pages/payroll/MonthlyBonusesSection";

const Payroll = () => {
  const { t } = useTranslation();
  const location = useLocation();
  // Derive current section from URL to avoid redirect loops/jitter
  const tab = useMemo(() => location.pathname.split("/")[2] || "components", [location.pathname]);
  const navigate = useNavigate();
  const [componentFilters, setComponentFilters] = useState({
    search: "",
    type: "all",
    calculationType: "all",
    status: "active",
  });
  const [runFilters, setRunFilters] = useState({
    search: "",
    frequency: "all",
    status: "all",
    from: "",
    to: "",
  });
  const [payslipFilters, setPayslipFilters] = useState({
    search: "",
    status: "all",
    from: "",
    to: "",
  });

  const [componentForm, setComponentForm] = useState({
    name: "",
    description: "",
    type: "earning",
    calculation_type: "fixed",
    value: "",
    scope: "recurring" as "recurring" | "monthly",
    percentage_base: "basic" as "basic" | "gross",
  });
  const [editingComponentId, setEditingComponentId] = useState<string | null>(null);
  const [salaryForm, setSalaryForm] = useState({
    employee_id: "",
    basic_salary: "",
    status: "active",
    notes: "",
  });
  const [addSalaryOpen, setAddSalaryOpen] = useState(false);
  const [addSalaryComponentIds, setAddSalaryComponentIds] = useState<string[]>([]);
  const [salarySearch, setSalarySearch] = useState("");
  const [viewSalaryOpen, setViewSalaryOpen] = useState(false);
  const [editSalaryOpen, setEditSalaryOpen] = useState(false);
  const [addComponentOpen, setAddComponentOpen] = useState(false);
  const [createComponentOpen, setCreateComponentOpen] = useState(false);
  const { confirm, Dialog: ConfirmDialog } = useConfirmDialog();
  const [selectedSalary, setSelectedSalary] = useState<any | null>(null);
  const [editSalaryForm, setEditSalaryForm] = useState({
    id: "",
    employee_id: "",
    basic_salary: "",
    status: "active",
    notes: "",
  });
  // Track editable components for the Edit dialog: { [componentId]: { checked, value } }
  const [editComponentStates, setEditComponentStates] = useState<Record<string, { checked: boolean; value: string }>>({});
  // Component search + voice for Add dialog
  const [addComponentSearch, setAddComponentSearch] = useState("");
  const [isListeningAdd, setIsListeningAdd] = useState(false);
  // Component search + voice for Edit dialog
  const [editComponentSearch, setEditComponentSearch] = useState("");
  const [isListeningEdit, setIsListeningEdit] = useState(false);

  const startVoiceSearch = (which: "add" | "edit") => {
    const SR: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    if (which === "add") setIsListeningAdd(true);
    if (which === "edit") setIsListeningEdit(true);
    rec.onresult = (e: any) => {
      const text = String(e.results[0][0].transcript || "").trim();
      if (which === "add") setAddComponentSearch(text);
      if (which === "edit") setEditComponentSearch(text);
    };
    rec.onend = () => {
      if (which === "add") setIsListeningAdd(false);
      if (which === "edit") setIsListeningEdit(false);
    };
    rec.start();
  };
  const [addComponentForm, setAddComponentForm] = useState({
    employee_salary_id: "",
    component_id: "",
    value: "",
  });
  const [runForm, setRunForm] = useState({
    title: "",
    frequency: "monthly",
    pay_period_start: "",
    pay_period_end: "",
    pay_date: "",
    notes: "",
    includeAttendance: false,
  });
  const [addRunOpen, setAddRunOpen] = useState(false);
  const [runsPage, setRunsPage] = useState(1);
  const [runsPerPage, setRunsPerPage] = useState(10);
  const [componentsPage, setComponentsPage] = useState(1);
  const [componentsPerPage, setComponentsPerPage] = useState(10);
  const [employeeSalariesPage, setEmployeeSalariesPage] = useState(1);
  const [employeeSalariesPerPage, setEmployeeSalariesPerPage] = useState(10);
  const [payslipGroupsPage, setPayslipGroupsPage] = useState(1);
  const [payslipGroupsPerPage, setPayslipGroupsPerPage] = useState(5);

  const { data: employees = [] } = useEmployees();
  const { data: components = [] } = usePayrollComponents(componentFilters);
  const { data: employeeSalaries = [] } = usePayrollEmployeeSalaries();
  const { data: runs = [] } = usePayrollRuns(runFilters);
  const { data: payslips = [] } = usePayrollPayslips(payslipFilters);

  const createComponent = useCreatePayrollComponent();
  const updateComponent = useUpdatePayrollComponent();
  const deleteComponent = useDeletePayrollComponent();
  const upsertSalary = useUpsertEmployeeSalary();
  const updateEmployeeSalary = useUpdateEmployeeSalary();
  const deleteEmployeeSalary = useDeleteEmployeeSalary();
  const createRun = useCreatePayrollRun();
  const markDownloaded = useMarkPayslipDownloaded();
  const importRuns = useImportPayrollRuns();
  const generateRunPayslips = useGeneratePayslipsForRun();

  const totalRuns = runs.length;
  const totalRunsPages = Math.max(1, Math.ceil(totalRuns / runsPerPage));
  const paginatedRuns = useMemo(() => {
    const start = (runsPage - 1) * runsPerPage;
    return runs.slice(start, start + runsPerPage);
  }, [runs, runsPage, runsPerPage]);

  useEffect(() => {
    setRunsPage(1);
  }, [runFilters.search, runFilters.frequency, runFilters.status, runFilters.from, runFilters.to]);

  useEffect(() => {
    if (runsPage > totalRunsPages) setRunsPage(totalRunsPages);
  }, [runsPage, totalRunsPages]);

  const resetComponentForm = () => {
    setComponentForm({
      name: "",
      description: "",
      type: "earning",
      calculation_type: "fixed",
      value: "",
      scope: "recurring",
      percentage_base: "basic",
    });
    setEditingComponentId(null);
  };

  const recurringComponents = useMemo(
    () => components.filter((c) => (c as any).scope !== "monthly"),
    [components]
  );

  const selectedComponentsSummary = useMemo(() => {
    if (!addSalaryComponentIds.length) return "";
    const items = components
      .filter((c) => addSalaryComponentIds.includes(c.id))
      .map((c) => {
        const sign = c.type === "earning" ? "+" : "−";
        const valueText = c.calculation_type === "percentage" ? `${Number(c.value).toFixed(2)}%` : `৳${Number(c.value).toFixed(2)}`;
        const typeText = c.type === "earning" ? t("common.earning") : t("common.deduction");
        return `${sign} ${c.name} (${typeText}) ${valueText}`;
      });
    return items.join(", ");
  }, [addSalaryComponentIds, components, t]);

  const computeTotals = useCallback(
    (baseAmount: number, selectedIds: string[], overrides?: Record<string, { checked: boolean; value: string }>) => {
      let earnings = 0;
      let deductions = 0;
      for (const c of recurringComponents) {
        const isSelected =
          overrides
            ? Boolean(overrides[c.id]?.checked)
            : selectedIds.includes(c.id);
        if (!isSelected) continue;
        // value can be overridden in edit mode
        const overrideVal = overrides ? overrides[c.id]?.value : undefined;
        const rawVal = overrideVal !== undefined && overrideVal !== "" ? Number(overrideVal) : Number(c.value || 0);
        const amount =
          c.calculation_type === "percentage"
            ? (baseAmount * rawVal) / 100
            : rawVal;
        if (c.type === "earning") earnings += amount;
        else deductions += amount;
      }
      const gross = baseAmount + earnings;
      const net = baseAmount + earnings - deductions;
      return {
        earnings: Number(earnings.toFixed(2)),
        deductions: Number(deductions.toFixed(2)),
        gross: Number(gross.toFixed(2)),
        net: Number(net.toFixed(2)),
      };
    },
    [recurringComponents]
  );


  const componentMap = useMemo(
    () => new Map(components.map((c) => [c.id, c])),
    [components]
  );
  const employeeSalaryFiltered = useMemo(() => {
    const q = salarySearch.trim().toLowerCase();
    if (!q) return employeeSalaries;
    return employeeSalaries.filter((s: any) =>
      `${s.full_name || ""} ${s.employee_id || ""}`.toLowerCase().includes(q)
    );
  }, [employeeSalaries, salarySearch]);

  const totalComponentsPages = Math.max(1, Math.ceil(components.length / componentsPerPage));
  const paginatedComponents = useMemo(() => {
    const start = (componentsPage - 1) * componentsPerPage;
    return components.slice(start, start + componentsPerPage);
  }, [components, componentsPage, componentsPerPage]);

  const totalEmployeeSalariesPages = Math.max(1, Math.ceil(employeeSalaryFiltered.length / employeeSalariesPerPage));
  const paginatedEmployeeSalaries = useMemo(() => {
    const start = (employeeSalariesPage - 1) * employeeSalariesPerPage;
    return employeeSalaryFiltered.slice(start, start + employeeSalariesPerPage);
  }, [employeeSalaryFiltered, employeeSalariesPage, employeeSalariesPerPage]);

  const payslipGroups = useMemo(() => {
    const runIdToGroup = new Map<string, { runId: string; title: string; payPeriod: string; payDate: string; items: any[]; totals: { net: number } }>();
    const runTitleMap = new Map((runs as any[]).map((r: any) => [String(r.id), String(r.title || "")]));
    for (const p of payslips as any[]) {
      const runId = String(p.payroll_run_id || "");
      if (!runIdToGroup.has(runId)) {
        const rawTitle = runTitleMap.get(runId) || String(p.payroll_title || "");
        const derivedTitle = rawTitle ? rawTitle.charAt(0).toUpperCase() + rawTitle.slice(1) : "";
        runIdToGroup.set(runId, {
          runId,
          title: derivedTitle || t("payroll.untitled"),
          payPeriod: `${String(p.pay_period_start).slice(0, 10)} - ${String(p.pay_period_end).slice(0, 10)}`,
          payDate: String(p.pay_date).slice(0, 10),
          items: [],
          totals: { net: 0 },
        });
      }
      const g = runIdToGroup.get(runId)!;
      g.items.push(p);
      g.totals.net += Number(p.net_pay || 0);
    }
    return Array.from(runIdToGroup.values());
  }, [payslips, runs, t]);

  const totalPayslipGroupPages = Math.max(1, Math.ceil(payslipGroups.length / payslipGroupsPerPage));
  const paginatedPayslipGroups = useMemo(() => {
    const start = (payslipGroupsPage - 1) * payslipGroupsPerPage;
    return payslipGroups.slice(start, start + payslipGroupsPerPage);
  }, [payslipGroups, payslipGroupsPage, payslipGroupsPerPage]);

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

  useEffect(() => {
    setComponentsPage(1);
  }, [componentFilters.search, componentFilters.type, componentFilters.calculationType, componentFilters.status]);
  useEffect(() => {
    if (componentsPage > totalComponentsPages) setComponentsPage(totalComponentsPages);
  }, [componentsPage, totalComponentsPages]);

  useEffect(() => {
    setEmployeeSalariesPage(1);
  }, [salarySearch]);
  useEffect(() => {
    if (employeeSalariesPage > totalEmployeeSalariesPages) setEmployeeSalariesPage(totalEmployeeSalariesPages);
  }, [employeeSalariesPage, totalEmployeeSalariesPages]);

  useEffect(() => {
    setPayslipGroupsPage(1);
  }, [payslipFilters.search, payslipFilters.status, payslipFilters.from, payslipFilters.to, payslipGroups.length]);
  useEffect(() => {
    if (payslipGroupsPage > totalPayslipGroupPages) setPayslipGroupsPage(totalPayslipGroupPages);
  }, [payslipGroupsPage, totalPayslipGroupPages]);

  // Ensure base /payroll redirects to default section
  useEffect(() => {
    if (location.pathname === "/payroll") {
      navigate("/payroll/components", { replace: true });
    }
  }, [location.pathname, navigate]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t("payroll.title")}</h1>
        <p className="text-muted-foreground">
          {t("payroll.subtitle")}
        </p>
      </div>

      <div>

      {tab === "components" && (
        <div className="space-y-4">
          <Card>
            <CardContent className="pt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <Input
                placeholder={t("payroll.searchComponents")}
                value={componentFilters.search}
                onChange={(e) => setComponentFilters((p) => ({ ...p, search: e.target.value }))}
              />
              <Select value={componentFilters.type} onValueChange={(v) => setComponentFilters((p) => ({ ...p, type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("common.allTypes")}</SelectItem>
                  <SelectItem value="earning">{t("common.earning")}</SelectItem>
                  <SelectItem value="deduction">{t("common.deduction")}</SelectItem>
                </SelectContent>
              </Select>
              <Select value={componentFilters.calculationType} onValueChange={(v) => setComponentFilters((p) => ({ ...p, calculationType: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("common.allCalculations")}</SelectItem>
                  <SelectItem value="fixed">{t("common.fixed")}</SelectItem>
                  <SelectItem value="percentage">{t("common.percentage")}</SelectItem>
                </SelectContent>
              </Select>
              <Select value={componentFilters.status} onValueChange={(v) => setComponentFilters((p) => ({ ...p, status: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("common.allStatuses")}</SelectItem>
                  <SelectItem value="active">{t("common.active")}</SelectItem>
                  <SelectItem value="inactive">{t("common.inactive")}</SelectItem>
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
          <div className="flex justify-stretch sm:justify-end">
            <Button className="gradient-primary text-primary-foreground shadow-glow w-full sm:w-auto" onClick={() => {
              setEditingComponentId(null);
              resetComponentForm();
              setCreateComponentOpen(true);
            }}>
              <Plus className="w-4 h-4 mr-1" /> {t("payroll.addSalaryComponent")}
            </Button>
          </div>

          <Dialog open={createComponentOpen} onOpenChange={(open) => {
            setCreateComponentOpen(open);
            if (!open) setEditingComponentId(null);
          }}>
            <DialogContent className={`${POPUP_TEMPLATE_CLASS} max-h-[90vh] border-2 border-border/50 bg-gradient-to-br from-primary/5 via-card to-card/80 shadow-2xl`}>
              <DialogHeader>
                <DialogTitle className="text-lg sm:text-xl font-bold break-words pr-8">
                  {editingComponentId ? t("payroll.editSalaryComponent") : t("payroll.addSalaryComponent")}
                </DialogTitle>
              </DialogHeader>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <Label>{t("payroll.componentName")}</Label>
                  <Input
                    placeholder={t("payroll.componentName")}
                    value={componentForm.name}
                    onChange={(e) => setComponentForm((p) => ({ ...p, name: e.target.value }))}
                    className="rounded-xl"
                  />
                </div>
                <div>
                  <Label>{t("common.type")}</Label>
                  <Select
                    value={componentForm.type}
                    onValueChange={(v) => setComponentForm((p) => ({ ...p, type: v }))}
                  >
                    <SelectTrigger className="rounded-xl w-full"><SelectValue placeholder={t("common.selectType")} /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="earning">{t("common.earning")}</SelectItem>
                      <SelectItem value="deduction">{t("common.deduction")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>{t("payroll.calculation")}</Label>
                  <Select
                    value={componentForm.calculation_type}
                    onValueChange={(v) => setComponentForm((p) => ({ ...p, calculation_type: v }))}
                  >
                    <SelectTrigger className="rounded-xl w-full"><SelectValue placeholder={t("common.selectCalculation")} /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="fixed">{t("common.fixedAmount")}</SelectItem>
                      <SelectItem value="percentage">{t("common.percentage")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="md:col-span-2">
                  <Label>{t("common.value")}</Label>
                  <Input
                    placeholder={t("common.value")}
                    type="number"
                    value={componentForm.value}
                    onChange={(e) => setComponentForm((p) => ({ ...p, value: e.target.value }))}
                    className="rounded-xl"
                  />
                </div>
                <div>
                  <Label>{t("monthlyBonus.componentScope")}</Label>
                  <Select
                    value={componentForm.scope}
                    onValueChange={(v) => setComponentForm((p) => ({ ...p, scope: v as "recurring" | "monthly" }))}
                  >
                    <SelectTrigger className="rounded-xl w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="recurring">{t("monthlyBonus.scopeRecurring")}</SelectItem>
                      <SelectItem value="monthly">{t("monthlyBonus.scopeMonthly")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {componentForm.calculation_type === "percentage" && (
                  <div>
                    <Label>{t("monthlyBonus.percentageBase")}</Label>
                    <Select
                      value={componentForm.percentage_base}
                      onValueChange={(v) =>
                        setComponentForm((p) => ({ ...p, percentage_base: v as "basic" | "gross" }))
                      }
                    >
                      <SelectTrigger className="rounded-xl w-full"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="basic">{t("monthlyBonus.baseBasic")}</SelectItem>
                        <SelectItem value="gross">{t("monthlyBonus.baseGross")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="md:col-span-2">
                  <Label>{t("payroll.descOptional")}</Label>
                  <Textarea
                    placeholder={t("payroll.descOptional")}
                    value={componentForm.description}
                    onChange={(e) => setComponentForm((p) => ({ ...p, description: e.target.value }))}
                    className="rounded-xl"
                  />
                </div>
              </div>
              <DialogFooter className="gap-2 flex-col-reverse sm:flex-row pt-1">
                <Button variant="outline" onClick={resetComponentForm} className="w-full sm:w-auto">{t("common.reset")}</Button>
                <Button
                  className="gradient-primary text-primary-foreground shadow-glow w-full sm:w-auto"
                  disabled={
                    !componentForm.name.trim() ||
                    !componentForm.value ||
                    (componentForm.calculation_type === "percentage" &&
                      (Number(componentForm.value) < 0 || Number(componentForm.value) > 100)) ||
                    (componentForm.calculation_type === "fixed" && Number(componentForm.value) < 0)
                  }
                  onClick={async () => {
                    const payload = {
                      ...componentForm,
                      value: Number(componentForm.value || 0),
                    };
                    if (editingComponentId) {
                      await updateComponent.mutateAsync({ id: editingComponentId, payload });
                    } else {
                      await createComponent.mutateAsync(payload);
                    }
                    resetComponentForm();
                    setCreateComponentOpen(false);
                  }}
                >
                  {editingComponentId ? t("common.update") : t("common.save")}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Card>
            <CardHeader><CardTitle>{t("payroll.salaryComponents")}</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {paginatedComponents.map((c) => (
                <div key={c.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border rounded-md p-3">
                  <div className="min-w-0">
                    <p className="font-medium">{c.name}</p>
                    <p className="text-sm text-muted-foreground break-words">{c.description || "-"}</p>
                  </div>
                  <div className="flex gap-2 items-center flex-wrap">
                    <Badge className={c.type === "earning" ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}>
                      {c.type}
                    </Badge>
                    <Badge className={c.calculation_type === "percentage" ? "bg-info/10 text-info" : "bg-muted/40 text-foreground/70"}>
                      {c.calculation_type}
                    </Badge>
                    {(c as any).scope === "monthly" && (
                      <Badge variant="outline">{t("monthlyBonus.monthlyOnly")}</Badge>
                    )}
                    <span className="font-semibold">
                      {c.calculation_type === "percentage"
                        ? `${Number(c.value).toFixed(2)}%`
                        : `৳${Number(c.value).toFixed(2)}`}
                    </span>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="order-last sm:order-none"
                      onClick={() => {
                        // Always sync latest data into form before opening
                        setEditingComponentId(c.id);
                        setComponentForm({
                          name: c.name || "",
                          description: c.description || "",
                          type: c.type || "earning",
                          calculation_type: c.calculation_type || "fixed",
                          value: String(Number(c.value || 0)),
                          scope: ((c as any).scope === "monthly" ? "monthly" : "recurring") as "recurring" | "monthly",
                          percentage_base: ((c as any).percentage_base === "gross" ? "gross" : "basic") as "basic" | "gross",
                        });
                        setCreateComponentOpen(true);
                      }}
                    >
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="text-destructive hover:bg-destructive/10"
                      onClick={() =>
                        confirm(
                          t("payroll.deleteComponentConfirm", { name: c.name }),
                          async () => {
                            try {
                              await deleteComponent.mutateAsync(c.id);
                              if (editingComponentId === c.id) {
                                resetComponentForm();
                              }
                            } catch (e) {
                              // errors surfaced by hook/toast if any
                            }
                          },
                          { title: t("payroll.confirmDelete"), confirmText: t("common.delete"), type: "delete" }
                        )
                      }
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
              {components.length > 0 && (
                <div className="pt-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="text-sm text-muted-foreground">
                    {t("common.showing")}{" "}
                    <span className="font-semibold text-foreground">{(componentsPage - 1) * componentsPerPage + 1}</span> {t("common.to")}{" "}
                    <span className="font-semibold text-foreground">{Math.min(componentsPage * componentsPerPage, components.length)}</span> {t("common.of")}{" "}
                    <span className="font-semibold text-foreground">{components.length}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      value={componentsPerPage.toString()}
                      onValueChange={(value) => {
                        setComponentsPerPage(Number(value));
                        setComponentsPage(1);
                      }}
                    >
                      <SelectTrigger className="h-8 w-[110px] text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="5">{t("common.perPage", { n: 5 })}</SelectItem>
                        <SelectItem value="10">{t("common.perPage", { n: 10 })}</SelectItem>
                        <SelectItem value="20">{t("common.perPage", { n: 20 })}</SelectItem>
                        <SelectItem value="50">{t("common.perPage", { n: 50 })}</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button variant="outline" size="sm" className="gap-1" onClick={() => setComponentsPage((p) => Math.max(1, p - 1))} disabled={componentsPage === 1}>
                      <ChevronLeft className="w-4 h-4" />
                      <span className="hidden sm:inline">{t("common.previous")}</span>
                    </Button>
                    <div className="flex items-center gap-1">
                      {getPageItems(componentsPage, totalComponentsPages).map((page, index) =>
                        page === "ellipsis" ? (
                          <span key={`comp-ellipsis-${index}`} className="flex h-9 w-9 items-center justify-center text-muted-foreground">...</span>
                        ) : (
                          <Button
                            key={`comp-page-${page}`}
                            variant={componentsPage === page ? "default" : "outline"}
                            size="sm"
                            className="min-w-[2.5rem]"
                            onClick={() => setComponentsPage(page)}
                          >
                            {page}
                          </Button>
                        )
                      )}
                    </div>
                    <Button variant="outline" size="sm" className="gap-1" onClick={() => setComponentsPage((p) => Math.min(totalComponentsPages, p + 1))} disabled={componentsPage === totalComponentsPages}>
                      <span className="hidden sm:inline">{t("common.next")}</span>
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

        {tab === "employee-salaries" && (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>{t("payroll.employeeSalaries")}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-center gap-3">
                <Input
                  placeholder={t("payroll.searchEllipsis")}
                  value={salarySearch}
                  onChange={(e) => setSalarySearch(e.target.value)}
                  className="lg:flex-1"
                />
                <Button className="gradient-primary text-primary-foreground shadow-glow w-full sm:w-auto lg:ml-auto" onClick={() => setAddSalaryOpen(true)}>
                  <Plus className="w-4 h-4 mr-1" />
                  {t("payroll.addSalary")}
                </Button>
              </div>
              <div className="lg:hidden space-y-3">
                {paginatedEmployeeSalaries.map((s: any, idx: number) => (
                  <div key={s.id} className="border rounded-md p-3 space-y-3 bg-card">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold break-words">{s.full_name}</p>
                        <p className="text-xs text-muted-foreground">#{(employeeSalariesPage - 1) * employeeSalariesPerPage + idx + 1}</p>
                      </div>
                      <Badge className={s.status === "active" ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}>
                        {s.status === "active" ? t("common.active") : t("common.inactive")}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="text-muted-foreground">{t("payroll.basicSalary")}</p>
                        <p className="font-semibold">{Number(s.basic_salary || 0).toFixed(2)}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">{t("common.createdAt")}</p>
                        <p className="font-medium">{String(s.created_at || "").slice(0, 10)}</p>
                      </div>
                    </div>
                    <div>
                      <p className="text-muted-foreground text-sm mb-1">{t("payroll.componentsColumn")}</p>
                      <div className="flex flex-wrap gap-1">
                        {(s.components || []).slice(0, 6).map((sc: any) => (
                          <Badge
                            key={sc.id}
                            className={sc.type === "earning" ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}
                          >
                            {componentMap.get(sc.component_id)?.name || sc.component_name}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button size="icon" variant="ghost" onClick={() => { setSelectedSalary(s); setViewSalaryOpen(true); }}>
                        <Eye className="w-4 h-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          setSelectedSalary(s);
                          setEditSalaryForm({
                            id: s.id,
                            employee_id: s.employee_id,
                            basic_salary: String(Number(s.basic_salary || 0)),
                            status: s.status || "active",
                            notes: s.notes || "Salary setup for employee",
                          });
                          const activeComponents = recurringComponents.filter((c) => c.is_active);
                          const existingAssigned = (s.components || []) as any[];
                          const initial: Record<string, { checked: boolean; value: string }> = {};
                          for (const c of activeComponents) {
                            const found = existingAssigned.find((x: any) => x.component_id === c.id);
                            initial[c.id] = {
                              checked: !!found,
                              value: found && found.value != null && found.value !== "" ? String(Number(found.value)) : "",
                            };
                          }
                          setEditComponentStates(initial);
                          setEditSalaryOpen(true);
                        }}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => deleteEmployeeSalary.mutate(s.id)}>
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden lg:block overflow-auto border rounded-md">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40">
                    <tr>
                      <th className="text-left p-3">{t("common.sl")}</th>
                      <th className="text-left p-3">{t("payroll.employeeColumn")}</th>
                      <th className="text-left p-3">{t("payroll.basicSalary")}</th>
                      <th className="text-left p-3">{t("payroll.componentsColumn")}</th>
                      <th className="text-left p-3">{t("common.status")}</th>
                      <th className="text-left p-3">{t("common.createdAt")}</th>
                      <th className="text-right p-3">{t("common.actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedEmployeeSalaries.map((s: any, idx: number) => (
                      <tr key={s.id} className="border-t">
                        <td className="p-3">{(employeeSalariesPage - 1) * employeeSalariesPerPage + idx + 1}</td>
                        <td className="p-3">{s.full_name}</td>
                        <td className="p-3">{Number(s.basic_salary || 0).toFixed(2)}</td>
                        <td className="p-3">
                          <div className="flex flex-wrap gap-1">
                            {(s.components || []).slice(0, 6).map((sc: any) => (
                              <Badge
                                key={sc.id}
                                className={sc.type === "earning" ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}
                              >
                                {componentMap.get(sc.component_id)?.name || sc.component_name}
                              </Badge>
                            ))}
                          </div>
                        </td>
                        <td className="p-3">
                          <Badge className={s.status === "active" ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}>
                            {s.status === "active" ? t("common.active") : t("common.inactive")}
                          </Badge>
                        </td>
                        <td className="p-3">{String(s.created_at || "").slice(0, 10)}</td>
                        <td className="p-3">
                          <div className="flex justify-end gap-2">
                            <Button size="icon" variant="ghost" onClick={() => { setSelectedSalary(s); setViewSalaryOpen(true); }}>
                              <Eye className="w-4 h-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => {
                                setSelectedSalary(s);
                                setEditSalaryForm({
                                  id: s.id,
                                  employee_id: s.employee_id,
                                  basic_salary: String(Number(s.basic_salary || 0)),
                                  status: s.status || "active",
                                  notes: s.notes || "Salary setup for employee",
                                });
                                // Initialize component edit state using current active components and existing assigned ones
                                const activeComponents = recurringComponents.filter((c) => c.is_active);
                                const existingAssigned = (s.components || []) as any[];
                                const initial: Record<string, { checked: boolean; value: string }> = {};
                                for (const c of activeComponents) {
                                  const found = existingAssigned.find((x: any) => x.component_id === c.id);
                                  initial[c.id] = {
                                    checked: !!found,
                                    value:
                                      found && found.value != null && found.value !== ""
                                        ? String(Number(found.value))
                                        : "",
                                  };
                                }
                                setEditComponentStates(initial);
                                setEditSalaryOpen(true);
                              }}
                            >
                              <Pencil className="w-4 h-4" />
                            </Button>
                            <Button size="icon" variant="ghost" onClick={() => deleteEmployeeSalary.mutate(s.id)}>
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {employeeSalaryFiltered.length > 0 && (
                <div className="pt-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="text-sm text-muted-foreground">
                    {t("common.showing")}{" "}
                    <span className="font-semibold text-foreground">{(employeeSalariesPage - 1) * employeeSalariesPerPage + 1}</span> {t("common.to")}{" "}
                    <span className="font-semibold text-foreground">{Math.min(employeeSalariesPage * employeeSalariesPerPage, employeeSalaryFiltered.length)}</span> {t("common.of")}{" "}
                    <span className="font-semibold text-foreground">{employeeSalaryFiltered.length}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      value={employeeSalariesPerPage.toString()}
                      onValueChange={(value) => {
                        setEmployeeSalariesPerPage(Number(value));
                        setEmployeeSalariesPage(1);
                      }}
                    >
                      <SelectTrigger className="h-8 w-[110px] text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="5">{t("common.perPage", { n: 5 })}</SelectItem>
                        <SelectItem value="10">{t("common.perPage", { n: 10 })}</SelectItem>
                        <SelectItem value="20">{t("common.perPage", { n: 20 })}</SelectItem>
                        <SelectItem value="50">{t("common.perPage", { n: 50 })}</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button variant="outline" size="sm" className="gap-1" onClick={() => setEmployeeSalariesPage((p) => Math.max(1, p - 1))} disabled={employeeSalariesPage === 1}>
                      <ChevronLeft className="w-4 h-4" />
                      <span className="hidden sm:inline">{t("common.previous")}</span>
                    </Button>
                    <div className="flex items-center gap-1">
                      {getPageItems(employeeSalariesPage, totalEmployeeSalariesPages).map((page, index) =>
                        page === "ellipsis" ? (
                          <span key={`sal-ellipsis-${index}`} className="flex h-9 w-9 items-center justify-center text-muted-foreground">...</span>
                        ) : (
                          <Button
                            key={`sal-page-${page}`}
                            variant={employeeSalariesPage === page ? "default" : "outline"}
                            size="sm"
                            className="min-w-[2.5rem]"
                            onClick={() => setEmployeeSalariesPage(page)}
                          >
                            {page}
                          </Button>
                        )
                      )}
                    </div>
                    <Button variant="outline" size="sm" className="gap-1" onClick={() => setEmployeeSalariesPage((p) => Math.min(totalEmployeeSalariesPages, p + 1))} disabled={employeeSalariesPage === totalEmployeeSalariesPages}>
                      <span className="hidden sm:inline">{t("common.next")}</span>
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Dialog open={addSalaryOpen} onOpenChange={setAddSalaryOpen}>
            <DialogContent className={POPUP_TEMPLATE_CLASS}>
              <DialogHeader><DialogTitle>{t("payroll.addEmployeeSalary")}</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="font-medium">{t("payroll.employeeLabel")} <span className="text-destructive">*</span></Label>
                  <Select
                    value={salaryForm.employee_id}
                    onValueChange={(v) => setSalaryForm((p) => ({ ...p, employee_id: v }))}
                  >
                    <SelectTrigger className="h-10 w-full"><SelectValue placeholder={t("common.selectEmployee")} /></SelectTrigger>
                    <SelectContent>
                      {employees.map((e) => (
                        <SelectItem key={e.id} value={e.id}>{e.full_name} ({e.employee_id})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="font-medium">{t("payroll.basicSalary")}</Label>
                  <Input
                    type="number"
                    className="h-10"
                    value={salaryForm.basic_salary}
                    onChange={(e) => setSalaryForm((p) => ({ ...p, basic_salary: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="font-medium">{t("payroll.salaryComponents")}</Label>
                {/* Selected tags */}
                <div className="flex flex-wrap gap-2">
                  {components
                    .filter((c) => addSalaryComponentIds.includes(c.id))
                    .map((c) => (
                      <Badge
                        key={c.id}
                        className={c.type === "earning" ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}
                      >
                        {c.type === "earning" ? "+ " : "− "}{c.name}
                        <button
                          type="button"
                          className="ml-1 hover:opacity-80"
                          onClick={() =>
                            setAddSalaryComponentIds((prev) => prev.filter((id) => id !== c.id))
                          }
                          aria-label={`Remove ${c.name}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                {/* Search + voice */}
                <div className="relative">
                  <Input
                    placeholder={t("payroll.searchComponentsVoice")}
                    value={addComponentSearch}
                    onChange={(e) => setAddComponentSearch(e.target.value)}
                    className="h-9 pr-10"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                    onClick={() => startVoiceSearch("add")}
                    title={t("payroll.voiceSearch")}
                  >
                    {isListeningAdd ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </Button>
                </div>
                {/* Multi-select list with checkboxes */}
                <div className="border rounded-md p-2 max-h-48 overflow-auto space-y-2">
                  {components
                    .filter((c) => c.is_active)
                    .filter((c) => {
                      const q = addComponentSearch.trim().toLowerCase();
                      return !q || c.name.toLowerCase().includes(q);
                    })
                    .map((c) => (
                      <label key={c.id} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={addSalaryComponentIds.includes(c.id)}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setAddSalaryComponentIds((prev) =>
                              checked ? [...prev, c.id] : prev.filter((id) => id !== c.id)
                            );
                          }}
                        />
                        <span className="flex-1">
                          <span className={c.type === "earning" ? "text-success" : "text-destructive"}>
                            {c.type === "earning" ? "+" : "−"}
                          </span>{" "}
                          {c.name}{" "}
                          <span className="text-muted-foreground">
                            ({c.calculation_type === "percentage" ? `${c.value}%` : `৳${c.value}`})
                          </span>
                        </span>
                      </label>
                    ))}
                </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="font-medium">{t("payroll.isActive")}</Label>
                  <Select value={salaryForm.status} onValueChange={(v) => setSalaryForm((p) => ({ ...p, status: v }))}>
                    <SelectTrigger className="h-10 w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">{t("common.yes")}</SelectItem>
                      <SelectItem value="inactive">{t("common.no")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="font-medium">{t("common.notes")}</Label>
                  <Textarea
                    className="h-10"
                    value={salaryForm.notes}
                    onChange={(e) => setSalaryForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder={t("payroll.placeholderSalaryNotes")}
                    rows={3}
                  />
                </div>
              </div>
              {/* Live totals preview */}
              <div className="rounded-md border p-3 bg-muted/30 mt-2">
                {(() => {
                  const base = Number(salaryForm.basic_salary || 0);
                  const totals = computeTotals(base, addSalaryComponentIds);
                  return (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
                      <div>
                        <p className="text-muted-foreground">{t("payroll.basicSalary")}</p>
                        <p className="font-semibold">৳{base.toFixed(2)}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">{t("payroll.earnings")}</p>
                        <p className="font-semibold text-success">+ ৳{totals.earnings.toFixed(2)}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">{t("payroll.deductions")}</p>
                        <p className="font-semibold text-destructive">− ৳{totals.deductions.toFixed(2)}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">{t("payroll.netPay")}</p>
                        <p className="font-bold text-primary">৳{totals.net.toFixed(2)}</p>
                      </div>
                    </div>
                  );
                })()}
              </div>
              <DialogFooter className="flex-col-reverse sm:flex-row gap-2">
                <Button variant="outline" onClick={() => setAddSalaryOpen(false)} className="w-full sm:w-auto">{t("common.cancel")}</Button>
                <Button
                  onClick={async () => {
                    if (!salaryForm.employee_id) return;
                    await upsertSalary.mutateAsync({
                      employee_id: salaryForm.employee_id,
                      basic_salary: Number(salaryForm.basic_salary || 0),
                      status: salaryForm.status,
                      notes: salaryForm.notes || null,
                      components: addSalaryComponentIds.map((id) => ({ component_id: id })),
                    });
                    setSalaryForm({ employee_id: "", basic_salary: "", status: "active", notes: "" });
                    setAddSalaryComponentIds([]);
                    setAddSalaryOpen(false);
                  }}
                  className="w-full sm:w-auto"
                >
                  {t("common.save")}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={viewSalaryOpen} onOpenChange={setViewSalaryOpen}>
            <DialogContent className={POPUP_TEMPLATE_CLASS}>
              <DialogHeader><DialogTitle>{t("payroll.viewEmployeeSalary")}</DialogTitle></DialogHeader>
              {selectedSalary && (
                <div className="space-y-3">
                  <div>
                    <Label>{t("payroll.employeeLabel")}</Label>
                    <Input value={selectedSalary.full_name || ""} readOnly />
                  </div>
                  <div>
                    <Label>{t("payroll.basicSalary")}</Label>
                    <Input value={String(selectedSalary.basic_salary || "")} readOnly />
                  </div>
                  <div>
                    <Label>{t("payroll.salaryComponents")}</Label>
                        <div className="flex flex-wrap gap-2">
                          {(selectedSalary.components || []).map((c: any) => (
                            <Badge
                              key={c.id || c.component_id}
                              className={c.type === "earning" ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}
                            >
                              {c.component_name || t("payroll.component")}
                            </Badge>
                          ))}
                        </div>
                  </div>
                  <div>
                    <Label>{t("payroll.isActive")}</Label>
                    <Input value={selectedSalary.status === "active" ? t("common.yes") : t("common.no")} readOnly />
                  </div>
                  <div>
                    <Label>{t("common.notes")}</Label>
                    <Input value={selectedSalary.notes || t("payroll.placeholderSalaryNotes")} readOnly />
                  </div>
                </div>
              )}
              <DialogFooter className="flex-col sm:flex-row gap-2">
                <Button variant="outline" onClick={() => setViewSalaryOpen(false)} className="w-full sm:w-auto">{t("common.cancel")}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={editSalaryOpen} onOpenChange={setEditSalaryOpen}>
            <DialogContent className={POPUP_TEMPLATE_CLASS}>
              <DialogHeader><DialogTitle>{t("payroll.editEmployeeSalary")}</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div>
                  <Label>{t("payroll.employeeLabel")}</Label>
                  {/* Show the specific employee being edited; lock the field to avoid changing target */}
                  <Input value={selectedSalary?.full_name || (employees.find(e => e.id === editSalaryForm.employee_id)?.full_name || "")} readOnly />
                </div>
                <div>
                  <Label>{t("payroll.basicSalary")}</Label>
                  <Input value={editSalaryForm.basic_salary} onChange={(e) => setEditSalaryForm((p) => ({ ...p, basic_salary: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>{t("payroll.salaryComponents")}</Label>
                  {/* Selected tags for edit */}
                  <div className="flex flex-wrap gap-2 mb-2">
                    {components
                      .filter((c) => c.is_active)
                      .filter((c) => editComponentStates[c.id]?.checked)
                      .map((c) => (
                        <Badge
                          key={c.id}
                          className={c.type === "earning" ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}
                        >
                          {c.type === "earning" ? "+ " : "− "}{c.name}
                          <button
                            type="button"
                            className="ml-1 hover:opacity-80"
                            onClick={() =>
                              setEditComponentStates((prev) => ({
                                ...prev,
                                [c.id]: { checked: false, value: "" },
                              }))
                            }
                            aria-label={`Remove ${c.name}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </Badge>
                      ))}
                  </div>
                  {/* Search + voice */}
                  <div className="relative mb-2">
                    <Input
                      placeholder={t("payroll.searchComponentsVoice")}
                      value={editComponentSearch}
                      onChange={(e) => setEditComponentSearch(e.target.value)}
                      className="h-9 pr-10"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                      onClick={() => startVoiceSearch("edit")}
                      title={t("payroll.voiceSearch")}
                    >
                      {isListeningEdit ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    </Button>
                  </div>
                  <div className="border rounded-md p-2 max-h-56 overflow-auto space-y-2">
                    {components
                      .filter((c) => c.is_active)
                      .filter((c) => {
                        const q = editComponentSearch.trim().toLowerCase();
                        return !q || c.name.toLowerCase().includes(q);
                      })
                      .map((c) => {
                        const st = editComponentStates[c.id] || { checked: false, value: "" };
                        return (
                          <div key={c.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 text-sm rounded-md border p-2">
                            <input
                              type="checkbox"
                              className="mt-1"
                              checked={!!st.checked}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setEditComponentStates((prev) => ({
                                  ...prev,
                                  [c.id]: { checked, value: prev[c.id]?.value ?? "" },
                                }));
                              }}
                            />
                            <div className="min-w-0">
                              <p className="font-medium break-words">{c.name}</p>
                              <p className="text-muted-foreground break-words">
                                ({c.calculation_type === "percentage" ? `${Number(c.value).toFixed(2)}%` : `৳${Number(c.value).toFixed(2)}`})
                              </p>
                            </div>
                            <div className="col-span-2">
                              <Input
                                placeholder={c.calculation_type === "percentage" ? t("payroll.overridePercent") : t("payroll.overrideTaka")}
                                type="number"
                                value={st.value}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setEditComponentStates((prev) => ({
                                    ...prev,
                                    [c.id]: { checked: prev[c.id]?.checked ?? false, value: v },
                                  }));
                                }}
                                className="h-8 w-full sm:w-36"
                                disabled={!st.checked}
                              />
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
                <div>
                  <Label>{t("common.status")}</Label>
                  <Select value={editSalaryForm.status} onValueChange={(v) => setEditSalaryForm((p) => ({ ...p, status: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">{t("common.active")}</SelectItem>
                      <SelectItem value="inactive">{t("common.inactive")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>{t("common.notes")}</Label>
                  <Input value={editSalaryForm.notes} onChange={(e) => setEditSalaryForm((p) => ({ ...p, notes: e.target.value }))} />
                </div>
              </div>
              <DialogFooter className="flex-col-reverse sm:flex-row gap-2">
                <Button variant="outline" onClick={() => setEditSalaryOpen(false)} className="w-full sm:w-auto">{t("common.cancel")}</Button>
                <Button
                  onClick={async () => {
                    // Build components payload from current edit selections
                    const componentsPayload = Object.entries(editComponentStates)
                      .filter(([, v]) => v.checked)
                      .map(([component_id, v]) => ({
                        component_id,
                        value: v.value !== "" ? Number(v.value) : null,
                      }));
                    await updateEmployeeSalary.mutateAsync({
                      id: editSalaryForm.id,
                      payload: {
                        employee_id: editSalaryForm.employee_id,
                        basic_salary: Number(editSalaryForm.basic_salary || 0),
                        status: editSalaryForm.status,
                        notes: editSalaryForm.notes,
                        components: componentsPayload,
                      },
                    });
                    setEditSalaryOpen(false);
                  }}
                  className="w-full sm:w-auto"
                >
                  {t("common.update")}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={addComponentOpen} onOpenChange={setAddComponentOpen}>
            <DialogContent>
              <DialogHeader><DialogTitle>{t("payroll.addComponentToEmployee")}</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div>
                  <Label>{t("payroll.employeeSalary")}</Label>
                  <Select value={addComponentForm.employee_salary_id} onValueChange={(v) => setAddComponentForm((p) => ({ ...p, employee_salary_id: v }))}>
                    <SelectTrigger><SelectValue placeholder={t("payroll.selectEmployeeSalary")} /></SelectTrigger>
                    <SelectContent>
                      {employeeSalaries.map((s: any) => (
                        <SelectItem key={s.id} value={s.id}>{s.full_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>{t("payroll.component")}</Label>
                  <Select value={addComponentForm.component_id} onValueChange={(v) => setAddComponentForm((p) => ({ ...p, component_id: v }))}>
                    <SelectTrigger><SelectValue placeholder={t("payroll.selectComponent")} /></SelectTrigger>
                    <SelectContent>
                      {recurringComponents.filter((c) => c.is_active).map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>{t("payroll.valueOverride")}</Label>
                  <Input value={addComponentForm.value} onChange={(e) => setAddComponentForm((p) => ({ ...p, value: e.target.value }))} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setAddComponentOpen(false)}>{t("common.cancel")}</Button>
                <Button
                  onClick={async () => {
                    const salary = employeeSalaries.find((s: any) => s.id === addComponentForm.employee_salary_id);
                    if (!salary) return;
                    const existingComponents = (salary.components || []).map((c: any) => ({ component_id: c.component_id, value: c.value }));
                    const withoutCurrent = existingComponents.filter((c: any) => c.component_id !== addComponentForm.component_id);
                    withoutCurrent.push({
                      component_id: addComponentForm.component_id,
                      value: addComponentForm.value ? Number(addComponentForm.value) : null,
                    });
                    await updateEmployeeSalary.mutateAsync({
                      id: salary.id,
                      payload: {
                        basic_salary: Number(salary.basic_salary || 0),
                        status: salary.status || "active",
                        notes: salary.notes || null,
                        components: withoutCurrent,
                      },
                    });
                    setAddComponentForm({ employee_salary_id: "", component_id: "", value: "" });
                    setAddComponentOpen(false);
                  }}
                >
                  {t("payroll.addComponentBtn")}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      )}

        {tab === "runs" && (
        <div className="space-y-6">
          <div className="pt-2 flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
              <Input placeholder={t("payroll.searchRuns")} value={runFilters.search} onChange={(e) => setRunFilters((p) => ({ ...p, search: e.target.value }))} />
              <Select value={runFilters.frequency} onValueChange={(v) => setRunFilters((p) => ({ ...p, frequency: v }))}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("payroll.allFrequency")}</SelectItem>
                  <SelectItem value="weekly">{t("payroll.weekly")}</SelectItem>
                  <SelectItem value="biweekly">{t("payroll.biweekly")}</SelectItem>
                  <SelectItem value="monthly">{t("common.monthly")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button className="gradient-primary text-primary-foreground shadow-glow w-full sm:w-auto lg:ml-auto" onClick={() => setAddRunOpen(true)}>
              <Plus className="w-4 h-4 mr-1" /> {t("payroll.addPayrollRun")}
            </Button>
          </div>

          <Dialog open={addRunOpen} onOpenChange={setAddRunOpen}>
            <DialogContent className={POPUP_TEMPLATE_CLASS}>
              <DialogHeader>
                <DialogTitle>{t("payroll.addPayrollRun")}</DialogTitle>
                <DialogDescription>
                  {t("payroll.runDialogDesc")}
                </DialogDescription>
              </DialogHeader>
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <Label>{t("payroll.runTitle")} <span className="text-destructive">*</span></Label>
                  <Input placeholder={t("payroll.runTitle")} value={runForm.title} onChange={(e) => setRunForm((p) => ({ ...p, title: e.target.value }))} />
                </div>
                <div>
                  <Label>{t("payroll.payrollFrequency")} <span className="text-destructive">*</span></Label>
                  <Select value={runForm.frequency} onValueChange={(v) => setRunForm((p) => ({ ...p, frequency: v }))}>
                    <SelectTrigger><SelectValue placeholder={t("payroll.selectPayrollFrequency")} /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="weekly">{t("payroll.weekly")}</SelectItem>
                      <SelectItem value="biweekly">{t("payroll.biweekly")}</SelectItem>
                      <SelectItem value="monthly">{t("common.monthly")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label>{t("payroll.payPeriodStart")} <span className="text-destructive">*</span></Label>
                    <Input type="date" value={runForm.pay_period_start} onChange={(e) => setRunForm((p) => ({ ...p, pay_period_start: e.target.value }))} />
                  </div>
                  <div>
                    <Label>{t("payroll.payPeriodEnd")} <span className="text-destructive">*</span></Label>
                    <Input type="date" value={runForm.pay_period_end} onChange={(e) => setRunForm((p) => ({ ...p, pay_period_end: e.target.value }))} />
                  </div>
                </div>
              <div className="flex items-start sm:items-center justify-between gap-3 rounded-md border p-3">
                <div>
                  <Label className="block">{t("payroll.includeAttendanceCalc")}</Label>
                  <div className="text-xs text-muted-foreground mt-1">
                    {t("payroll.includeAttendanceHint")}
                  </div>
                </div>
                <Switch
                  checked={!!runForm.includeAttendance}
                  onCheckedChange={(v) => setRunForm((p) => ({ ...p, includeAttendance: !!v }))}
                />
              </div>
                <div>
                  <Label>{t("payroll.payDateLabel")} <span className="text-destructive">*</span></Label>
                  <Input type="date" value={runForm.pay_date} onChange={(e) => setRunForm((p) => ({ ...p, pay_date: e.target.value }))} />
                </div>
                <div>
                  <Label>{t("common.notes")}</Label>
                  <Textarea placeholder={t("common.notes")} value={runForm.notes} onChange={(e) => setRunForm((p) => ({ ...p, notes: e.target.value }))} />
                </div>
              </div>
              <DialogFooter className="flex-col-reverse sm:flex-row gap-2">
                <Button variant="outline" onClick={() => setAddRunOpen(false)} className="w-full sm:w-auto">{t("common.cancel")}</Button>
                <Button
                  className="w-full sm:w-auto gradient-primary text-primary-foreground shadow-glow"
                  onClick={async () => {
                    if (!runForm.title || !runForm.pay_period_start || !runForm.pay_period_end || !runForm.pay_date) return;
                    try {
                    await createRun.mutateAsync({
                      ...runForm,
                      includeAttendance: !!runForm.includeAttendance,
                    });
                      setRunForm({
                        title: "",
                        frequency: "monthly",
                        pay_period_start: "",
                        pay_period_end: "",
                        pay_date: "",
                      notes: "",
                      includeAttendance: false,
                      });
                      setAddRunOpen(false);
                    } catch {
                      // error toast handled in hook
                    }
                  }}
                >
                  {t("common.save")}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <div className="space-y-3">
            <h2 className="text-lg font-semibold">{t("payroll.runsTitle")}</h2>
            <div className="lg:hidden space-y-3">
              {paginatedRuns.map((r, idx) => (
                <div key={r.id} className="border rounded-md p-3 bg-card space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold break-words">{r.title}</p>
                      <p className="text-xs text-muted-foreground">#{(runsPage - 1) * runsPerPage + idx + 1}</p>
                    </div>
                    <Badge className={r.status === "completed" ? "bg-success/10 text-success" : "bg-info/10 text-info"}>
                      {r.status === "completed" ? t("payroll.completed") : r.status}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-muted-foreground">{t("common.frequency")}</p>
                      <p className="font-medium">{r.frequency?.charAt(0).toUpperCase() + r.frequency?.slice(1)}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">{t("payroll.payDateLabel")}</p>
                      <p className="font-medium">{String(r.pay_date).slice(0, 10)}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">{t("payroll.grossPay")}</p>
                      <p className="font-semibold text-success">{Number(r.gross_pay).toFixed(2)}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">{t("payroll.netPay")}</p>
                      <p className="font-semibold text-primary">{Number(r.net_pay).toFixed(2)}</p>
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    <p>{String(r.pay_period_start).slice(0, 10)}</p>
                    <p>{t("common.to")} {String(r.pay_period_end).slice(0, 10)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="icon" variant="ghost" onClick={() => navigate(`/payroll/run/${r.id}`)}>
                      <Eye className="w-4 h-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={async () => {
                        try {
                          await generateRunPayslips.mutateAsync(r.id as string);
                          navigate(`/payroll/payslips?runId=${r.id}`);
                        } catch {}
                      }}
                      title={t("payroll.generatePayslipsTitle")}
                    >
                      <FileText className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
              {runs.length === 0 && (
                <div className="p-6 text-center text-muted-foreground border rounded-md">{t("payroll.noRunsYet")}</div>
              )}
            </div>
            <div className="hidden lg:block overflow-auto border rounded-md">
              <table className="w-full text-sm">
                <thead className="bg-muted/40">
                  <tr>
                    <th className="text-left p-3">{t("common.sl")}</th>
                    <th className="text-left p-3">{t("payroll.runTitle")}</th>
                    <th className="text-left p-3">{t("common.frequency")}</th>
                    <th className="text-left p-3">{t("payroll.payPeriod")}</th>
                    <th className="text-left p-3">{t("payroll.payDateLabel")}</th>
                    <th className="text-left p-3">{t("payroll.employeesColumn")}</th>
                    <th className="text-left p-3">{t("payroll.grossPay")}</th>
                    <th className="text-left p-3">{t("payroll.netPay")}</th>
                    <th className="text-left p-3">{t("common.status")}</th>
                    <th className="text-right p-3">{t("common.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedRuns.map((r, idx) => (
                    <tr key={r.id} className="border-t">
                      <td className="p-3">{(runsPage - 1) * runsPerPage + idx + 1}</td>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <span>{r.title}</span>
                          {r.include_attendance === true && (
                            <Badge className="bg-primary/10 text-primary">{t("payroll.attendanceBadge")}</Badge>
                          )}
                        </div>
                      </td>
                      <td className="p-3">
                        <Badge className="bg-info/10 text-info">{
                          r.frequency?.charAt(0).toUpperCase() + r.frequency?.slice(1)
                        }</Badge>
                      </td>
                      <td className="p-3 text-muted-foreground">
                        <div>{String(r.pay_period_start).slice(0, 10)}</div>
                        <div>{t("common.to")} {String(r.pay_period_end).slice(0, 10)}</div>
                      </td>
                      <td className="p-3 font-semibold">{String(r.pay_date).slice(0, 10)}</td>
                      <td className="p-3">{r.total_employees}</td>
                      <td className="p-3 text-success font-semibold">{Number(r.gross_pay).toFixed(2)}</td>
                      <td className="p-3 text-primary font-semibold">{Number(r.net_pay).toFixed(2)}</td>
                      <td className="p-3">
                        <Badge className={r.status === "completed" ? "bg-success/10 text-success" : "bg-info/10 text-info"}>
                          {r.status === "completed" ? t("payroll.completed") : r.status}
                        </Badge>
                      </td>
                      <td className="p-3">
                        <div className="flex justify-end gap-2">
                          <Button size="icon" variant="ghost" onClick={() => navigate(`/payroll/run/${r.id}`)}>
                            <Eye className="w-4 h-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={async () => {
                              try {
                                await generateRunPayslips.mutateAsync(r.id as string);
                                navigate(`/payroll/payslips?runId=${r.id}`);
                              } catch {}
                            }}
                            title={t("payroll.generatePayslipsTitle")}
                          >
                            <FileText className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {runs.length === 0 && (
                <div className="p-6 text-center text-muted-foreground">{t("payroll.noRunsYet")}</div>
              )}
            </div>
            {runs.length > 0 && (
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-2">
                <div className="text-sm text-muted-foreground">
                  {t("common.showing")}{" "}
                  <span className="font-semibold text-foreground">{(runsPage - 1) * runsPerPage + 1}</span> {t("common.to")}{" "}
                  <span className="font-semibold text-foreground">{Math.min(runsPage * runsPerPage, totalRuns)}</span> {t("common.of")}{" "}
                  <span className="font-semibold text-foreground">{totalRuns}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Select
                    value={runsPerPage.toString()}
                    onValueChange={(value) => {
                      setRunsPerPage(Number(value));
                      setRunsPage(1);
                    }}
                  >
                    <SelectTrigger className="h-8 w-[110px] text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="5">{t("common.perPage", { n: 5 })}</SelectItem>
                      <SelectItem value="10">{t("common.perPage", { n: 10 })}</SelectItem>
                      <SelectItem value="20">{t("common.perPage", { n: 20 })}</SelectItem>
                      <SelectItem value="50">{t("common.perPage", { n: 50 })}</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1"
                    onClick={() => setRunsPage((p) => Math.max(1, p - 1))}
                    disabled={runsPage === 1}
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span className="hidden sm:inline">{t("common.previous")}</span>
                  </Button>
                  <div className="flex items-center gap-1">
                    {getPageItems(runsPage, totalRunsPages).map((page, index) =>
                      page === "ellipsis" ? (
                        <span key={`run-ellipsis-${index}`} className="flex h-9 w-9 items-center justify-center text-muted-foreground">...</span>
                      ) : (
                        <Button
                          key={`run-page-${page}`}
                          variant={runsPage === page ? "default" : "outline"}
                          size="sm"
                          className="min-w-[2.5rem]"
                          onClick={() => setRunsPage(page)}
                        >
                          {page}
                        </Button>
                      )
                    )}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1"
                    onClick={() => setRunsPage((p) => Math.min(totalRunsPages, p + 1))}
                    disabled={runsPage === totalRunsPages}
                  >
                    <span className="hidden sm:inline">{t("common.next")}</span>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "monthly-bonuses" && <MonthlyBonusesSection />}

        {tab === "payslips" && (
        <div className="space-y-4">
          <Card>
            <CardContent className="pt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <Input
                placeholder={t("payroll.searchPayslip")}
                value={payslipFilters.search}
                onChange={(e) => setPayslipFilters((p) => ({ ...p, search: e.target.value }))}
              />
              <Select value={payslipFilters.status} onValueChange={(v) => setPayslipFilters((p) => ({ ...p, status: v }))}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("common.allStatuses")}</SelectItem>
                  <SelectItem value="generated">{t("payroll.generated")}</SelectItem>
                  <SelectItem value="downloaded">{t("payroll.downloaded")}</SelectItem>
                </SelectContent>
              </Select>
              <Input type="date" value={payslipFilters.from} onChange={(e) => setPayslipFilters((p) => ({ ...p, from: e.target.value }))} />
              <Input type="date" value={payslipFilters.to} onChange={(e) => setPayslipFilters((p) => ({ ...p, to: e.target.value }))} />
            </CardContent>
          </Card>

          {(() => {
            // Determine which group should be initially open from ?runId=
            const qs = new URLSearchParams(location.search);
            const openFromQuery = qs.get("runId") || "";

            const currency = (n: any) => Number(n || 0).toFixed(2);

            return (
              <div className="space-y-4">
                {paginatedPayslipGroups.map((g) => (
                  <details key={g.runId} open={openFromQuery && g.runId === openFromQuery} className="group rounded-md border bg-card">
                    <summary className="cursor-pointer select-none list-none">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4">
                        <div className="flex items-start gap-3 min-w-0">
                          <ChevronRight className="w-4 h-4 transition-transform group-open:rotate-90 text-foreground/70" />
                          <div className="min-w-0">
                            <div className="font-semibold text-base sm:text-lg text-primary break-words">{g.title}</div>
                            <div className="text-xs text-muted-foreground break-words">
                              {g.payPeriod} · {t("payroll.payDateColon")} {g.payDate}
                            </div>
                            <Badge className="bg-accent text-accent-foreground mt-2">
                              {t("payroll.payslipCount", { count: g.items.length })}
                            </Badge>
                          </div>
                        </div>
                        <div className="text-sm sm:text-right">
                          <span className="text-muted-foreground mr-2">{t("payroll.totalNet")}</span>
                          <span className="font-semibold text-primary">{currency(g.totals.net)}</span>
                        </div>
                      </div>
                    </summary>
                    <div className="mt-0 border-t p-0">
                      <div className="lg:hidden p-3 space-y-3">
                        {g.items.map((p: any) => (
                          <div key={p.id} className="rounded-md border p-3 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-medium break-words">{p.full_name || p.employee_id}</p>
                                <p className="text-xs text-muted-foreground break-all">{p.payslip_number}</p>
                              </div>
                              <Badge className={p.status === "downloaded" ? "bg-success/10 text-success" : "bg-primary/10 text-primary"}>
                                {p.status}
                              </Badge>
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {String(p.pay_period_start).slice(0,10)} - {String(p.pay_period_end).slice(0,10)}
                            </div>
                            <div className="grid grid-cols-3 gap-2 text-xs">
                              <div>
                                <p className="text-muted-foreground">{t("payroll.gross")}</p>
                                <p className="font-medium">{currency(p.gross_pay)}</p>
                              </div>
                              <div>
                                <p className="text-muted-foreground">{t("payroll.deductions")}</p>
                                <p className="font-medium text-destructive">{currency(p.deductions_total)}</p>
                              </div>
                              <div>
                                <p className="text-muted-foreground">{t("payroll.net")}</p>
                                <p className="font-semibold text-primary">{currency(p.net_pay)}</p>
                              </div>
                            </div>
                            <Button
                              size="sm"
                              variant="secondary"
                              className="w-full"
                              onClick={async () => {
                                const pdfUrl = payrollService.payslipPdfUrl(p.id);
                                const resp = await fetch(pdfUrl, { credentials: "include" });
                                if (!resp.ok) return;
                                const blob = await resp.blob();
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement("a");
                                a.href = url;
                                a.download = `${p.payslip_number}.pdf`;
                                document.body.appendChild(a);
                                a.click();
                                a.remove();
                                URL.revokeObjectURL(url);
                                markDownloaded.mutate(p.id);
                              }}
                            >
                              {t("payroll.downloadPdf")}
                            </Button>
                          </div>
                        ))}
                      </div>
                      <div className="hidden lg:block overflow-auto">
                        <table className="w-full text-sm">
                          <thead className="bg-accent/20">
                            <tr>
                              <th className="text-left p-3">{t("payroll.payslipNo")}</th>
                              <th className="text-left p-3">{t("payroll.employeeColumn")}</th>
                              <th className="text-left p-3">{t("payroll.payPeriod")}</th>
                              <th className="text-left p-3">{t("payroll.payDateLabel")}</th>
                              <th className="text-right p-3">{t("payroll.gross")}</th>
                              <th className="text-right p-3">{t("payroll.deductions")}</th>
                              <th className="text-right p-3">{t("payroll.net")}</th>
                              <th className="text-right p-3">{t("common.status")}</th>
                              <th className="text-right p-3">{t("common.actions")}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {g.items.map((p: any) => (
                              <tr key={p.id} className="border-t hover:bg-accent/10">
                                <td className="p-3 font-medium">{p.payslip_number}</td>
                                <td className="p-3">{p.full_name || p.employee_id}</td>
                                <td className="p-3 text-muted-foreground">{String(p.pay_period_start).slice(0,10)} - {String(p.pay_period_end).slice(0,10)}</td>
                                <td className="p-3">{String(p.pay_date).slice(0,10)}</td>
                                <td className="p-3 text-right">{currency(p.gross_pay)}</td>
                                <td className="p-3 text-right text-destructive">{currency(p.deductions_total)}</td>
                                <td className="p-3 text-right text-primary font-semibold">{currency(p.net_pay)}</td>
                                <td className="p-3 text-right">
                                  <Badge className={p.status === "downloaded" ? "bg-success/10 text-success" : "bg-primary/10 text-primary"}>
                                    {p.status}
                                  </Badge>
                                </td>
                                <td className="p-3 text-right">
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={async () => {
                                      const pdfUrl = payrollService.payslipPdfUrl(p.id);
                                      const resp = await fetch(pdfUrl, { credentials: "include" });
                                      if (!resp.ok) return;
                                      const blob = await resp.blob();
                                      const url = URL.createObjectURL(blob);
                                      const a = document.createElement("a");
                                      a.href = url;
                                      a.download = `${p.payslip_number}.pdf`;
                                      document.body.appendChild(a);
                                      a.click();
                                      a.remove();
                                      URL.revokeObjectURL(url);
                                      markDownloaded.mutate(p.id);
                                    }}
                                  >
                                    {t("payroll.downloadPdf")}
                                  </Button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </details>
                ))}
                {payslipGroups.length === 0 && (
                  <Card>
                    <CardContent className="p-6 text-center text-muted-foreground">{t("payroll.noPayslips")}</CardContent>
                  </Card>
                )}
                {payslipGroups.length > 0 && (
                  <div className="pt-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="text-sm text-muted-foreground">
                      {t("common.showing")}{" "}
                      <span className="font-semibold text-foreground">{(payslipGroupsPage - 1) * payslipGroupsPerPage + 1}</span> {t("common.to")}{" "}
                      <span className="font-semibold text-foreground">{Math.min(payslipGroupsPage * payslipGroupsPerPage, payslipGroups.length)}</span> {t("common.of")}{" "}
                      <span className="font-semibold text-foreground">{payslipGroups.length}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Select
                        value={payslipGroupsPerPage.toString()}
                        onValueChange={(value) => {
                          setPayslipGroupsPerPage(Number(value));
                          setPayslipGroupsPage(1);
                        }}
                      >
                        <SelectTrigger className="h-8 w-[110px] text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="5">{t("common.perPage", { n: 5 })}</SelectItem>
                          <SelectItem value="10">{t("common.perPage", { n: 10 })}</SelectItem>
                          <SelectItem value="20">{t("common.perPage", { n: 20 })}</SelectItem>
                          <SelectItem value="50">{t("common.perPage", { n: 50 })}</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button variant="outline" size="sm" className="gap-1" onClick={() => setPayslipGroupsPage((p) => Math.max(1, p - 1))} disabled={payslipGroupsPage === 1}>
                        <ChevronLeft className="w-4 h-4" />
                        <span className="hidden sm:inline">{t("common.previous")}</span>
                      </Button>
                      <div className="flex items-center gap-1">
                        {getPageItems(payslipGroupsPage, totalPayslipGroupPages).map((page, index) =>
                          page === "ellipsis" ? (
                            <span key={`pay-ellipsis-${index}`} className="flex h-9 w-9 items-center justify-center text-muted-foreground">...</span>
                          ) : (
                            <Button
                              key={`pay-page-${page}`}
                              variant={payslipGroupsPage === page ? "default" : "outline"}
                              size="sm"
                              className="min-w-[2.5rem]"
                              onClick={() => setPayslipGroupsPage(page)}
                            >
                              {page}
                            </Button>
                          )
                        )}
                      </div>
                      <Button variant="outline" size="sm" className="gap-1" onClick={() => setPayslipGroupsPage((p) => Math.min(totalPayslipGroupPages, p + 1))} disabled={payslipGroupsPage === totalPayslipGroupPages}>
                        <span className="hidden sm:inline">{t("common.next")}</span>
                        <ChevronRight className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}
      {/* Global confirm dialog for this page */}
      <ConfirmDialog />
    </div>
    </div>
  );
};

export default Payroll;
