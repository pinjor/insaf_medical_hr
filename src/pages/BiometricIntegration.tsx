import { useMemo, useState } from "react";
import { Fingerprint, Loader2, Plus, RefreshCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useEmployees } from "@/hooks/useEmployees";
import {
  useBiometricMachines,
  useCreateBiometricMachine,
  useUpdateBiometricMachine,
  useTestBiometricMachine,
  useSyncBiometricMachine,
  useBiometricSyncRuns,
  useBiometricMappings,
  useCreateBiometricMapping,
  useDeleteBiometricMapping,
} from "@/hooks/useBiometricIntegration";

const defaultMachineForm = {
  name: "",
  machine_code: "",
  vendor: "",
  base_url: "",
  logs_endpoint: "/logs",
  auth_type: "none",
  auth_username: "",
  auth_password: "",
  auth_token: "",
  is_active: true,
};

const BiometricIntegration = () => {
  const [machineForm, setMachineForm] = useState(defaultMachineForm);
  const [selectedMachineId, setSelectedMachineId] = useState<string>("");
  const [mappingForm, setMappingForm] = useState({
    machine_id: "",
    employee_id: "",
    machine_user_id: "",
    machine_user_name: "",
  });

  const { data: machines = [], isLoading: machinesLoading } = useBiometricMachines();
  const { data: mappings = [] } = useBiometricMappings();
  const { data: employees = [] } = useEmployees();
  const { data: syncRuns = [] } = useBiometricSyncRuns(selectedMachineId || undefined);

  const createMachine = useCreateBiometricMachine();
  const updateMachine = useUpdateBiometricMachine();
  const testMachine = useTestBiometricMachine();
  const syncMachine = useSyncBiometricMachine();
  const createMapping = useCreateBiometricMapping();
  const deleteMapping = useDeleteBiometricMapping();

  const selectedMachine = useMemo(
    () => machines.find((machine) => machine.id === selectedMachineId),
    [machines, selectedMachineId]
  );

  const upsertMachine = async () => {
    if (!machineForm.name || !machineForm.machine_code || !machineForm.vendor || !machineForm.base_url) {
      return;
    }

    const payload = {
      ...machineForm,
      auth_username: machineForm.auth_type === "basic" ? machineForm.auth_username : undefined,
      auth_password: machineForm.auth_type === "basic" ? machineForm.auth_password : undefined,
      auth_token: machineForm.auth_type === "bearer" ? machineForm.auth_token : undefined,
    };

    if (selectedMachine) {
      await updateMachine.mutateAsync({ id: selectedMachine.id, payload });
    } else {
      await createMachine.mutateAsync(payload);
    }

    setMachineForm(defaultMachineForm);
    setSelectedMachineId("");
  };

  const editMachine = () => {
    if (!selectedMachine) return;
    setMachineForm({
      name: selectedMachine.name,
      machine_code: selectedMachine.machine_code,
      vendor: selectedMachine.vendor,
      base_url: selectedMachine.base_url,
      logs_endpoint: selectedMachine.logs_endpoint || "/logs",
      auth_type: selectedMachine.auth_type || "none",
      auth_username: "",
      auth_password: "",
      auth_token: "",
      is_active: selectedMachine.is_active,
    });
  };

  const saveMapping = async () => {
    if (!mappingForm.machine_id || !mappingForm.employee_id || !mappingForm.machine_user_id) return;
    await createMapping.mutateAsync(mappingForm);
    setMappingForm({
      machine_id: "",
      employee_id: "",
      machine_user_id: "",
      machine_user_name: "",
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Fingerprint className="w-6 h-6" />
          Machine Integration
        </h1>
        <p className="text-muted-foreground mt-1">
          Configure two biometric machines, sync real logs, and map machine IDs to employees.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>{selectedMachine ? "Update Machine" : "Add Machine"}</CardTitle>
            <CardDescription>Use real machine URL and endpoint. No mock data.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Name</Label>
                <Input
                  value={machineForm.name}
                  onChange={(e) => setMachineForm((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="Fingerprint-1"
                />
              </div>
              <div>
                <Label>Machine Code</Label>
                <Input
                  value={machineForm.machine_code}
                  onChange={(e) =>
                    setMachineForm((prev) => ({ ...prev, machine_code: e.target.value }))
                  }
                  placeholder="MCH-01"
                />
              </div>
              <div>
                <Label>Vendor</Label>
                <Input
                  value={machineForm.vendor}
                  onChange={(e) => setMachineForm((prev) => ({ ...prev, vendor: e.target.value }))}
                  placeholder="ZKTeco"
                />
              </div>
              <div>
                <Label>Auth Type</Label>
                <select
                  className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                  value={machineForm.auth_type}
                  onChange={(e) => setMachineForm((prev) => ({ ...prev, auth_type: e.target.value }))}
                >
                  <option value="none">None</option>
                  <option value="basic">Basic</option>
                  <option value="bearer">Bearer</option>
                </select>
              </div>
            </div>

            <div>
              <Label>Base URL</Label>
              <Input
                value={machineForm.base_url}
                onChange={(e) => setMachineForm((prev) => ({ ...prev, base_url: e.target.value }))}
                placeholder="http://192.168.1.10:8080"
              />
            </div>
            <div>
              <Label>Logs Endpoint</Label>
              <Input
                value={machineForm.logs_endpoint}
                onChange={(e) =>
                  setMachineForm((prev) => ({ ...prev, logs_endpoint: e.target.value }))
                }
                placeholder="/api/attendance-logs"
              />
            </div>

            {machineForm.auth_type === "basic" && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Username</Label>
                  <Input
                    value={machineForm.auth_username}
                    onChange={(e) =>
                      setMachineForm((prev) => ({ ...prev, auth_username: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <Label>Password</Label>
                  <Input
                    type="password"
                    value={machineForm.auth_password}
                    onChange={(e) =>
                      setMachineForm((prev) => ({ ...prev, auth_password: e.target.value }))
                    }
                  />
                </div>
              </div>
            )}

            {machineForm.auth_type === "bearer" && (
              <div>
                <Label>Token</Label>
                <Input
                  type="password"
                  value={machineForm.auth_token}
                  onChange={(e) => setMachineForm((prev) => ({ ...prev, auth_token: e.target.value }))}
                />
              </div>
            )}

            <div className="flex items-center justify-between">
              <Label>Active</Label>
              <Switch
                checked={machineForm.is_active}
                onCheckedChange={(checked) => setMachineForm((prev) => ({ ...prev, is_active: checked }))}
              />
            </div>

            <div className="flex gap-2">
              <Button
                onClick={upsertMachine}
                disabled={createMachine.isPending || updateMachine.isPending}
              >
                {createMachine.isPending || updateMachine.isPending ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4 mr-2" />
                )}
                {selectedMachine ? "Update Machine" : "Add Machine"}
              </Button>
              {selectedMachine && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setSelectedMachineId("");
                    setMachineForm(defaultMachineForm);
                  }}
                >
                  Clear
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Configured Machines</CardTitle>
            <CardDescription>Target: 2 employee fingerprint machines</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {machinesLoading ? (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading machines...
              </div>
            ) : machines.length === 0 ? (
              <p className="text-sm text-muted-foreground">No machines configured yet.</p>
            ) : (
              machines.map((machine) => (
                <div
                  key={machine.id}
                  className={`rounded-md border p-3 ${
                    selectedMachineId === machine.id ? "border-primary" : "border-border"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold">{machine.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {machine.vendor} | {machine.machine_code}
                      </p>
                      <p className="text-xs text-muted-foreground">{machine.base_url}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => setSelectedMachineId(machine.id)}>
                        Select
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => testMachine.mutate(machine.id)}>
                        Test
                      </Button>
                      <Button variant="default" size="sm" onClick={() => syncMachine.mutate(machine.id)}>
                        <RefreshCcw className="w-3 h-3 mr-1" /> Sync
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
            <Button variant="outline" onClick={editMachine} disabled={!selectedMachineId}>
              Load Selected for Edit
            </Button>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Employee-Machine Mapping</CardTitle>
            <CardDescription>Map each machine user ID to an employee record.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Machine</Label>
                <select
                  className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                  value={mappingForm.machine_id}
                  onChange={(e) => setMappingForm((prev) => ({ ...prev, machine_id: e.target.value }))}
                >
                  <option value="">Select machine</option>
                  {machines.map((machine) => (
                    <option key={machine.id} value={machine.id}>
                      {machine.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Employee</Label>
                <select
                  className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                  value={mappingForm.employee_id}
                  onChange={(e) => setMappingForm((prev) => ({ ...prev, employee_id: e.target.value }))}
                >
                  <option value="">Select employee</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.full_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Machine User ID</Label>
                <Input
                  value={mappingForm.machine_user_id}
                  onChange={(e) =>
                    setMappingForm((prev) => ({ ...prev, machine_user_id: e.target.value }))
                  }
                />
              </div>
              <div>
                <Label>Machine User Name</Label>
                <Input
                  value={mappingForm.machine_user_name}
                  onChange={(e) =>
                    setMappingForm((prev) => ({ ...prev, machine_user_name: e.target.value }))
                  }
                />
              </div>
            </div>
            <Button onClick={saveMapping} disabled={createMapping.isPending}>
              {createMapping.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Save Mapping
            </Button>

            <div className="space-y-2 pt-2">
              {mappings.map((mapping) => (
                <div key={mapping.id} className="border rounded-md p-2 flex items-center justify-between">
                  <div className="text-sm">
                    <p className="font-medium">{mapping.employee_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {mapping.machine_name} | machine_user_id: {mapping.machine_user_id}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => deleteMapping.mutate(mapping.id)}
                    disabled={deleteMapping.isPending}
                  >
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Sync History</CardTitle>
            <CardDescription>Recent runs for selected machine.</CardDescription>
          </CardHeader>
          <CardContent>
            {!selectedMachineId ? (
              <p className="text-sm text-muted-foreground">Select a machine to view sync history.</p>
            ) : syncRuns.length === 0 ? (
              <p className="text-sm text-muted-foreground">No sync run found yet.</p>
            ) : (
              <div className="space-y-2">
                {syncRuns.map((run) => (
                  <div key={run.id} className="border rounded-md p-2">
                    <p className="text-sm font-medium">{run.status.toUpperCase()}</p>
                    <p className="text-xs text-muted-foreground">
                      fetched: {run.records_fetched} | inserted: {run.records_inserted}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      started: {new Date(run.started_at).toLocaleString()}
                    </p>
                    {run.error_message ? (
                      <p className="text-xs text-destructive">{run.error_message}</p>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default BiometricIntegration;
