import { apiClient } from "@/lib/api-client";

export interface BiometricMachine {
  id: string;
  name: string;
  machine_code: string;
  vendor: string;
  integration_type: string;
  base_url: string;
  logs_endpoint: string;
  auth_type: "none" | "basic" | "bearer";
  is_active: boolean;
  last_sync_at?: string;
  created_at: string;
  updated_at: string;
}

export interface BiometricSyncRun {
  id: string;
  status: "running" | "success" | "failed";
  started_at: string;
  completed_at?: string;
  records_fetched: number;
  records_inserted: number;
  error_message?: string;
}

export interface BiometricMapping {
  id: string;
  machine_id: string;
  machine_name: string;
  employee_id: string;
  employee_name: string;
  employee_code?: string;
  machine_user_id: string;
  machine_user_name?: string;
  is_active: boolean;
}

export const biometricIntegrationService = {
  getMachines: (): Promise<BiometricMachine[]> =>
    apiClient.get("/biometric-integration/machines"),

  createMachine: (payload: Partial<BiometricMachine> & Record<string, any>): Promise<BiometricMachine> =>
    apiClient.post("/biometric-integration/machines", payload),

  updateMachine: (
    id: string,
    payload: Partial<BiometricMachine> & Record<string, any>
  ): Promise<BiometricMachine> => apiClient.put(`/biometric-integration/machines/${id}`, payload),

  testMachine: (id: string): Promise<{ status: string; message: string }> =>
    apiClient.post(`/biometric-integration/machines/${id}/test`),

  syncMachine: (
    id: string
  ): Promise<{ status: string; recordsFetched: number; recordsInserted: number }> =>
    apiClient.post(`/biometric-integration/machines/${id}/sync`),

  getSyncRuns: (id: string): Promise<BiometricSyncRun[]> =>
    apiClient.get(`/biometric-integration/machines/${id}/sync-runs`),

  processRaw: (id: string): Promise<{ processed_raw: number; attendance_upserts: number }> =>
    apiClient.post(`/biometric-integration/machines/${id}/process-raw`),

  syncAll: (): Promise<{ totalMachines: number; results: any[] }> =>
    apiClient.post(`/biometric-integration/sync-all`),

  getMappings: (): Promise<BiometricMapping[]> =>
    apiClient.get("/biometric-integration/mappings"),

  createMapping: (payload: {
    machine_id: string;
    employee_id: string;
    machine_user_id: string;
    machine_user_name?: string;
    is_active?: boolean;
  }): Promise<BiometricMapping> => apiClient.post("/biometric-integration/mappings", payload),

  deleteMapping: (id: string): Promise<{ success: boolean }> =>
    apiClient.delete(`/biometric-integration/mappings/${id}`),
};
