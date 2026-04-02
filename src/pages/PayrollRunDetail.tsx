import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft } from "lucide-react";
import { usePayrollRuns, usePayrollRunItems, useGeneratePayslipFromRunItem, useRecalculateRunAttendance } from "@/hooks/usePayroll";
import { Switch } from "@/components/ui/switch";
import { payrollService } from "@/services/payroll";
import { useTranslation } from "react-i18next";
// Inline side-panel (non-modal) for components breakdown (keeps table visible)

const currency = (n: any) => Number(n || 0).toFixed(2);

function countBusinessDays(startDate: any, endDate: any): number {
  try {
    const s = new Date(String(startDate).slice(0, 10));
    const e = new Date(String(endDate).slice(0, 10));
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
    let days = 0;
    for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) {
      const dow = d.getDay(); // 0 Sun .. 6 Sat
      if (dow !== 0 && dow !== 6) days += 1;
    }
    return days;
  } catch {
    return 0;
  }
}

const PayrollRunDetail = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams();

  // Reuse existing runs query and find this run for header/meta
  const { data: runs = [] } = usePayrollRuns();
  const run = useMemo(() => runs.find((r: any) => r.id === id), [runs, id]);

  // Fetch items for the run
  const { data: items = [], isLoading } = usePayrollRunItems(id);
  const generatePayslip = useGeneratePayslipFromRunItem();
  const recalc = useRecalculateRunAttendance();
  const [generatedItemIds, setGeneratedItemIds] = useState<Set<string>>(new Set());
  const [showAttendance, setShowAttendance] = useState(true);

  const [componentsOpen, setComponentsOpen] = useState(false);
  const [componentsItem, setComponentsItem] = useState<any | null>(null);

  const aggregates = useMemo(() => {
    const totalEmployees = items.length;
    const gross = items.reduce((s: number, it: any) => s + Number(it.gross_pay || 0), 0);
    const deductions = items.reduce((s: number, it: any) => s + Number(it.deductions_total || 0), 0);
    const net = items.reduce((s: number, it: any) => s + Number(it.net_pay || 0), 0);
    return { totalEmployees, gross, deductions, net };
  }, [items]);

  const fmt = (v: any) => (v ? String(v).slice(0, 10) : "");

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold break-words">{run?.title || t("payrollRunDetail.fallbackTitle")}</h1>
        </div>
        <div className="flex-1" />
        <div className="flex items-center gap-2 w-full sm:w-auto">
          {id && (
            <Button
              variant="outline"
              className="w-full sm:w-auto"
              onClick={async () => {
                const pdfUrl = payrollService.runReportPdfUrl(id, showAttendance);
                const resp = await fetch(pdfUrl, { credentials: "include" });
                if (!resp.ok) return;
                const blob = await resp.blob();
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `payroll-run-${String(id).slice(0, 8)}.pdf`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                URL.revokeObjectURL(url);
              }}
            >
              {t("payrollRunDetail.exportPdf")}
            </Button>
          )}
          {id && (
            <Button
              variant="ghost"
              className="w-full sm:w-auto"
              disabled={recalc.isPending}
              onClick={async () => {
                try {
                  await recalc.mutateAsync(id);
                } catch {}
              }}
            >
              {recalc.isPending ? t("payrollRunDetail.recalculating", "Recalculating...") : t("payrollRunDetail.recalculateAttendance", "Recalculate Attendance")}
            </Button>
          )}
          {run && (
            <Badge className={run.status === "completed" ? "bg-success/10 text-success whitespace-nowrap" : "bg-info/10 text-info whitespace-nowrap"}>
              {run.status === "completed" ? t("payroll.completed") : run.status}
            </Badge>
          )}
        </div>
      </div>

      {run && (
        <Card>
          <CardContent className="p-6">
            <h2 className="text-lg font-semibold mb-4">{t("payrollRunDetail.detailsTitle")}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <div className="text-sm text-muted-foreground">{t("payroll.payPeriod")}</div>
                <div className="mt-1 font-medium">{fmt(run.pay_period_start)} - {fmt(run.pay_period_end)}</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">{t("payroll.payDateLabel")}</div>
                <div className="mt-1 font-semibold">{fmt(run.pay_date)}</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">{t("payroll.payrollFrequency")}</div>
                <div className="mt-1">
                  <Badge className="bg-info/10 text-info">
                    {String(run.frequency || "").charAt(0).toUpperCase() + String(run.frequency || "").slice(1)}
                  </Badge>
                </div>
              </div>
              <div className="space-y-2 min-w-0">
                <div className="text-sm text-muted-foreground">{t("common.status")}</div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className={run.status === "completed" ? "bg-success/10 text-success" : "bg-info/10 text-info"}>
                    {run.status === "completed" ? t("payroll.completed") : run.status}
                  </Badge>
                  <Badge className={showAttendance ? "bg-primary/10 text-primary break-words" : "bg-muted text-foreground/70 break-words"}>
                    {t("payrollRunDetail.viewingAttendance", {
                      mode: showAttendance ? t("payrollRunDetail.attendanceOn") : t("payrollRunDetail.attendanceOff"),
                    })}
                  </Badge>
                  <Switch
                    checked={showAttendance}
                    onCheckedChange={(v) => setShowAttendance(!!v)}
                  />
                </div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">{t("common.createdAt")}</div>
                <div className="mt-1 font-medium">{fmt(run.created_at)}</div>
              </div>
              {run.notes && (
                <div className="md:col-span-2">
                  <div className="text-sm text-muted-foreground">{t("common.notes")}</div>
                  <div className="mt-1">{run.notes}</div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card><CardContent className="p-4"><div className="text-muted-foreground">{t("payrollRunDetail.totalEmployees")}</div><div className="text-2xl font-semibold">{aggregates.totalEmployees}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-muted-foreground">{t("payroll.grossPay")}</div><div className="text-2xl font-semibold">{currency(aggregates.gross)}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-muted-foreground">{t("payrollRunDetail.totalDeductions")}</div><div className="text-2xl font-semibold text-destructive">{currency(aggregates.deductions)}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-muted-foreground">{t("payroll.netPay")}</div><div className="text-2xl font-semibold text-primary">{currency(aggregates.net)}</div></CardContent></Card>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold">{t("payrollRunDetail.employeeEntries")}</h2>
          </div>

          {showAttendance && (
            <div className="mb-3 text-xs text-muted-foreground space-y-1">
              <div>{t("payrollRunDetail.grossFormula")}</div>
              <div>{t("payrollRunDetail.netFormula")}</div>
            </div>
          )}

          <div className="overflow-auto border rounded-md">
            <table className="w-full text-sm">
              <thead className="bg-muted/40">
                <tr>
                  <th className="text-left p-3">{t("common.sl")}</th>
                  <th className="text-left p-3">{t("payroll.employeeColumn")}</th>
                  <th className="text-left p-3">{t("payroll.basicSalary")}</th>
                  <th className="text-left p-3">{t("payrollRunDetail.perDaySalary")}</th>
                  <th className="text-left p-3">{t("payroll.earnings")}</th>
                  <th className="text-left p-3">{t("payroll.deductions")}</th>
                  {showAttendance && (
                    <>
                      <th className="text-left p-3">{t("payrollRunDetail.workingDays")}</th>
                      <th className="text-left p-3">{t("payrollRunDetail.presentDays")}</th>
                      <th className="text-left p-3">{t("payrollRunDetail.leaveDeduction")}</th>
                    </>
                  )}
                  <th className="text-left p-3">{t("payroll.grossPay")}</th>
                  <th className="text-left p-3">{t("payroll.netPay")}</th>
                  <th className="text-right p-3">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {isLoading && (
                  <tr><td className="p-3" colSpan={7}>{t("payrollRunDetail.loading")}</td></tr>
                )}
                {!isLoading && items.map((it: any, idx: number) => (
                  <tr key={it.id} className="border-t">
                    <td className="p-3">{idx + 1}</td>
                    <td className="p-3">
                      <div className="font-medium">{it.full_name || it.employee_id}</div>
                    </td>
                    <td className="p-3">{currency(it.basic_salary)}</td>
                    <td className="p-3 text-success">
                      {(() => {
                        const wd = Number(it.working_days ?? 0) > 0
                          ? Number(it.working_days)
                          : countBusinessDays(run?.pay_period_start, run?.pay_period_end);
                        if (!wd || wd <= 0) return "-";
                        const perDay = Number(it.basic_salary || 0) / wd;
                        return currency(perDay);
                      })()}
                    </td>
                    <td className="p-3">
                      <button
                        className="text-success font-medium underline decoration-dotted underline-offset-4 hover:opacity-80 transition-opacity"
                        onClick={() => { setComponentsItem(it); setComponentsOpen(true); }}
                        title={t("payrollRunDetail.viewEarningComponents")}
                      >
                        {currency(it.earnings_total)}
                      </button>
                    </td>
                    <td className="p-3">
                      <button
                        className="text-destructive font-medium underline decoration-dotted underline-offset-4 hover:opacity-80 transition-opacity"
                        onClick={() => { setComponentsItem(it); setComponentsOpen(true); }}
                        title={t("payrollRunDetail.viewDeductionComponents")}
                      >
                        {currency(it.deductions_total)}
                      </button>
                    </td>
                    {showAttendance && (
                      <>
                        <td className="p-3">{it.working_days ?? "-"}</td>
                        <td className="p-3">{it.present_days ?? "-"}</td>
                        <td className="p-3 text-destructive">{currency(it.leave_deductions)}</td>
                      </>
                    )}
                    <td className="p-3">
                      {showAttendance
                        ? currency(it.gross_pay)
                        : currency(Number(it.basic_salary || 0) + Number(it.earnings_total || 0))}
                    </td>
                    <td className="p-3 text-primary font-semibold">
                      <div className="flex items-center gap-2">
                        {showAttendance
                          ? currency(it.net_pay)
                          : currency(Number(it.basic_salary || 0) + Number(it.earnings_total || 0) - Number(it.deductions_total || 0))}
                        {(it.has_payslip || generatedItemIds.has(it.id)) && (
                          <Badge className="bg-primary/10 text-primary">{t("payroll.generated")}</Badge>
                        )}
                      </div>
                    </td>
                    <td className="p-3 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={generatePayslip.isPending || it.has_payslip || generatedItemIds.has(it.id)}
                        onClick={async () => {
                          try {
                            await generatePayslip.mutateAsync(it.id);
                            setGeneratedItemIds((prev) => {
                              const next = new Set(prev);
                              next.add(it.id);
                              return next;
                            });
                          } catch {}
                        }}
                      >
                        {(it.has_payslip || generatedItemIds.has(it.id))
                          ? t("payroll.generated")
                          : (generatePayslip.isPending ? t("payrollRunDetail.generating") : t("payrollRunDetail.generatePayslip"))}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!isLoading && items.length === 0 && (
              <div className="p-6 text-center text-muted-foreground">{t("payrollRunDetail.noEntries")}</div>
            )}
          </div>
        </CardContent>
      </Card>

      {componentsOpen && (
        <div className="fixed inset-x-2 sm:inset-x-auto sm:right-2 top-16 z-40 w-auto sm:w-full sm:max-w-md">
          <Card className="shadow-xl border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80 rounded-lg">
            <CardContent className="p-0 max-h-[70vh] flex flex-col">
              <div className="px-4 py-3 border-b flex items-start justify-between">
                <div>
                  <div className="text-sm text-muted-foreground">{t("payrollRunDetail.componentBreakdown")}</div>
                  <div className="font-semibold text-sm">
                    {componentsItem?.full_name || componentsItem?.employee_id || t("common.employee")}
                  </div>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setComponentsOpen(false)}>{t("common.close")}</Button>
              </div>

              <div className="p-3 overflow-auto">
                {(() => {
                  const list = Array.isArray(componentsItem?.components) ? componentsItem?.components : [];
                  const earnings = list.filter((c: any) => c?.type === "earning");
                  const deductions = list.filter((c: any) => c?.type === "deduction");
                  const sum = (arr: any[]) => arr.reduce((s, x) => s + Number(x?.amount || 0), 0);
                  const eTotal = sum(earnings);
                  const dTotal = sum(deductions);
                  return (
                    <div className="grid grid-cols-1 gap-4">
                      <Card>
                        <CardContent className="p-3">
                          <div className="flex items-center justify-between mb-1">
                            <h3 className="font-semibold">{t("payroll.earnings")}</h3>
                            <div className="text-success font-semibold">{currency(eTotal)}</div>
                          </div>
                          <div className="space-y-2.5">
                            {earnings.length === 0 && (
                              <div className="text-sm text-muted-foreground">{t("payrollRunDetail.noEarningComponents")}</div>
                            )}
                            {earnings.map((c: any, idx: number) => (
                              <div key={idx} className="flex items-center justify-between rounded-md border bg-success/5 px-3 py-1.5">
                                <div className="text-sm">{String(c.component_name || "—")}</div>
                                <div className="text-success font-semibold">{currency(c.amount)}</div>
                              </div>
                            ))}
                          </div>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardContent className="p-3">
                          <div className="flex items-center justify-between mb-1">
                            <h3 className="font-semibold">{t("payroll.deductions")}</h3>
                            <div className="text-destructive font-semibold">{currency(dTotal)}</div>
                          </div>
                          <div className="space-y-2.5">
                            {deductions.length === 0 && (
                              <div className="text-sm text-muted-foreground">{t("payrollRunDetail.noDeductionComponents")}</div>
                            )}
                            {deductions.map((c: any, idx: number) => (
                              <div key={idx} className="flex items-center justify-between rounded-md border bg-destructive/5 px-3 py-1.5">
                                <div className="text-sm">{String(c.component_name || "—")}</div>
                                <div className="text-destructive font-semibold">{currency(c.amount)}</div>
                              </div>
                            ))}
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  );
                })()}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default PayrollRunDetail;

