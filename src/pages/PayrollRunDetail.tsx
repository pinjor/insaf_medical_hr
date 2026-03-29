import { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft } from "lucide-react";
import { usePayrollRuns, usePayrollRunItems, useGeneratePayslipFromRunItem } from "@/hooks/usePayroll";

const currency = (n: any) => Number(n || 0).toFixed(2);

const PayrollRunDetail = () => {
  const navigate = useNavigate();
  const { id } = useParams();

  // Reuse existing runs query and find this run for header/meta
  const { data: runs = [] } = usePayrollRuns();
  const run = useMemo(() => runs.find((r: any) => r.id === id), [runs, id]);

  // Fetch items for the run
  const { data: items = [], isLoading } = usePayrollRunItems(id);
  const generatePayslip = useGeneratePayslipFromRunItem();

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
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold">{run?.title || "Payroll Run"}</h1>
        </div>
        <div className="flex-1" />
        {run && (
          <Badge className={run.status === "completed" ? "bg-success/10 text-success" : "bg-info/10 text-info"}>
            {run.status}
          </Badge>
        )}
      </div>

      {run && (
        <Card>
          <CardContent className="p-6">
            <h2 className="text-lg font-semibold mb-4">Payroll Run Details</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <div className="text-sm text-muted-foreground">Pay Period</div>
                <div className="mt-1 font-medium">{fmt(run.pay_period_start)} - {fmt(run.pay_period_end)}</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Pay Date</div>
                <div className="mt-1 font-semibold">{fmt(run.pay_date)}</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Payroll Frequency</div>
                <div className="mt-1">
                  <Badge className="bg-info/10 text-info">
                    {String(run.frequency || "").charAt(0).toUpperCase() + String(run.frequency || "").slice(1)}
                  </Badge>
                </div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Status</div>
                <div className="mt-1">
                  <Badge className={run.status === "completed" ? "bg-success/10 text-success" : "bg-info/10 text-info"}>
                    {run.status}
                  </Badge>
                </div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Created At</div>
                <div className="mt-1 font-medium">{fmt(run.created_at)}</div>
              </div>
              {run.notes && (
                <div className="md:col-span-2">
                  <div className="text-sm text-muted-foreground">Notes</div>
                  <div className="mt-1">{run.notes}</div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card><CardContent className="p-4"><div className="text-muted-foreground">Total Employees</div><div className="text-2xl font-semibold">{aggregates.totalEmployees}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-muted-foreground">Gross Pay</div><div className="text-2xl font-semibold">{currency(aggregates.gross)}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-muted-foreground">Total Deductions</div><div className="text-2xl font-semibold text-destructive">{currency(aggregates.deductions)}</div></CardContent></Card>
        <Card><CardContent className="p-4"><div className="text-muted-foreground">Net Pay</div><div className="text-2xl font-semibold text-primary">{currency(aggregates.net)}</div></CardContent></Card>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold">Employee Payroll Entries</h2>
          </div>

          <div className="overflow-auto border rounded-md">
            <table className="w-full text-sm">
              <thead className="bg-muted/40">
                <tr>
                  <th className="text-left p-3">#</th>
                  <th className="text-left p-3">Employee</th>
                  <th className="text-left p-3">Basic Salary</th>
                  <th className="text-left p-3">Earnings</th>
                  <th className="text-left p-3">Deductions</th>
                  <th className="text-left p-3">Gross Pay</th>
                  <th className="text-left p-3">Net Pay</th>
                  <th className="text-right p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {isLoading && (
                  <tr><td className="p-3" colSpan={7}>Loading...</td></tr>
                )}
                {!isLoading && items.map((it: any, idx: number) => (
                  <tr key={it.id} className="border-t">
                    <td className="p-3">{idx + 1}</td>
                    <td className="p-3">
                      <div className="font-medium">{it.full_name || it.employee_id}</div>
                    </td>
                    <td className="p-3">{currency(it.basic_salary)}</td>
                    <td className="p-3 text-success font-medium">{currency(it.earnings_total)}</td>
                    <td className="p-3 text-destructive font-medium">{currency(it.deductions_total)}</td>
                    <td className="p-3">{currency(it.gross_pay)}</td>
                    <td className="p-3 text-primary font-semibold">{currency(it.net_pay)}</td>
                    <td className="p-3 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={generatePayslip.isPending}
                        onClick={() => generatePayslip.mutate(it.id)}
                      >
                        {generatePayslip.isPending ? "Generating..." : "Generate Payslip"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!isLoading && items.length === 0 && (
              <div className="p-6 text-center text-muted-foreground">No entries available for this payroll run.</div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default PayrollRunDetail;

