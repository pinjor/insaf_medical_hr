import { useMemo, useState } from "react";
import { Fingerprint, Loader2, Plus, RefreshCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  useProcessBiometricRaw,
} from "@/hooks/useBiometricIntegration";
import { useTranslation } from "react-i18next";
import type { BiometricMachine } from "@/services/biometricIntegration";
import { API_BASE_URL } from "@/lib/api-endpoints";

const defaultMachineForm = {
  name: "",
  machine_code: "",
  vendor: "",
  integration_type: "adms_push",
  base_url: "",
  logs_endpoint: "/logs",
  auth_type: "none",
  auth_username: "",
  auth_password: "",
  auth_token: "",
  is_active: true,
};

const BiometricIntegration = () => {
  const { t } = useTranslation();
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
  const { mutate: processRaw, isPending: isProcessing } = useProcessBiometricRaw();
  const createMapping = useCreateBiometricMapping();
  const deleteMapping = useDeleteBiometricMapping();

  const { admsHost, admsPort } = useMemo(() => {
    try {
      // ADMS endpoints live on the same backend as the API (at /iclock).
      const u = new URL(API_BASE_URL, window.location.origin);
      return { admsHost: u.hostname, admsPort: u.port || (u.protocol === "https:" ? "443" : "80") };
    } catch {
      return { admsHost: window.location.hostname, admsPort: "3001" };
    }
  }, []);

  const selectedMachine = useMemo(
    () => machines.find((machine) => machine.id === selectedMachineId),
    [machines, selectedMachineId]
  );

  const upsertMachine = async () => {
    const isPush = machineForm.integration_type === "adms_push";
    if (!machineForm.name || !machineForm.machine_code || !machineForm.vendor || (!isPush && !machineForm.base_url)) {
      return;
    }

    const payload = {
      ...machineForm,
      auth_type: machineForm.auth_type as BiometricMachine["auth_type"],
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
      integration_type: selectedMachine.integration_type || "pull_api",
      base_url: selectedMachine.integration_type === "adms_push" ? "" : selectedMachine.base_url,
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
        <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
          <Fingerprint className="w-6 h-6" />
          {t("biometric.title")}
        </h1>
        <p className="text-muted-foreground mt-1">
          {t("biometric.subtitle")}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>{selectedMachine ? t("biometric.updateMachine") : t("biometric.addMachine")}</CardTitle>
            <CardDescription>{t("biometric.cardDesc")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>{t("biometric.name")}</Label>
                <Input
                  value={machineForm.name}
                  onChange={(e) => setMachineForm((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder={t("biometric.placeholderName")}
                />
              </div>
              <div>
                <Label>{t("biometric.machineCode")}</Label>
                <Input
                  value={machineForm.machine_code}
                  onChange={(e) =>
                    setMachineForm((prev) => ({ ...prev, machine_code: e.target.value }))
                  }
                  placeholder={t("biometric.placeholderMachineCode")}
                />
              </div>
              <div>
                <Label>{t("biometric.vendor")}</Label>
                <Input
                  value={machineForm.vendor}
                  onChange={(e) => setMachineForm((prev) => ({ ...prev, vendor: e.target.value }))}
                  placeholder={t("biometric.placeholderVendor")}
                />
              </div>
              <div>
                <Label>{t("biometric.authType")}</Label>
                <select
                  className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                  value={machineForm.auth_type}
                  onChange={(e) => setMachineForm((prev) => ({ ...prev, auth_type: e.target.value }))}
                >
                  <option value="none">{t("biometric.authNone")}</option>
                  <option value="basic">{t("biometric.authBasic")}</option>
                  <option value="bearer">{t("biometric.authBearer")}</option>
                </select>
              </div>
            </div>

            <div>
              <Label>{t("biometric.integrationType", "Connection type")}</Label>
              <select
                className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                value={machineForm.integration_type}
                onChange={(e) => setMachineForm((prev) => ({ ...prev, integration_type: e.target.value }))}
              >
                <option value="adms_push">
                  {t("biometric.typeAdmsPush", "ZKTeco ADMS / Cloud push (device sends punches)")}
                </option>
                <option value="pull_api">
                  {t("biometric.typePullApi", "HTTP API pull (server fetches logs)")}
                </option>
              </select>
            </div>

            {machineForm.integration_type === "adms_push" ? (
              <div className="rounded-md border border-dashed p-3 text-sm space-y-1">
                <p className="font-medium">{t("biometric.admsHowTo", "Device setup (Comm. → Cloud Server Setting / ADMS)")}</p>
                <p className="text-muted-foreground">
                  {t("biometric.admsServer", "Server address")}: <code>{admsHost}</code> ·{" "}
                  {t("biometric.admsPort", "Port")}: <code>{admsPort}</code>
                </p>
                <p className="text-muted-foreground">
                  {t(
                    "biometric.admsSerialHint",
                    "Machine Code must equal the device serial number (SN). Unknown devices that connect are added here automatically as inactive."
                  )}
                </p>
              </div>
            ) : (
            <>
            <div>
              <Label>{t("biometric.baseUrl")}</Label>
              <Input
                value={machineForm.base_url}
                onChange={(e) => setMachineForm((prev) => ({ ...prev, base_url: e.target.value }))}
                placeholder={t("biometric.placeholderBaseUrl")}
              />
            </div>
            <div>
              <Label>{t("biometric.logsEndpoint")}</Label>
              <Input
                value={machineForm.logs_endpoint}
                onChange={(e) =>
                  setMachineForm((prev) => ({ ...prev, logs_endpoint: e.target.value }))
                }
                placeholder={t("biometric.placeholderLogsEndpoint")}
              />
            </div>
            </>
            )}

            {machineForm.auth_type === "basic" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>{t("biometric.username")}</Label>
                  <Input
                    value={machineForm.auth_username}
                    onChange={(e) =>
                      setMachineForm((prev) => ({ ...prev, auth_username: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <Label>{t("biometric.password")}</Label>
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
                <Label>{t("biometric.token")}</Label>
                <Input
                  type="password"
                  value={machineForm.auth_token}
                  onChange={(e) => setMachineForm((prev) => ({ ...prev, auth_token: e.target.value }))}
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <Label>{t("biometric.active")}</Label>
              <Switch
                checked={machineForm.is_active}
                onCheckedChange={(checked) => setMachineForm((prev) => ({ ...prev, is_active: checked }))}
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <Button
                onClick={upsertMachine}
                disabled={createMachine.isPending || updateMachine.isPending}
                className="w-full sm:w-auto"
              >
                {createMachine.isPending || updateMachine.isPending ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4 mr-2" />
                )}
                {selectedMachine ? t("biometric.updateMachine") : t("biometric.addMachine")}
              </Button>
              {selectedMachine && (
                <Button
                  variant="outline"
                  className="w-full sm:w-auto"
                  onClick={() => {
                    setSelectedMachineId("");
                    setMachineForm(defaultMachineForm);
                  }}
                >
                  {t("biometric.clear")}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("biometric.configuredMachines")}</CardTitle>
            <CardDescription>{t("biometric.targetDesc")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {machinesLoading ? (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" /> {t("biometric.loadingMachines")}
              </div>
            ) : machines.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("biometric.noMachines")}</p>
            ) : (
              machines.map((machine) => (
                <div
                  key={machine.id}
                  className={`rounded-md border p-3 ${
                    selectedMachineId === machine.id ? "border-primary" : "border-border"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold break-words">{machine.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {machine.vendor} | {machine.machine_code}
                      </p>
                      <p className="text-xs text-muted-foreground break-all">
                        {machine.integration_type === "adms_push"
                          ? `ADMS push · ${
                              machine.last_sync_at
                                ? `${t("biometric.lastContact", "last contact")} ${new Date(machine.last_sync_at).toLocaleString()}`
                                : t("biometric.neverConnected", "never connected")
                            }`
                          : machine.base_url}
                      </p>
                      {!machine.is_active && (
                        <Badge variant="outline" className="mt-1">{t("biometric.inactive", "Inactive")}</Badge>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 w-full sm:w-auto">
                      <Button variant="outline" size="sm" className="w-full" onClick={() => setSelectedMachineId(machine.id)}>
                        {t("biometric.select")}
                      </Button>
                      <Button variant="outline" size="sm" className="w-full" onClick={() => testMachine.mutate(machine.id)}>
                        {t("biometric.test")}
                      </Button>
                      <Button variant="default" size="sm" className="w-full" onClick={() => syncMachine.mutate(machine.id)}>
                        <RefreshCcw className="w-3 h-3 mr-1" /> {t("biometric.sync")}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        className="w-full"
                        onClick={() => processRaw(machine.id)}
                        disabled={isProcessing}
                        title={t("biometric.processNowHint")}
                      >
                        {isProcessing ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : null}
                        {t("biometric.processNow", "Process Now")}
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
            <Button variant="outline" className="w-full sm:w-auto" onClick={editMachine} disabled={!selectedMachineId}>
              {t("biometric.loadSelectedForEdit")}
            </Button>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>{t("biometric.mappingTitle")}</CardTitle>
            <CardDescription>{t("biometric.mappingDesc")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>{t("biometric.machine")}</Label>
                <select
                  className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                  value={mappingForm.machine_id}
                  onChange={(e) => setMappingForm((prev) => ({ ...prev, machine_id: e.target.value }))}
                >
                  <option value="">{t("biometric.selectMachine")}</option>
                  {machines.map((machine) => (
                    <option key={machine.id} value={machine.id}>
                      {machine.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label>{t("payroll.employeeColumn")}</Label>
                <select
                  className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                  value={mappingForm.employee_id}
                  onChange={(e) => setMappingForm((prev) => ({ ...prev, employee_id: e.target.value }))}
                >
                  <option value="">{t("biometric.selectEmployeeOpt")}</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.full_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label>{t("biometric.machineUserId")}</Label>
                <Input
                  value={mappingForm.machine_user_id}
                  onChange={(e) =>
                    setMappingForm((prev) => ({ ...prev, machine_user_id: e.target.value }))
                  }
                />
              </div>
              <div>
                <Label>{t("biometric.machineUserName")}</Label>
                <Input
                  value={mappingForm.machine_user_name}
                  onChange={(e) =>
                    setMappingForm((prev) => ({ ...prev, machine_user_name: e.target.value }))
                  }
                />
              </div>
            </div>
            <Button onClick={saveMapping} disabled={createMapping.isPending} className="w-full sm:w-auto">
              {createMapping.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              {t("biometric.saveMapping")}
            </Button>

            <div className="space-y-2 pt-2">
              {mappings.map((mapping) => (
                <div key={mapping.id} className="border rounded-md p-2 flex items-start justify-between gap-2">
                  <div className="text-sm min-w-0">
                    <p className="font-medium break-words">{mapping.employee_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {mapping.machine_name} | {t("biometric.machineUserId")}: {mapping.machine_user_id}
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
            <CardTitle>{t("biometric.syncHistory")}</CardTitle>
            <CardDescription>{t("biometric.syncHistoryDesc")}</CardDescription>
          </CardHeader>
          <CardContent>
            {!selectedMachineId ? (
              <p className="text-sm text-muted-foreground">{t("biometric.selectMachineHistory")}</p>
            ) : syncRuns.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("biometric.noSyncRun")}</p>
            ) : (
              <div className="space-y-2">
                {syncRuns.map((run) => (
                  <div key={run.id} className="border rounded-md p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge
                        className={
                          run.status === "success"
                            ? "bg-success/10 text-success"
                            : run.status === "failed"
                            ? "bg-destructive/10 text-destructive"
                            : "bg-warning/10 text-warning"
                        }
                      >
                        {run.status.toUpperCase()}
                      </Badge>
                      <p className="text-xs text-muted-foreground break-words">
                        {new Date(run.started_at).toLocaleString()}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded bg-muted/40 px-2 py-1">
                        <span className="text-muted-foreground">{t("biometric.fetched")}: </span>
                        <span className="font-medium">{run.records_fetched}</span>
                      </div>
                      <div className="rounded bg-muted/40 px-2 py-1">
                        <span className="text-muted-foreground">{t("biometric.inserted")}: </span>
                        <span className="font-medium">{run.records_inserted}</span>
                      </div>
                    </div>
                    {run.error_message ? (
                      <p className="text-xs text-destructive break-words">{run.error_message}</p>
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
