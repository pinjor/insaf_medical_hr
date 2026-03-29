import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
} from "lucide-react";
import { useEmployees } from "@/hooks/useEmployees";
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
} from "@/hooks/usePayroll";
import { payrollService } from "@/services/payroll";

const Payroll = () => {
  const [tab, setTab] = useState("components");
  const location = useLocation();
  const navigate = useNavigate();
  const [componentFilters, setComponentFilters] = useState({
    search: "",
    type: "all",
    calculationType: "all",
    status: "all",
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
  const [selectedSalary, setSelectedSalary] = useState<any | null>(null);
  const [editSalaryForm, setEditSalaryForm] = useState({
    id: "",
    employee_id: "",
    basic_salary: "",
    status: "active",
    notes: "",
  });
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
  });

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

  const resetComponentForm = () => {
    setComponentForm({
      name: "",
      description: "",
      type: "earning",
      calculation_type: "fixed",
      value: "",
    });
    setEditingComponentId(null);
  };

  const selectedComponentsSummary = useMemo(() => {
    if (!addSalaryComponentIds.length) return "";
    const items = components
      .filter((c) => addSalaryComponentIds.includes(c.id))
      .map((c) => {
        const valueText = c.calculation_type === "percentage" ? `${Number(c.value).toFixed(2)}%` : `$${Number(c.value).toFixed(2)}`;
        const typeText = c.type === "earning" ? "earning" : "deduction";
        return `${c.name} (${typeText}) - ${valueText}`;
      });
    return items.join(", ");
  }, [addSalaryComponentIds, components]);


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

  // Sync tab with route segment
  useEffect(() => {
    const seg = location.pathname.split("/")[2] || "components";
    if (seg !== tab) setTab(seg);
  }, [location.pathname]);

  useEffect(() => {
    const desired = `/payroll/${tab}`;
    if (!location.pathname.startsWith(desired)) {
      navigate(desired, { replace: true });
    }
  }, [tab]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Payroll Management</h1>
        <p className="text-muted-foreground">
          Manage salary components, employee salaries, payroll runs and payslips.
        </p>
      </div>

      <div>

      {tab === "components" && (
        <div className="space-y-4">
          <Card>
            <CardContent className="pt-6 grid grid-cols-1 md:grid-cols-4 gap-3">
              <Input
                placeholder="Search components..."
                value={componentFilters.search}
                onChange={(e) => setComponentFilters((p) => ({ ...p, search: e.target.value }))}
              />
              <Select value={componentFilters.type} onValueChange={(v) => setComponentFilters((p) => ({ ...p, type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="earning">Earning</SelectItem>
                  <SelectItem value="deduction">Deduction</SelectItem>
                </SelectContent>
              </Select>
              <Select value={componentFilters.calculationType} onValueChange={(v) => setComponentFilters((p) => ({ ...p, calculationType: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Calculations</SelectItem>
                  <SelectItem value="fixed">Fixed</SelectItem>
                  <SelectItem value="percentage">Percentage</SelectItem>
                </SelectContent>
              </Select>
              <Select value={componentFilters.status} onValueChange={(v) => setComponentFilters((p) => ({ ...p, status: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Add Salary Component</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-5 gap-3">
              <Input
                placeholder="Component name"
                value={componentForm.name}
                onChange={(e) => setComponentForm((p) => ({ ...p, name: e.target.value }))}
              />
              <Select
                value={componentForm.type}
                onValueChange={(v) => setComponentForm((p) => ({ ...p, type: v }))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="earning">Earning</SelectItem>
                  <SelectItem value="deduction">Deduction</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={componentForm.calculation_type}
                onValueChange={(v) => setComponentForm((p) => ({ ...p, calculation_type: v }))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="fixed">Fixed Amount</SelectItem>
                  <SelectItem value="percentage">Percentage</SelectItem>
                </SelectContent>
              </Select>
              <Input
                placeholder="Value"
                type="number"
                value={componentForm.value}
                onChange={(e) => setComponentForm((p) => ({ ...p, value: e.target.value }))}
              />
              <Button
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
                }}
              >
                {editingComponentId ? "Update" : "Save"}
              </Button>
              <Button variant="outline" onClick={resetComponentForm}>
                Reset
              </Button>
              <Input
                className="md:col-span-5"
                placeholder="Description (optional)"
                value={componentForm.description}
                onChange={(e) => setComponentForm((p) => ({ ...p, description: e.target.value }))}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Salary Components</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {components.map((c) => (
                <div key={c.id} className="flex items-center justify-between border rounded-md p-3">
                  <div>
                    <p className="font-medium">{c.name}</p>
                    <p className="text-sm text-muted-foreground">{c.description || "-"}</p>
                  </div>
                  <div className="flex gap-2 items-center">
                    <Badge variant={c.type === "earning" ? "default" : "destructive"}>{c.type}</Badge>
                    <Badge variant="outline">{c.calculation_type}</Badge>
                    <span className="font-semibold">{Number(c.value).toFixed(2)}</span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingComponentId(c.id);
                        setComponentForm({
                          name: c.name || "",
                          description: c.description || "",
                          type: c.type || "earning",
                          calculation_type: c.calculation_type || "fixed",
                          value: String(Number(c.value || 0)),
                        });
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={async () => {
                        await deleteComponent.mutateAsync(c.id);
                        if (editingComponentId === c.id) {
                          resetComponentForm();
                        }
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

        {tab === "employee-salaries" && (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Employee Salaries</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-col md:flex-row gap-3">
                <Input
                  placeholder="Search..."
                  value={salarySearch}
                  onChange={(e) => setSalarySearch(e.target.value)}
                />
                <Button onClick={() => setAddSalaryOpen(true)}>
                  <Plus className="w-4 h-4 mr-1" />
                  Add Salary
                </Button>
                <Button onClick={() => setAddComponentOpen(true)}>
                  <Plus className="w-4 h-4 mr-1" />
                  Add Salary Component
                </Button>
              </div>
              <div className="overflow-auto border rounded-md">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40">
                    <tr>
                      <th className="text-left p-3">#</th>
                      <th className="text-left p-3">Employee</th>
                      <th className="text-left p-3">Basic Salary</th>
                      <th className="text-left p-3">Components</th>
                      <th className="text-left p-3">Status</th>
                      <th className="text-left p-3">Created At</th>
                      <th className="text-right p-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employeeSalaryFiltered.map((s: any, idx: number) => (
                      <tr key={s.id} className="border-t">
                        <td className="p-3">{idx + 1}</td>
                        <td className="p-3">{s.full_name}</td>
                        <td className="p-3">{Number(s.basic_salary || 0).toFixed(2)}</td>
                        <td className="p-3">
                          <div className="flex flex-wrap gap-1">
                            {(s.components || []).slice(0, 6).map((sc: any) => (
                              <Badge key={sc.id} variant={sc.type === "earning" ? "default" : "destructive"}>
                                {componentMap.get(sc.component_id)?.name || sc.component_name}
                              </Badge>
                            ))}
                          </div>
                        </td>
                        <td className="p-3">
                          <Badge variant={s.status === "active" ? "default" : "outline"}>{s.status}</Badge>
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
                                setEditSalaryOpen(true);
                              }}
                            >
                              <Pencil className="w-4 h-4" />
                            </Button>
                            <Button size="icon" variant="ghost" onClick={() => setAddComponentForm((p) => ({ ...p, employee_salary_id: s.id })) || setAddComponentOpen(true)}>
                              <Plus className="w-4 h-4" />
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
            </CardContent>
          </Card>

          <Dialog open={addSalaryOpen} onOpenChange={setAddSalaryOpen}>
            <DialogContent className="max-w-2xl">
              <DialogHeader><DialogTitle>Add Employee Salary</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="font-medium">Employee <span className="text-destructive">*</span></Label>
                  <Select
                    value={salaryForm.employee_id}
                    onValueChange={(v) => setSalaryForm((p) => ({ ...p, employee_id: v }))}
                  >
                    <SelectTrigger className="h-10"><SelectValue placeholder="Select employee" /></SelectTrigger>
                    <SelectContent>
                      {employees.map((e) => (
                        <SelectItem key={e.id} value={e.id}>{e.full_name} ({e.employee_id})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="font-medium">Basic Salary</Label>
                  <Input
                    type="number"
                    className="h-10"
                    value={salaryForm.basic_salary}
                    onChange={(e) => setSalaryForm((p) => ({ ...p, basic_salary: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="font-medium">Salary Components</Label>
                  <div className="border rounded-md p-2 max-h-40 overflow-auto space-y-2">
                    {components.filter((c) => c.is_active).map((c) => (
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
                        {c.name} ({c.type}) - {c.calculation_type === "percentage" ? `${c.value}%` : `$${c.value}`}
                      </label>
                    ))}
                  </div>
                  <textarea
                    readOnly
                    className="w-full border rounded-md p-3 h-40 text-sm resize-none"
                    value={
                      selectedComponentsSummary ||
                      ""
                    }
                    placeholder="Selected components summary will appear here"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="font-medium">Is Active</Label>
                  <Select value={salaryForm.status} onValueChange={(v) => setSalaryForm((p) => ({ ...p, status: v }))}>
                    <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Yes</SelectItem>
                      <SelectItem value="inactive">No</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="font-medium">Notes</Label>
                  <Input
                    className="h-10"
                    value={salaryForm.notes}
                    onChange={(e) => setSalaryForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Salary setup for employee"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setAddSalaryOpen(false)}>Cancel</Button>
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
                >
                  Save
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={viewSalaryOpen} onOpenChange={setViewSalaryOpen}>
            <DialogContent className="max-w-2xl">
              <DialogHeader><DialogTitle>View Employee Salary</DialogTitle></DialogHeader>
              {selectedSalary && (
                <div className="space-y-3">
                  <div>
                    <Label>Employee</Label>
                    <Input value={selectedSalary.full_name || ""} readOnly />
                  </div>
                  <div>
                    <Label>Basic Salary</Label>
                    <Input value={String(selectedSalary.basic_salary || "")} readOnly />
                  </div>
                  <div>
                    <Label>Salary Components</Label>
                    <Textarea
                      value={(selectedSalary.components || [])
                        .map((c: any) => `${c.component_name || "Component"} (${c.type}) - ${c.calculation_type === "percentage" ? `${c.value}%` : `$${c.value}`}`)
                        .join(", ")}
                      readOnly
                    />
                  </div>
                  <div>
                    <Label>Is Active</Label>
                    <Input value={selectedSalary.status === "active" ? "Yes" : "No"} readOnly />
                  </div>
                  <div>
                    <Label>Notes</Label>
                    <Input value={selectedSalary.notes || "Salary setup for employee"} readOnly />
                  </div>
                </div>
              )}
              <DialogFooter>
                <Button variant="outline" onClick={() => setViewSalaryOpen(false)}>Cancel</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={editSalaryOpen} onOpenChange={setEditSalaryOpen}>
            <DialogContent className="max-w-2xl">
              <DialogHeader><DialogTitle>Edit Employee Salary</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div>
                  <Label>Employee</Label>
                  <Select value={editSalaryForm.employee_id} onValueChange={(v) => setEditSalaryForm((p) => ({ ...p, employee_id: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {employees.map((e) => <SelectItem key={e.id} value={e.id}>{e.full_name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Basic Salary</Label>
                  <Input value={editSalaryForm.basic_salary} onChange={(e) => setEditSalaryForm((p) => ({ ...p, basic_salary: e.target.value }))} />
                </div>
                <div>
                  <Label>Status</Label>
                  <Select value={editSalaryForm.status} onValueChange={(v) => setEditSalaryForm((p) => ({ ...p, status: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Notes</Label>
                  <Input value={editSalaryForm.notes} onChange={(e) => setEditSalaryForm((p) => ({ ...p, notes: e.target.value }))} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setEditSalaryOpen(false)}>Cancel</Button>
                <Button
                  onClick={async () => {
                    const existing = employeeSalaries.find((x: any) => x.id === editSalaryForm.id);
                    await updateEmployeeSalary.mutateAsync({
                      id: editSalaryForm.id,
                      payload: {
                        employee_id: editSalaryForm.employee_id,
                        basic_salary: Number(editSalaryForm.basic_salary || 0),
                        status: editSalaryForm.status,
                        notes: editSalaryForm.notes,
                        components: (existing?.components || []).map((c: any) => ({ component_id: c.component_id, value: c.value })),
                      },
                    });
                    setEditSalaryOpen(false);
                  }}
                >
                  Update
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={addComponentOpen} onOpenChange={setAddComponentOpen}>
            <DialogContent>
              <DialogHeader><DialogTitle>Add Salary Component to Employee</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div>
                  <Label>Employee Salary</Label>
                  <Select value={addComponentForm.employee_salary_id} onValueChange={(v) => setAddComponentForm((p) => ({ ...p, employee_salary_id: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select employee salary" /></SelectTrigger>
                    <SelectContent>
                      {employeeSalaries.map((s: any) => (
                        <SelectItem key={s.id} value={s.id}>{s.full_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Component</Label>
                  <Select value={addComponentForm.component_id} onValueChange={(v) => setAddComponentForm((p) => ({ ...p, component_id: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select component" /></SelectTrigger>
                    <SelectContent>
                      {components.filter((c) => c.is_active).map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Value (optional override)</Label>
                  <Input value={addComponentForm.value} onChange={(e) => setAddComponentForm((p) => ({ ...p, value: e.target.value }))} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setAddComponentOpen(false)}>Cancel</Button>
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
                  Add Component
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      )}

        {tab === "runs" && (
        <div className="space-y-4">
          <Card>
            <CardContent className="pt-6 flex flex-col md:flex-row gap-3">
              <Input placeholder="Search runs..." value={runFilters.search} onChange={(e) => setRunFilters((p) => ({ ...p, search: e.target.value }))} />
              <Select value={runFilters.frequency} onValueChange={(v) => setRunFilters((p) => ({ ...p, frequency: v }))}>
                <SelectTrigger className="md:w-[180px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Frequency</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="biweekly">Biweekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                onClick={() => {
                  const url = payrollService.exportRunsCsvUrl(runFilters);
                  window.open(url, "_blank");
                }}
              >
                Export
              </Button>
              <Input
                type="file"
                accept=".csv"
                className="md:w-[260px]"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const text = await file.text();
                  const lines = text.split(/\r?\n/).filter(Boolean);
                  if (lines.length < 2) return;
                  const headers = lines[0].split(",").map((h) => h.trim());
                  const rows = lines.slice(1).map((line) => {
                    const vals = line.split(",");
                    const obj: any = {};
                    headers.forEach((h, i) => {
                      obj[h] = vals[i]?.replace(/^"|"$/g, "") ?? "";
                    });
                    return obj;
                  });
                  importRuns.mutate(rows);
                }}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Add New Payroll Run</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <Input placeholder="Title" value={runForm.title} onChange={(e) => setRunForm((p) => ({ ...p, title: e.target.value }))} />
              <Select value={runForm.frequency} onValueChange={(v) => setRunForm((p) => ({ ...p, frequency: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="biweekly">Biweekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                </SelectContent>
              </Select>
              <Input placeholder="Notes" value={runForm.notes} onChange={(e) => setRunForm((p) => ({ ...p, notes: e.target.value }))} />
              <Input type="date" value={runForm.pay_period_start} onChange={(e) => setRunForm((p) => ({ ...p, pay_period_start: e.target.value }))} />
              <Input type="date" value={runForm.pay_period_end} onChange={(e) => setRunForm((p) => ({ ...p, pay_period_end: e.target.value }))} />
              <Input type="date" value={runForm.pay_date} onChange={(e) => setRunForm((p) => ({ ...p, pay_date: e.target.value }))} />
              <div className="md:col-span-3">
                <Button className="w-full" onClick={() => createRun.mutate(runForm)}>
                  Generate Payroll
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Payroll Runs</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {runs.map((r) => (
                <div key={r.id} className="flex items-center justify-between border rounded-md p-3">
                  <div>
                    <p className="font-medium">{r.title}</p>
                    <p className="text-sm text-muted-foreground">{r.pay_period_start} to {r.pay_period_end}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge>{r.status}</Badge>
                    <span>Employees: {r.total_employees}</span>
                    <span>Gross: {Number(r.gross_pay).toFixed(2)}</span>
                    <span>Net: {Number(r.net_pay).toFixed(2)}</span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

        {tab === "payslips" && (
        <div className="space-y-4">
          <Card>
            <CardContent className="pt-6 grid grid-cols-1 md:grid-cols-4 gap-3">
              <Input
                placeholder="Search payslip or employee"
                value={payslipFilters.search}
                onChange={(e) => setPayslipFilters((p) => ({ ...p, search: e.target.value }))}
              />
              <Select value={payslipFilters.status} onValueChange={(v) => setPayslipFilters((p) => ({ ...p, status: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="generated">Generated</SelectItem>
                  <SelectItem value="downloaded">Downloaded</SelectItem>
                </SelectContent>
              </Select>
              <Input type="date" value={payslipFilters.from} onChange={(e) => setPayslipFilters((p) => ({ ...p, from: e.target.value }))} />
              <Input type="date" value={payslipFilters.to} onChange={(e) => setPayslipFilters((p) => ({ ...p, to: e.target.value }))} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Payslips</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {payslips.map((p) => (
                <div key={p.id} className="flex items-center justify-between border rounded-md p-3">
                  <div>
                    <p className="font-medium">{p.payslip_number}</p>
                    <p className="text-sm text-muted-foreground">{p.full_name || p.employee_id}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={p.status === "downloaded" ? "default" : "outline"}>{p.status}</Badge>
                    <span>Net: {Number(p.net_pay).toFixed(2)}</span>
                    <Button
                      size="sm"
                      variant="outline"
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
                      Download PDF
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
    </div>
  );
};

export default Payroll;
