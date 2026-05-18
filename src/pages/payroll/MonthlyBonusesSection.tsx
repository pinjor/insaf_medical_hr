import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Trash2, Eye, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useEmployees } from "@/hooks/useEmployees";
import { usePayrollComponents } from "@/hooks/usePayroll";
import {
  useApplyMonthlyBonusBulk,
  useDeleteMonthlyBonusBatch,
  useMonthlyBonusBatches,
  usePreviewMonthlyBonus,
} from "@/hooks/usePayrollMonthly";
import { useConfirmDialog } from "@/hooks/useConfirmDialog";
import { POPUP_TEMPLATE_CLASS } from "@/components/ui/popup-template";

const MONTHS = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
];

const money = (n: number) =>
  new Intl.NumberFormat("en-BD", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n || 0);

export const MonthlyBonusesSection = () => {
  const { t } = useTranslation();
  const now = new Date();
  const [filterYear, setFilterYear] = useState(now.getFullYear());
  const [filterMonth, setFilterMonth] = useState(now.getMonth() + 1);
  const [applyOpen, setApplyOpen] = useState(false);
  const [previewRows, setPreviewRows] = useState<any[]>([]);
  const [previewSkipped, setPreviewSkipped] = useState<any[]>([]);
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<Set<string>>(new Set());
  const { confirm, Dialog: ConfirmDialog } = useConfirmDialog();

  const [form, setForm] = useState({
    batch_name: "",
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    component_id: "",
    calculation_type: "percentage" as "fixed" | "percentage",
    value: "",
    percentage_base: "basic" as "basic" | "gross",
    notes: "",
    selectMode: "all" as "all" | "department" | "manual",
    department: "",
  });

  const { data: batches = [], refetch: refetchBatches } = useMonthlyBonusBatches(filterYear, filterMonth);
  const { data: components = [] } = usePayrollComponents({ status: "active" });
  const { data: employees = [] } = useEmployees();
  const previewMutation = usePreviewMonthlyBonus();
  const applyMutation = useApplyMonthlyBonusBulk();
  const deleteBatch = useDeleteMonthlyBonusBatch();

  const monthlyComponents = useMemo(
    () => components.filter((c) => (c as any).scope === "monthly" && c.is_active),
    [components]
  );

  const departments = useMemo(() => {
    const set = new Set<string>();
    for (const e of employees as any[]) {
      if (e.department) set.add(String(e.department));
    }
    return Array.from(set).sort();
  }, [employees]);

  const filteredEmployees = useMemo(() => {
    const q = employeeSearch.trim().toLowerCase();
    return (employees as any[]).filter((e) => {
      if (!q) return true;
      return (
        String(e.full_name || "").toLowerCase().includes(q) ||
        String(e.employee_id || "").toLowerCase().includes(q)
      );
    });
  }, [employees, employeeSearch]);

  const buildPayload = () => {
    const base = {
      batch_name: form.batch_name.trim(),
      year: form.year,
      month: form.month,
      component_id: form.component_id,
      calculation_type: form.calculation_type,
      value: Number(form.value) || 0,
      percentage_base: form.percentage_base,
      notes: form.notes || undefined,
    };
    if (form.selectMode === "all") {
      return { ...base, select_all_active: true };
    }
    if (form.selectMode === "department") {
      return { ...base, department: form.department };
    }
    return { ...base, employee_ids: Array.from(selectedEmployeeIds) };
  };

  const handlePreview = async () => {
    if (!form.batch_name.trim() || !form.component_id) return;
    const result = await previewMutation.mutateAsync(buildPayload());
    setPreviewRows(result.rows || []);
    setPreviewSkipped(result.skipped || []);
  };

  const handleApply = async () => {
    if (!form.batch_name.trim() || !form.component_id) return;
    if (previewRows.length === 0) {
      await handlePreview();
    }
    await applyMutation.mutateAsync(buildPayload());
    setApplyOpen(false);
    setPreviewRows([]);
    setPreviewSkipped([]);
    setSelectedEmployeeIds(new Set());
    refetchBatches();
  };

  const toggleEmployee = (id: string) => {
    setSelectedEmployeeIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllVisible = () => {
    setSelectedEmployeeIds(new Set(filteredEmployees.map((e: any) => String(e.id))));
  };

  useEffect(() => {
    if (applyOpen && previewRows.length === 0 && form.component_id && form.batch_name) {
      handlePreview().catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applyOpen]);

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="pt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label>{t("monthlyBonus.year")}</Label>
            <Input
              type="number"
              value={filterYear}
              onChange={(e) => setFilterYear(Number(e.target.value) || now.getFullYear())}
            />
          </div>
          <div className="space-y-1">
            <Label>{t("monthlyBonus.month")}</Label>
            <Select value={String(filterMonth)} onValueChange={(v) => setFilterMonth(Number(v))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MONTHS.map((m) => (
                  <SelectItem key={m.value} value={String(m.value)}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-end">
            <Button className="w-full" onClick={() => setApplyOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              {t("monthlyBonus.applyBulk")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("monthlyBonus.batchesTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2 pr-3">{t("monthlyBonus.batchName")}</th>
                <th className="py-2 pr-3">{t("monthlyBonus.component")}</th>
                <th className="py-2 pr-3">{t("monthlyBonus.period")}</th>
                <th className="py-2 pr-3">{t("monthlyBonus.employees")}</th>
                <th className="py-2 pr-3">{t("monthlyBonus.total")}</th>
                <th className="py-2 pr-3">{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {batches.map((b: any) => (
                <tr key={b.id} className="border-b">
                  <td className="py-2 pr-3 font-medium">{b.batch_name}</td>
                  <td className="py-2 pr-3">{b.component_name}</td>
                  <td className="py-2 pr-3">
                    {MONTHS.find((m) => m.value === b.month)?.label || b.month} {b.year}
                  </td>
                  <td className="py-2 pr-3">{b.employee_count}</td>
                  <td className="py-2 pr-3">৳{money(Number(b.total_amount))}</td>
                  <td className="py-2 pr-3">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() =>
                        confirm(
                          t("monthlyBonus.deleteBatchConfirm", { name: b.batch_name }),
                          () => deleteBatch.mutate(b.id),
                          { title: t("monthlyBonus.deleteBatch"), type: "delete", confirmText: t("common.delete") }
                        )
                      }
                    >
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {batches.length === 0 && (
            <p className="text-center text-muted-foreground py-8">{t("monthlyBonus.noBatches")}</p>
          )}
        </CardContent>
      </Card>

      <Dialog open={applyOpen} onOpenChange={setApplyOpen}>
        <DialogContent className={`max-w-3xl max-h-[90vh] overflow-y-auto ${POPUP_TEMPLATE_CLASS}`}>
          <DialogHeader>
            <DialogTitle>{t("monthlyBonus.applyBulk")}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>{t("monthlyBonus.batchName")}</Label>
                <Input
                  value={form.batch_name}
                  onChange={(e) => setForm((p) => ({ ...p, batch_name: e.target.value }))}
                  placeholder={t("monthlyBonus.batchNamePlaceholder")}
                />
              </div>
              <div className="space-y-1">
                <Label>{t("monthlyBonus.component")}</Label>
                <Select
                  value={form.component_id}
                  onValueChange={(v) => setForm((p) => ({ ...p, component_id: v }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t("monthlyBonus.selectComponent")} />
                  </SelectTrigger>
                  <SelectContent>
                    {monthlyComponents.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                        {(c as any).scope === "monthly" ? ` (${t("monthlyBonus.monthlyOnly")})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">{t("monthlyBonus.componentHint")}</p>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label>{t("monthlyBonus.year")}</Label>
                <Input
                  type="number"
                  value={form.year}
                  onChange={(e) => setForm((p) => ({ ...p, year: Number(e.target.value) }))}
                />
              </div>
              <div className="space-y-1">
                <Label>{t("monthlyBonus.month")}</Label>
                <Select value={String(form.month)} onValueChange={(v) => setForm((p) => ({ ...p, month: Number(v) }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MONTHS.map((m) => (
                      <SelectItem key={m.value} value={String(m.value)}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>{t("monthlyBonus.calculation")}</Label>
                <Select
                  value={form.calculation_type}
                  onValueChange={(v) =>
                    setForm((p) => ({ ...p, calculation_type: v as "fixed" | "percentage" }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percentage">{t("common.percentage")}</SelectItem>
                    <SelectItem value="fixed">{t("common.fixed")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>{form.calculation_type === "percentage" ? t("common.percentage") : t("common.amount")}</Label>
                <Input
                  type="number"
                  value={form.value}
                  onChange={(e) => setForm((p) => ({ ...p, value: e.target.value }))}
                />
              </div>
              {form.calculation_type === "percentage" && (
                <div className="space-y-1">
                  <Label>{t("monthlyBonus.percentageBase")}</Label>
                  <Select
                    value={form.percentage_base}
                    onValueChange={(v) =>
                      setForm((p) => ({ ...p, percentage_base: v as "basic" | "gross" }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="basic">{t("monthlyBonus.baseBasic")}</SelectItem>
                      <SelectItem value="gross">{t("monthlyBonus.baseGross")}</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">{t("monthlyBonus.grossHint")}</p>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label>{t("monthlyBonus.selectEmployees")}</Label>
              <Select
                value={form.selectMode}
                onValueChange={(v) => setForm((p) => ({ ...p, selectMode: v as typeof form.selectMode }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("monthlyBonus.allActiveSalaries")}</SelectItem>
                  <SelectItem value="department">{t("monthlyBonus.byDepartment")}</SelectItem>
                  <SelectItem value="manual">{t("monthlyBonus.manualSelect")}</SelectItem>
                </SelectContent>
              </Select>
              {form.selectMode === "department" && (
                <Select value={form.department} onValueChange={(v) => setForm((p) => ({ ...p, department: v }))}>
                  <SelectTrigger>
                    <SelectValue placeholder={t("monthlyBonus.pickDepartment")} />
                  </SelectTrigger>
                  <SelectContent>
                    {departments.map((d) => (
                      <SelectItem key={d} value={d}>
                        {d}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {form.selectMode === "manual" && (
                <div className="border rounded-md p-3 space-y-2 max-h-48 overflow-y-auto">
                  <div className="flex gap-2">
                    <Input
                      placeholder={t("common.search")}
                      value={employeeSearch}
                      onChange={(e) => setEmployeeSearch(e.target.value)}
                    />
                    <Button type="button" variant="outline" size="sm" onClick={selectAllVisible}>
                      <Users className="w-4 h-4 mr-1" />
                      {t("monthlyBonus.selectAllVisible")}
                    </Button>
                  </div>
                  {filteredEmployees.map((e: any) => (
                    <label key={e.id} className="flex items-center gap-2 text-sm cursor-pointer">
                      <Checkbox
                        checked={selectedEmployeeIds.has(String(e.id))}
                        onCheckedChange={() => toggleEmployee(String(e.id))}
                      />
                      <span>
                        {e.full_name} ({e.employee_id})
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={handlePreview}
                disabled={previewMutation.isPending}
              >
                <Eye className="w-4 h-4 mr-1" />
                {t("monthlyBonus.preview")}
              </Button>
              {previewRows.length > 0 && (
                <Badge variant="secondary">
                  {t("monthlyBonus.previewCount", { count: previewRows.length })}
                </Badge>
              )}
            </div>

            {previewRows.length > 0 && (
              <div className="border rounded-md overflow-x-auto max-h-56">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-muted/50">
                      <th className="p-2 text-left">{t("payroll.employeeColumn")}</th>
                      <th className="p-2 text-right">{t("payroll.basicSalary")}</th>
                      <th className="p-2 text-right">{t("monthlyBonus.recurringGross")}</th>
                      <th className="p-2 text-right">{t("monthlyBonus.bonusAmount")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((r) => (
                      <tr key={r.employee_id} className="border-t">
                        <td className="p-2">{r.full_name}</td>
                        <td className="p-2 text-right">৳{money(r.basic_salary)}</td>
                        <td className="p-2 text-right">৳{money(r.recurring_gross)}</td>
                        <td className="p-2 text-right font-medium">৳{money(r.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {previewSkipped.length > 0 && (
              <p className="text-xs text-amber-600">
                {t("monthlyBonus.skipped", { count: previewSkipped.length })}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApplyOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button onClick={handleApply} disabled={applyMutation.isPending || !form.batch_name || !form.component_id}>
              {t("monthlyBonus.applyToEmployees", { count: previewRows.length || "…" })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog />
    </div>
  );
};
