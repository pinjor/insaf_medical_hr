import { useEffect, useMemo, useState } from "react";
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

const Payroll = () => {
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
    const valueText = c.calculation_type === "percentage" ? `${Number(c.value).toFixed(2)}%` : `৳${Number(c.value).toFixed(2)}`;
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

  // Ensure base /payroll redirects to default section
  useEffect(() => {
    if (location.pathname === "/payroll") {
      navigate("/payroll/components", { replace: true });
    }
  }, [location.pathname, navigate]);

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
          <div className="flex justify-end">
            <Button className="gradient-primary text-primary-foreground shadow-glow" onClick={() => {
              setEditingComponentId(null);
              resetComponentForm();
              setCreateComponentOpen(true);
            }}>
              <Plus className="w-4 h-4 mr-1" /> Add Salary Component
            </Button>
          </div>

          <Dialog open={createComponentOpen} onOpenChange={(open) => {
            setCreateComponentOpen(open);
            if (!open) setEditingComponentId(null);
          }}>
            <DialogContent className="max-w-2xl border-2 border-border/50 bg-gradient-to-br from-primary/5 via-card to-card/80 shadow-2xl">
              <DialogHeader>
                <DialogTitle className="text-xl font-bold">
                  {editingComponentId ? "Edit Salary Component" : "Add Salary Component"}
                </DialogTitle>
              </DialogHeader>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <Label>Component name</Label>
                  <Input
                    placeholder="Component name"
                    value={componentForm.name}
                    onChange={(e) => setComponentForm((p) => ({ ...p, name: e.target.value }))}
                    className="rounded-xl"
                  />
                </div>
                <div>
                  <Label>Type</Label>
                  <Select
                    value={componentForm.type}
                    onValueChange={(v) => setComponentForm((p) => ({ ...p, type: v }))}
                  >
                    <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select type" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="earning">Earning</SelectItem>
                      <SelectItem value="deduction">Deduction</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Calculation</Label>
                  <Select
                    value={componentForm.calculation_type}
                    onValueChange={(v) => setComponentForm((p) => ({ ...p, calculation_type: v }))}
                  >
                    <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select calculation" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="fixed">Fixed Amount</SelectItem>
                      <SelectItem value="percentage">Percentage</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="md:col-span-2">
                  <Label>Value</Label>
                  <Input
                    placeholder="Value"
                    type="number"
                    value={componentForm.value}
                    onChange={(e) => setComponentForm((p) => ({ ...p, value: e.target.value }))}
                    className="rounded-xl"
                  />
                </div>
                <div className="md:col-span-2">
                  <Label>Description (optional)</Label>
                  <Textarea
                    placeholder="Description (optional)"
                    value={componentForm.description}
                    onChange={(e) => setComponentForm((p) => ({ ...p, description: e.target.value }))}
                    className="rounded-xl"
                  />
                </div>
              </div>
              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={resetComponentForm}>Reset</Button>
                <Button
                  className="gradient-primary text-primary-foreground shadow-glow"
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
                  {editingComponentId ? "Update" : "Save"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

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
                    <Badge className={c.type === "earning" ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}>
                      {c.type}
                    </Badge>
                    <Badge className={c.calculation_type === "percentage" ? "bg-info/10 text-info" : "bg-muted/40 text-foreground/70"}>
                      {c.calculation_type}
                    </Badge>
                    <span className="font-semibold">
                      {c.calculation_type === "percentage"
                        ? `${Number(c.value).toFixed(2)}%`
                        : `৳${Number(c.value).toFixed(2)}`}
                    </span>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() => {
                        // Always sync latest data into form before opening
                        setEditingComponentId(c.id);
                        setComponentForm({
                          name: c.name || "",
                          description: c.description || "",
                          type: c.type || "earning",
                          calculation_type: c.calculation_type || "fixed",
                          value: String(Number(c.value || 0)),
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
                          `Delete component "${c.name}"? This cannot be undone.`,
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
                          { title: "Confirm Delete", confirmText: "Delete", type: "danger" }
                        )
                      }
                    >
                      <Trash2 className="w-4 h-4" />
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
                <Button className="gradient-primary text-primary-foreground shadow-glow" onClick={() => setAddSalaryOpen(true)}>
                  <Plus className="w-4 h-4 mr-1" />
                  Add Salary
                </Button>
              </div>
              <div className="overflow-auto border rounded-md">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40">
                    <tr>
                      <th className="text-left p-3">Sl</th>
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
                            {s.status === "active" ? "Active" : "Inactive"}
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
                                const activeComponents = components.filter((c) => c.is_active);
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
                {/* Selected tags */}
                <div className="flex flex-wrap gap-2">
                  {components
                    .filter((c) => addSalaryComponentIds.includes(c.id))
                    .map((c) => (
                      <Badge
                        key={c.id}
                        className={c.type === "earning" ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}
                      >
                        {c.name}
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
                <div className="flex gap-2">
                  <Input
                    placeholder="Search components... (voice supported)"
                    value={addComponentSearch}
                    onChange={(e) => setAddComponentSearch(e.target.value)}
                    className="h-9"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="h-9 px-2"
                    onClick={() => startVoiceSearch("add")}
                    title="Voice search"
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
                          {c.name}{" "}
                          <span className="text-muted-foreground">
                            ({c.type}) · {c.calculation_type === "percentage" ? `${c.value}%` : `৳${c.value}`}
                          </span>
                        </span>
                      </label>
                    ))}
                </div>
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
                        <div className="flex flex-wrap gap-2">
                          {(selectedSalary.components || []).map((c: any) => (
                            <Badge
                              key={c.id || c.component_id}
                              className={c.type === "earning" ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}
                            >
                              {c.component_name || "Component"}
                            </Badge>
                          ))}
                        </div>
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
                  {/* Show the specific employee being edited; lock the field to avoid changing target */}
                  <Input value={selectedSalary?.full_name || (employees.find(e => e.id === editSalaryForm.employee_id)?.full_name || "")} readOnly />
                </div>
                <div>
                  <Label>Basic Salary</Label>
                  <Input value={editSalaryForm.basic_salary} onChange={(e) => setEditSalaryForm((p) => ({ ...p, basic_salary: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Salary Components</Label>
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
                          {c.name}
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
                  <div className="flex gap-2 mb-2">
                    <Input
                      placeholder="Search components... (voice supported)"
                      value={editComponentSearch}
                      onChange={(e) => setEditComponentSearch(e.target.value)}
                      className="h-9"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      className="h-9 px-2"
                      onClick={() => startVoiceSearch("edit")}
                      title="Voice search"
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
                          <div key={c.id} className="flex items-center gap-3 text-sm">
                            <input
                              type="checkbox"
                              checked={!!st.checked}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setEditComponentStates((prev) => ({
                                  ...prev,
                                  [c.id]: { checked, value: prev[c.id]?.value ?? "" },
                                }));
                              }}
                            />
                            <div className="flex-1">
                              <span className="font-medium">{c.name}</span>{" "}
                              <span className="text-muted-foreground">
                                ({c.type}) · {c.calculation_type === "percentage" ? `${Number(c.value).toFixed(2)}%` : `৳${Number(c.value).toFixed(2)}`}
                              </span>
                            </div>
                            <Input
                              placeholder={c.calculation_type === "percentage" ? "Override %" : "Override ৳"}
                              type="number"
                              value={st.value}
                              onChange={(e) => {
                                const v = e.target.value;
                                setEditComponentStates((prev) => ({
                                  ...prev,
                                  [c.id]: { checked: prev[c.id]?.checked ?? false, value: v },
                                }));
                              }}
                              className="h-8 w-36"
                              disabled={!st.checked}
                            />
                          </div>
                        );
                      })}
                  </div>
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
        <div className="space-y-6">
          <div className="pt-2 flex flex-col md:flex-row gap-3">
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
            <div className="flex-1" />
            <Button className="gradient-primary text-primary-foreground shadow-glow" onClick={() => setAddRunOpen(true)}>
              <Plus className="w-4 h-4 mr-1" /> Add Payroll Run
            </Button>
          </div>

          <Dialog open={addRunOpen} onOpenChange={setAddRunOpen}>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Add New Payroll Run</DialogTitle>
                <DialogDescription>
                  Set the period and pay date. The system will pull active employee salaries and generate run items and payslips.
                </DialogDescription>
              </DialogHeader>
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <Label>Title <span className="text-destructive">*</span></Label>
                  <Input placeholder="Title" value={runForm.title} onChange={(e) => setRunForm((p) => ({ ...p, title: e.target.value }))} />
                </div>
                <div>
                  <Label>Payroll Frequency <span className="text-destructive">*</span></Label>
                  <Select value={runForm.frequency} onValueChange={(v) => setRunForm((p) => ({ ...p, frequency: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select Payroll Frequency" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="biweekly">Biweekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <Label>Pay Period Start <span className="text-destructive">*</span></Label>
                    <Input type="date" value={runForm.pay_period_start} onChange={(e) => setRunForm((p) => ({ ...p, pay_period_start: e.target.value }))} />
                  </div>
                  <div>
                    <Label>Pay Period End <span className="text-destructive">*</span></Label>
                    <Input type="date" value={runForm.pay_period_end} onChange={(e) => setRunForm((p) => ({ ...p, pay_period_end: e.target.value }))} />
                  </div>
                </div>
              <div className="flex items-center justify-between rounded-md border p-3">
                <div>
                  <Label className="block">Include attendance in calculation</Label>
                  <div className="text-xs text-muted-foreground mt-1">
                    Aggregates working/present days, overtime and unpaid leave for this period.
                  </div>
                </div>
                <Switch
                  checked={!!runForm.includeAttendance}
                  onCheckedChange={(v) => setRunForm((p) => ({ ...p, includeAttendance: !!v }))}
                />
              </div>
                <div>
                  <Label>Pay Date <span className="text-destructive">*</span></Label>
                  <Input type="date" value={runForm.pay_date} onChange={(e) => setRunForm((p) => ({ ...p, pay_date: e.target.value }))} />
                </div>
                <div>
                  <Label>Notes</Label>
                  <Textarea placeholder="Notes" value={runForm.notes} onChange={(e) => setRunForm((p) => ({ ...p, notes: e.target.value }))} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setAddRunOpen(false)}>Cancel</Button>
                <Button
                  className="gradient-primary text-primary-foreground shadow-glow"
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
                  Save
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <div className="space-y-3">
            <h2 className="text-lg font-semibold">Payroll Runs</h2>
            <div className="overflow-auto border rounded-md">
              <table className="w-full text-sm">
                <thead className="bg-muted/40">
                  <tr>
                    <th className="text-left p-3">Sl</th>
                    <th className="text-left p-3">Title</th>
                    <th className="text-left p-3">Frequency</th>
                    <th className="text-left p-3">Pay Period</th>
                    <th className="text-left p-3">Pay Date</th>
                    <th className="text-left p-3">Employees</th>
                    <th className="text-left p-3">Gross Pay</th>
                    <th className="text-left p-3">Net Pay</th>
                    <th className="text-left p-3">Status</th>
                    <th className="text-right p-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {runs.map((r, idx) => (
                    <tr key={r.id} className="border-t">
                      <td className="p-3">{idx + 1}</td>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <span>{r.title}</span>
                          {r.include_attendance === true && (
                            <Badge className="bg-primary/10 text-primary">Attendance</Badge>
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
                        <div>to {String(r.pay_period_end).slice(0, 10)}</div>
                      </td>
                      <td className="p-3 font-semibold">{String(r.pay_date).slice(0, 10)}</td>
                      <td className="p-3">{r.total_employees}</td>
                      <td className="p-3 text-success font-semibold">{Number(r.gross_pay).toFixed(2)}</td>
                      <td className="p-3 text-primary font-semibold">{Number(r.net_pay).toFixed(2)}</td>
                      <td className="p-3">
                        <Badge className={r.status === "completed" ? "bg-success/10 text-success" : "bg-info/10 text-info"}>
                          {r.status === "completed" ? "Completed" : r.status}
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
                            title="Generate Payslips"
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
                <div className="p-6 text-center text-muted-foreground">No payroll runs yet. Click “Add Payroll Run” to create one.</div>
              )}
            </div>
          </div>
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

          {(() => {
            // Group payslips by payroll_run_id
            const runIdToGroup = new Map<string, { runId: string; title: string; payPeriod: string; payDate: string; items: any[]; totals: { net: number } }>();
            const runTitleMap = new Map((runs as any[]).map((r: any) => [String(r.id), String(r.title || "")]));
            for (const p of payslips as any[]) {
              const runId = String(p.payroll_run_id || "");
              if (!runIdToGroup.has(runId)) {
                const rawTitle = runTitleMap.get(runId) || String(p.payroll_title || "");
                const derivedTitle = rawTitle ? rawTitle.charAt(0).toUpperCase() + rawTitle.slice(1) : "";
                runIdToGroup.set(runId, {
                  runId,
                  title: derivedTitle || "Untitled",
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
            const groups = Array.from(runIdToGroup.values());

            // Determine which group should be initially open from ?runId=
            const qs = new URLSearchParams(location.search);
            const openFromQuery = qs.get("runId") || "";

            const currency = (n: any) => Number(n || 0).toFixed(2);

            return (
              <div className="space-y-4">
                {groups.map((g) => (
                  <details key={g.runId} open={openFromQuery && g.runId === openFromQuery} className="group rounded-md border bg-card">
                    <summary className="cursor-pointer select-none list-none">
                      <div className="flex items-center justify-between p-4">
                        <div className="flex items-center gap-3">
                          <ChevronRight className="w-4 h-4 transition-transform group-open:rotate-90 text-foreground/70" />
                          <div>
                            <div className="font-semibold text-lg text-primary">{g.title}</div>
                            <div className="text-xs text-muted-foreground">
                              {g.payPeriod} · Pay Date: {g.payDate}
                            </div>
                          </div>
                          <Badge className="bg-accent text-accent-foreground">{g.items.length} payslip(s)</Badge>
                        </div>
                        <div className="text-sm">
                          <span className="text-muted-foreground mr-2">Total Net</span>
                          <span className="font-semibold text-primary">{currency(g.totals.net)}</span>
                        </div>
                      </div>
                    </summary>
                    <div className="mt-0 border-t p-0">
                      <div className="overflow-auto">
                        <table className="w-full text-sm">
                          <thead className="bg-accent/20">
                            <tr>
                              <th className="text-left p-3">Payslip No</th>
                              <th className="text-left p-3">Employee</th>
                              <th className="text-left p-3">Pay Period</th>
                              <th className="text-left p-3">Pay Date</th>
                              <th className="text-right p-3">Gross</th>
                              <th className="text-right p-3">Deductions</th>
                              <th className="text-right p-3">Net</th>
                              <th className="text-right p-3">Status</th>
                              <th className="text-right p-3">Actions</th>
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
                                    Download PDF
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
                {groups.length === 0 && (
                  <Card>
                    <CardContent className="p-6 text-center text-muted-foreground">No payslips found.</CardContent>
                  </Card>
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
