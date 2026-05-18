import { apiClient } from "@/lib/api-client";
import { API, API_BASE_URL } from "@/lib/api-endpoints";

export interface PayrollComponent {
  id: string;
  name: string;
  description?: string;
  type: "earning" | "deduction";
  calculation_type: "fixed" | "percentage";
  value: number;
  is_active: boolean;
  is_statutory: boolean;
  scope?: "recurring" | "monthly";
  percentage_base?: "basic" | "gross";
}

export interface MonthlyBonusBulkPayload {
  batch_name: string;
  year: number;
  month: number;
  component_id: string;
  calculation_type: "fixed" | "percentage";
  value: number;
  percentage_base?: "basic" | "gross";
  notes?: string;
  employee_ids?: string[];
  department?: string;
  select_all_active?: boolean;
}

export interface EmployeeSalary {
  id: string;
  employee_id: string;
  basic_salary: number;
  status: "active" | "inactive";
  effective_from: string;
  notes?: string;
  created_at?: string;
  full_name?: string;
  employee_id_code?: string;
  department?: string;
  designation?: string;
  components?: any[];
}

export interface PayrollRun {
  id: string;
  title: string;
  frequency: "weekly" | "biweekly" | "monthly";
  pay_period_start: string;
  pay_period_end: string;
  pay_date: string;
  status: "draft" | "processing" | "completed" | "cancelled";
  total_employees: number;
  gross_pay: number;
  net_pay: number;
  notes?: string;
}

export interface Payslip {
  id: string;
  payslip_number: string;
  payroll_run_id?: string;
  employee_id: string;
  full_name?: string;
  pay_period_start: string;
  pay_period_end: string;
  pay_date: string;
  gross_pay: number;
  deductions_total: number;
  net_pay: number;
  status: "generated" | "downloaded";
  generated_at: string;
  payroll_title?: string;
}

export const payrollService = {
  getComponents: (params?: { search?: string; type?: string; calculationType?: string; status?: string }) => {
    const q = new URLSearchParams();
    if (params?.search) q.set("search", params.search);
    if (params?.type) q.set("type", params.type);
    if (params?.calculationType) q.set("calculationType", params.calculationType);
    if (params?.status) q.set("status", params.status);
    const suffix = q.toString() ? `?${q.toString()}` : "";
    return apiClient.get<PayrollComponent[]>(`${API.payroll.components}${suffix}`);
  },
  createComponent: (payload: Partial<PayrollComponent>) =>
    apiClient.post<PayrollComponent>(API.payroll.components, payload),
  updateComponent: (id: string, payload: Partial<PayrollComponent>) =>
    apiClient.put<PayrollComponent>(API.payroll.componentById(id), payload),
  deleteComponent: (id: string) => apiClient.delete(API.payroll.componentById(id)),

  getEmployeeSalaries: () => apiClient.get<EmployeeSalary[]>(API.payroll.employeeSalaries),
  upsertEmployeeSalary: (payload: any) => apiClient.post<EmployeeSalary>(API.payroll.employeeSalaries, payload),
  updateEmployeeSalary: (id: string, payload: any) =>
    apiClient.put<EmployeeSalary>(API.payroll.employeeSalaryById(id), payload),
  deleteEmployeeSalary: (id: string) => apiClient.delete<{ message: string }>(API.payroll.employeeSalaryById(id)),

  getRuns: (params?: { search?: string; frequency?: string; status?: string; from?: string; to?: string }) => {
    const q = new URLSearchParams();
    if (params?.search) q.set("search", params.search);
    if (params?.frequency) q.set("frequency", params.frequency);
    if (params?.status) q.set("status", params.status);
    if (params?.from) q.set("from", params.from);
    if (params?.to) q.set("to", params.to);
    const suffix = q.toString() ? `?${q.toString()}` : "";
    return apiClient.get<PayrollRun[]>(`${API.payroll.runs}${suffix}`);
  },
  createRun: (payload: any) => apiClient.post<PayrollRun>(API.payroll.runs, payload),
  importRuns: (rows: any[]) => apiClient.post<{ inserted: number }>(API.payroll.runsImport, { rows }),
  exportRunsCsvUrl: (params?: { search?: string; frequency?: string; status?: string }) => {
    const q = new URLSearchParams();
    if (params?.search) q.set("search", params.search);
    if (params?.frequency) q.set("frequency", params.frequency);
    if (params?.status) q.set("status", params.status);
    const suffix = q.toString() ? `?${q.toString()}` : "";
    const base = API_BASE_URL.replace(/\/+$/, "");
    return `${base}${API.payroll.runsExportCsv}${suffix}`;
  },
  getRunItems: (id: string) => apiClient.get<any[]>(API.payroll.runItems(id)),
  updateRunAttendance: (id: string, includeAttendance: boolean) =>
    apiClient.put<any>(`${API.payroll.runs}/${id}/attendance`, { includeAttendance }),
  recalculateRunAttendance: (id: string) =>
    apiClient.put<{ updated: number; gross_pay: number; net_pay: number }>(`${API.payroll.runs}/${id}/recalculate-attendance`, {}),
  // Robust delete: try POST fallback first, then DELETE
  deleteRun: async (id: string) => {
    try {
      return await apiClient.post<{ deleted: boolean }>(`${API.payroll.runs}/${id}/delete`, {});
    } catch (e) {
      // Fallback to DELETE if POST route is unavailable
      return await apiClient.delete<{ deleted: boolean }>(`${API.payroll.runs}/${id}`);
    }
  },
  generatePayslipsForRun: (id: string, force = true) =>
    apiClient.post<{ generated: number; payslip_ids: string[] }>(
      `${API.payroll.runs}/${id}/generate-payslips${force ? "?force=true" : ""}`,
      { force }
    ),

  getPayslips: (params?: { employee_id?: string; status?: string; search?: string; from?: string; to?: string }) => {
    const q = new URLSearchParams();
    if (params?.employee_id) q.set("employee_id", params.employee_id);
    if (params?.status) q.set("status", params.status);
    if (params?.search) q.set("search", params.search);
    if (params?.from) q.set("from", params.from);
    if (params?.to) q.set("to", params.to);
    const suffix = q.toString() ? `?${q.toString()}` : "";
    return apiClient.get<Payslip[]>(`${API.payroll.payslips}${suffix}`);
  },
  markPayslipDownloaded: (id: string) => apiClient.put<Payslip>(API.payroll.payslipDownload(id), {}),
  payslipPdfUrl: (id: string) => {
    const base = API_BASE_URL.replace(/\/+$/, "");
    // cache-bust to always fetch latest server-side PDF template
    return `${base}${API.payroll.payslipPdf(id)}?v=tabular-${Date.now()}`;
  },
  runReportPdfUrl: (id: string, includeAttendance?: boolean) => {
    const base = API_BASE_URL.replace(/\/+$/, "");
    const q = new URLSearchParams();
    q.set("v", String(Date.now()));
    if (includeAttendance !== undefined) q.set("includeAttendance", includeAttendance ? "true" : "false");
    return `${base}${API.payroll.runs}/${id}/pdf?${q.toString()}`;
  },
  generatePayslipFromRunItem: (runItemId: string) =>
    apiClient.post<any>(API.payroll.runItemGeneratePayslip(runItemId), {}),
  getSalaryProcess: (employeeId: string, month: number, year: number, payrollType = "provisional") =>
    apiClient.get<any>(
      `${API.payroll.salaryProcess}?employee_id=${encodeURIComponent(employeeId)}&month=${month}&year=${year}&payroll_type=${encodeURIComponent(payrollType)}`
    ),
  saveSalaryProcess: (payload: any) => apiClient.post<any>(API.payroll.salaryProcess, payload),
  approveSalaryProcess: (id: string) => apiClient.put<any>(API.payroll.salaryProcessApprove(id), {}),
  generatePayslipFromProcess: (id: string) => apiClient.post<any>(API.payroll.salaryProcessPayslip(id), {}),

  getMonthlyBatches: (year: number, month: number) =>
    apiClient.get<any[]>(`${API.payroll.monthlyBatches}?year=${year}&month=${month}`),
  getMonthlyBatch: (id: string) => apiClient.get<any>(API.payroll.monthlyBatchById(id)),
  previewMonthlyBonus: (payload: MonthlyBonusBulkPayload) =>
    apiClient.post<{ rows: any[]; skipped: any[]; total_amount: number; employee_count: number }>(
      API.payroll.monthlyAssignmentsPreview,
      payload
    ),
  applyMonthlyBonusBulk: (payload: MonthlyBonusBulkPayload) =>
    apiClient.post<{ batch: any; applied: number; skipped: any[]; total_amount: number }>(
      API.payroll.monthlyAssignmentsBulk,
      payload
    ),
  deleteMonthlyBatch: (id: string) => apiClient.delete<{ deleted: boolean }>(API.payroll.monthlyBatchById(id)),
};
