import React, { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Save, Building2, Clock, Calendar, Shield, Bell, Users, Mail, Lock, Globe, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useSettings, useUpdateSettings } from "@/hooks/useSettings";
import { authService } from "@/services/auth";
import { Eye, EyeOff } from "lucide-react";
import { useRole } from "@/hooks/useRole";
import { useAuth } from "@/contexts/AuthContext";

function buildSettingsSchemas(t: TFunction) {
  const passwordSchema = z
    .object({
      currentPassword: z.string().min(1, t("settingsPage.validation.currentPasswordRequired")),
      newPassword: z.string().min(8, t("settingsPage.validation.newPasswordMin")),
      confirmPassword: z.string().min(1, t("settingsPage.validation.confirmPasswordRequired")),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
      message: t("settingsPage.validation.passwordsMismatch"),
      path: ["confirmPassword"],
    });

  return {
    organization: z.object({
      orgName: z.string().min(1, t("settingsPage.validation.orgNameRequired")),
      timezone: z.string().min(1, t("settingsPage.validation.timezoneRequired")),
      address: z.string().min(1, t("settingsPage.validation.addressRequired")),
      phone: z.string().optional(),
      email: z.string().email(t("settingsPage.validation.invalidEmail")).optional(),
    }),
    workHours: z.object({
      workStart: z.string().min(1, t("settingsPage.validation.workStartRequired")),
      workEnd: z.string().min(1, t("settingsPage.validation.workEndRequired")),
      lateGracePeriod: z.number().min(0, t("settingsPage.validation.gracePositive")),
      requireLocation: z.boolean(),
      autoClockOut: z.boolean(),
      saturdayWork: z.boolean(),
      sundayWork: z.boolean(),
    }),
    weekend: z.object({
      days: z.array(z.number().min(0).max(6)),
      description: z.string().optional(),
    }),
    notification: z.object({
      email_enabled: z.boolean().default(true),
      sms_enabled: z.boolean().default(false),
      push_enabled: z.boolean().default(false),
      leave_alerts: z.boolean().default(true),
      expense_approval_alerts: z.boolean().default(true),
      attendance_reminders: z.boolean().default(false),
      weekly_reports: z.boolean().default(true),
    }),
    leave: z.object({
      annualLeaveDays: z.number().min(0, t("settingsPage.validation.daysPositive")),
      sickLeaveDays: z.number().min(0, t("settingsPage.validation.daysPositive")),
      personalLeaveDays: z.number().min(0, t("settingsPage.validation.daysPositive")),
      maxCarryForward: z.number().min(0, t("settingsPage.validation.daysPositive")),
      multiLevelApproval: z.boolean(),
    }),
    password: passwordSchema,
  };
}

interface OrganizationFormData {
  orgName: string;
  timezone: string;
  address: string;
  phone?: string;
  email?: string;
}
interface WorkHoursFormData {
  workStart: string;
  workEnd: string;
  lateGracePeriod: number;
  requireLocation: boolean;
  autoClockOut: boolean;
  saturdayWork: boolean;
  sundayWork: boolean;
}
interface LeaveFormData {
  annualLeaveDays: number;
  sickLeaveDays: number;
  personalLeaveDays: number;
  maxCarryForward: number;
  multiLevelApproval: boolean;
}
interface WeekendFormData {
  days: number[];
  description?: string;
}
interface NotificationFormData {
  email_enabled: boolean;
  sms_enabled: boolean;
  push_enabled: boolean;
  leave_alerts: boolean;
  expense_approval_alerts: boolean;
  attendance_reminders: boolean;
  weekly_reports: boolean;
}
interface PasswordFormData {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

const Settings = () => {
  const { t } = useTranslation();
  const schemas = useMemo(() => buildSettingsSchemas(t), [t]);
  const { isAdmin } = useRole();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [activeSection, setActiveSection] = useState("work-hours");
  useEffect(() => {
    const seg = pathname.split("/")[2];
    if (seg) {
      setActiveSection(seg);
    }
  }, [pathname]);
  // Ensure /settings and any unsupported subsection always land on a visible section
  useEffect(() => {
    const seg = pathname.split("/")[2] || "";
    const allowedForAdmin = new Set(["work-hours", "leave", "weekend", "notifications", "security"]);
    const allowedForUser = new Set(["security"]);
    const allowed = isAdmin ? allowedForAdmin : allowedForUser;
    if (!seg || !allowed.has(seg)) {
      const fallback = isAdmin ? "work-hours" : "security";
      setActiveSection(fallback);
      navigate(`/settings/${fallback}`, { replace: true });
    }
  }, [pathname, isAdmin, navigate]);
  // Force security section if user must change password
  useEffect(() => {
    if (user?.must_change_password && activeSection !== "security") {
      setActiveSection("security");
      navigate("/settings/security", { replace: true });
    }
  }, [user?.must_change_password]);
  const { data: settings, isLoading: settingsLoading } = useSettings();
  const updateSettings = useUpdateSettings();
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordSuccessMessage, setPasswordSuccessMessage] = useState("");
  const [passwordErrorMessage, setPasswordErrorMessage] = useState("");

  const orgForm = useForm<OrganizationFormData>({
    resolver: zodResolver(schemas.organization),
    defaultValues: {
      orgName: settings?.organization?.name || "Innovasi Hrm",
      timezone: settings?.organization?.timezone || "Asia/Dhaka",
      address: settings?.organization?.address || "Dhaka, Bangladesh",
      phone: settings?.organization?.phone || "+880-1712-345678",
      email: settings?.organization?.email || "admin@workforce.com",
    },
  });

  const workHoursForm = useForm<WorkHoursFormData>({
    resolver: zodResolver(schemas.workHours),
    defaultValues: {
      workStart: settings?.work_hours?.workStart || "09:00",
      workEnd: settings?.work_hours?.workEnd || "17:00",
      lateGracePeriod: settings?.work_hours?.lateGracePeriod || 15,
      requireLocation: settings?.work_hours?.requireLocation || false,
      autoClockOut: settings?.work_hours?.autoClockOut || true,
      saturdayWork: settings?.work_hours?.saturdayWork || false,
      sundayWork: settings?.work_hours?.sundayWork || false,
    },
  });

  const leaveForm = useForm<LeaveFormData>({
    resolver: zodResolver(schemas.leave),
    defaultValues: {
      annualLeaveDays: settings?.leave?.annualLeaveDays || 20,
      sickLeaveDays: settings?.leave?.sickLeaveDays || 10,
      personalLeaveDays: settings?.leave?.personalLeaveDays || 5,
      maxCarryForward: settings?.leave?.maxCarryForward || 5,
      multiLevelApproval: settings?.leave?.multiLevelApproval || true,
    },
  });

  const weekendForm = useForm<WeekendFormData>({
    resolver: zodResolver(schemas.weekend),
    defaultValues: {
      days: (settings?.weekend_days?.days as number[]) || [0, 6], // Default: Sunday, Saturday
      description: settings?.weekend_days?.description || "",
    },
  });

  const notificationForm = useForm<NotificationFormData>({
    resolver: zodResolver(schemas.notification),
    defaultValues: {
      email_enabled: settings?.notifications?.email_enabled ?? true,
      sms_enabled: settings?.notifications?.sms_enabled ?? false,
      push_enabled: settings?.notifications?.push_enabled ?? false,
      leave_alerts: settings?.notifications?.leave_alerts ?? true,
      expense_approval_alerts: settings?.notifications?.expense_approval_alerts ?? true,
      attendance_reminders: settings?.notifications?.attendance_reminders ?? false,
      weekly_reports: settings?.notifications?.weekly_reports ?? true,
    },
  });

  const passwordForm = useForm<PasswordFormData>({
    resolver: zodResolver(schemas.password),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  // Update form values when settings load
  React.useEffect(() => {
    if (settings?.organization) {
      orgForm.reset({
        orgName: settings.organization.name,
        timezone: settings.organization.timezone,
        address: settings.organization.address,
        phone: settings.organization.phone,
        email: settings.organization.email,
      });
    }
    if (settings?.work_hours) {
      workHoursForm.reset(settings.work_hours);
    }
    if (settings?.leave) {
      leaveForm.reset(settings.leave);
    }
    if (settings?.weekend_days) {
      weekendForm.reset({
        days: (settings.weekend_days.days as number[]) || [0, 6],
        description: settings.weekend_days.description || "",
      });
    }
    if (settings?.notifications) {
      notificationForm.reset({
        email_enabled: settings.notifications.email_enabled ?? true,
        sms_enabled: settings.notifications.sms_enabled ?? false,
        push_enabled: settings.notifications.push_enabled ?? false,
        leave_alerts: settings.notifications.leave_alerts ?? true,
        expense_approval_alerts: settings.notifications.expense_approval_alerts ?? true,
        attendance_reminders: settings.notifications.attendance_reminders ?? false,
        weekly_reports: settings.notifications.weekly_reports ?? true,
      });
    }
  }, [settings]);

  const handleSave = async (section: string) => {
    try {
      let isValid = false;
      let updates: any = {};

      const s = (section || "").toLowerCase();

      if (s === "organization" || s === "org" || s === "company") {
        isValid = await orgForm.trigger();
        if (isValid) {
          const data = orgForm.getValues();
          updates.organization = {
            name: data.orgName,
            timezone: data.timezone,
            address: data.address,
            phone: data.phone,
            email: data.email,
          };
        }
      } else if (s === "work-hours" || s === "work hours" || s === "attendance") {
        isValid = await workHoursForm.trigger();
        if (isValid) {
          updates.work_hours = workHoursForm.getValues();
        }
      } else if (s === "leave" || s === "leave-policy" || s === "policy") {
        isValid = await leaveForm.trigger();
        if (isValid) {
          updates.leave = leaveForm.getValues();
        }
      } else if (s === "weekend" || s === "weekends") {
        isValid = await weekendForm.trigger();
        if (isValid) {
          updates.weekend_days = weekendForm.getValues();
        }
      } else if (s === "notifications" || s === "notification-settings") {
        isValid = await notificationForm.trigger();
        if (isValid) {
          updates.notifications = notificationForm.getValues();
        }
      }

      if (isValid && Object.keys(updates).length > 0) {
        await updateSettings.mutateAsync(updates);
        // Extra confirmation toast (in addition to hook's onSuccess)
        const pretty =
          s === "organization" ? t("settingsPage.sectionOrganization") :
          s === "work-hours" ? t("settingsPage.sectionWorkHours") :
          s === "leave" ? t("settingsPage.sectionLeave") :
          s === "weekend" ? t("settingsPage.sectionWeekend") :
          s === "notifications" ? t("settingsPage.sectionNotifications") : t("settingsPage.sectionSettings");
        toast.success(t("settingsPage.saved", { section: pretty }));
      }
    } catch (error) {
      // Error handled by mutation
    }
  };

  const handlePasswordChange = async (data: PasswordFormData) => {
    setPasswordSuccessMessage("");
    setPasswordErrorMessage("");
    if (data.currentPassword === data.newPassword) {
      passwordForm.setError("newPassword", {
        type: "manual",
        message: t("profileComponents.passwordMustDiffer"),
      });
      return;
    }

    const complexityErrors: string[] = [];
    if (!/[a-z]/.test(data.newPassword)) complexityErrors.push(t("profileComponents.passwordNeedsLowercase"));
    if (!/[A-Z]/.test(data.newPassword)) complexityErrors.push(t("profileComponents.passwordNeedsUppercase"));
    if (!/\d/.test(data.newPassword)) complexityErrors.push(t("profileComponents.passwordNeedsNumber"));
    if (!/[@$!%*?&]/.test(data.newPassword)) complexityErrors.push(t("profileComponents.passwordNeedsSpecial"));
    if (complexityErrors.length > 0) {
      passwordForm.setError("newPassword", {
        type: "manual",
        message: complexityErrors.join(" "),
      });
      return;
    }

    try {
      setIsChangingPassword(true);
      await authService.changePassword({
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      });
      setPasswordSuccessMessage(t("settingsPage.passwordChanged"));
      passwordForm.reset();
      // If this was a forced first-change, log out and redirect to login
      if (user?.must_change_password) {
        try {
          await signOut();
        } finally {
          navigate("/login", { replace: true });
        }
        return;
      }
    } catch (error: any) {
      const details = Array.isArray(error?.details) ? error.details.join(" ") : "";
      setPasswordErrorMessage(details || error.message || t("settingsPage.passwordChangeFailed"));
    } finally {
      setIsChangingPassword(false);
    }
  };

  // Only show admin sections for admins, employees only see Security
  const settingsSections = isAdmin
    ? [
        { icon: Clock, label: "work-hours", title: t("settingsPage.navWorkHours") },
        { icon: Calendar, label: "leave", title: t("settingsPage.navLeave") },
        { icon: Calendar, label: "weekend", title: t("settingsPage.navWeekend") },
        { icon: Bell, label: "notifications", title: t("settingsPage.navNotifications") },
      ]
    : [
        { icon: Shield, label: "security", title: t("settingsPage.securityCardTitle") },
      ];

  const weekendDayLabels = useMemo(
    () =>
      [
        { label: t("settingsPage.daySun"), value: 0 },
        { label: t("settingsPage.dayMon"), value: 1 },
        { label: t("settingsPage.dayTue"), value: 2 },
        { label: t("settingsPage.dayWed"), value: 3 },
        { label: t("settingsPage.dayThu"), value: 4 },
        { label: t("settingsPage.dayFri"), value: 5 },
        { label: t("settingsPage.daySat"), value: 6 },
      ] as const,
    [t]
  );

  return (
    <>
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8"
      >
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground">{t("settingsPage.title")}</h1>
          <p className="text-muted-foreground mt-1">
            {isAdmin ? t("settingsPage.subtitleAdmin") : t("settingsPage.subtitleUser")}
          </p>
        </div>
        {isAdmin && !user?.must_change_password && (
          <Button 
            className="gradient-primary text-primary-foreground shadow-glow w-full sm:w-auto"
            onClick={() => handleSave(activeSection)}
            disabled={updateSettings.isPending || settingsLoading}
          >
          {updateSettings.isPending ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              {t("settingsPage.saving")}
            </>
          ) : (
            <>
              <Save className="w-4 h-4 mr-2" />
              {t("settingsPage.saveChanges")}
            </>
          )}
          </Button>
        )}
      </motion.div>

      {/* Settings Content (submenu is now handled by global sidebar) */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="space-y-6"
      >
          {/* Organization Settings - hidden by request */}
          {false && activeSection === "organization" && isAdmin && !user?.must_change_password && (
            <Card className="shadow-lg border-2 border-border/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-primary" />
                  {t("settingsPage.orgCardTitle")}
                </CardTitle>
                <CardDescription>
                  {t("settingsPage.orgCardDesc")}
                </CardDescription>
              </CardHeader>
              <CardContent className="p-4 sm:p-6 space-y-6">
                <form onSubmit={orgForm.handleSubmit(() => handleSave("Organization"))} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="orgName">{t("settingsPage.orgName")}</Label>
                      <Input 
                        id="orgName" 
                        {...orgForm.register("orgName")}
                        placeholder={t("settingsPage.orgNamePlaceholder")}
                      />
                      {orgForm.formState.errors.orgName && (
                        <p className="text-sm text-destructive">{orgForm.formState.errors.orgName.message}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="timezone">{t("settingsPage.timezone")}</Label>
                      <Select
                        value={orgForm.watch("timezone")}
                        onValueChange={(value) => orgForm.setValue("timezone", value)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder={t("settingsPage.timezonePlaceholder")} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="asia/dhaka">{t("settingsPage.timezoneDhaka")}</SelectItem>
                          <SelectItem value="asia/kolkata">{t("settingsPage.timezoneKolkata")}</SelectItem>
                          <SelectItem value="asia/dubai">{t("settingsPage.timezoneDubai")}</SelectItem>
                          <SelectItem value="utc">{t("settingsPage.timezoneUtc")}</SelectItem>
                        </SelectContent>
                      </Select>
                      {orgForm.formState.errors.timezone && (
                        <p className="text-sm text-destructive">{orgForm.formState.errors.timezone.message}</p>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="address">{t("settingsPage.address")}</Label>
                    <Textarea 
                      id="address" 
                      {...orgForm.register("address")}
                      placeholder={t("settingsPage.addressPlaceholder")}
                      rows={3}
                    />
                    {orgForm.formState.errors.address && (
                      <p className="text-sm text-destructive">{orgForm.formState.errors.address.message}</p>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="phone">{t("settingsPage.phone")}</Label>
                      <Input 
                        id="phone" 
                        {...orgForm.register("phone")}
                        placeholder={t("settingsPage.phonePlaceholder")}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">{t("settingsPage.email")}</Label>
                      <Input 
                        id="email" 
                        type="email"
                        {...orgForm.register("email")}
                        placeholder={t("settingsPage.emailPlaceholder")}
                      />
                      {orgForm.formState.errors.email && (
                        <p className="text-sm text-destructive">{orgForm.formState.errors.email.message}</p>
                      )}
                    </div>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Work Hours Settings */}
          {activeSection === "work-hours" && isAdmin && !user?.must_change_password && (
            <Card className="shadow-lg border-2 border-border/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-primary" />
                  {t("settingsPage.workHoursTitle")}
                </CardTitle>
                <CardDescription>
                  {t("settingsPage.workHoursDesc")}
                </CardDescription>
              </CardHeader>
              <CardContent className="p-4 sm:p-6 space-y-6">
                <form onSubmit={workHoursForm.handleSubmit(() => handleSave("Work Hours"))} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>{t("settingsPage.workStart")}</Label>
                      <Input 
                        type="time" 
                        {...workHoursForm.register("workStart")}
                      />
                      {workHoursForm.formState.errors.workStart && (
                        <p className="text-sm text-destructive">{workHoursForm.formState.errors.workStart.message}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label>{t("settingsPage.workEnd")}</Label>
                      <Input 
                        type="time" 
                        {...workHoursForm.register("workEnd")}
                      />
                      {workHoursForm.formState.errors.workEnd && (
                        <p className="text-sm text-destructive">{workHoursForm.formState.errors.workEnd.message}</p>
                      )}
                    </div>
                  </div>

                  <Separator />

                  <div className="space-y-4">
                    <h4 className="text-sm font-semibold text-foreground">{t("settingsPage.weekendWorkTitle")}</h4>
                    <p className="text-xs text-muted-foreground">{t("settingsPage.weekendWorkDesc")}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
                        <span className="text-sm font-medium">{t("settingsPage.saturday")}</span>
                        <Switch 
                          checked={workHoursForm.watch("saturdayWork")}
                          onCheckedChange={(checked) => workHoursForm.setValue("saturdayWork", checked)}
                        />
                      </div>
                      <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
                        <span className="text-sm font-medium">{t("settingsPage.sunday")}</span>
                        <Switch 
                          checked={workHoursForm.watch("sundayWork")}
                          onCheckedChange={(checked) => workHoursForm.setValue("sundayWork", checked)}
                        />
                      </div>
                    </div>
                  </div>

                  <Separator />

                  <div className="space-y-4">
                    <h4 className="text-sm font-semibold text-foreground">{t("settingsPage.attendanceRules")}</h4>
                    <div className="space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
                        <div className="min-w-0">
                          <p className="text-sm font-medium">{t("settingsPage.allowLateClockIn")}</p>
                          <p className="text-xs text-muted-foreground">
                            {t("settingsPage.allowLateClockInDesc")}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 w-full sm:w-auto">
                          <Input 
                            type="number" 
                            {...workHoursForm.register("lateGracePeriod", { valueAsNumber: true })}
                            className="w-full sm:w-20"
                            min="0"
                          />
                          <span className="text-sm text-muted-foreground">{t("settingsPage.minutes")}</span>
                        </div>
                      </div>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
                        <div className="min-w-0">
                          <p className="text-sm font-medium">{t("settingsPage.requireLocation")}</p>
                          <p className="text-xs text-muted-foreground">
                            {t("settingsPage.requireLocationDesc")}
                          </p>
                        </div>
                        <Switch 
                          checked={workHoursForm.watch("requireLocation")}
                          onCheckedChange={(checked) => workHoursForm.setValue("requireLocation", checked)}
                        />
                      </div>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
                        <div className="min-w-0">
                          <p className="text-sm font-medium">{t("settingsPage.autoClockOut")}</p>
                          <p className="text-xs text-muted-foreground">
                            {t("settingsPage.autoClockOutDesc")}
                          </p>
                        </div>
                        <Switch 
                          checked={workHoursForm.watch("autoClockOut")}
                          onCheckedChange={(checked) => workHoursForm.setValue("autoClockOut", checked)}
                        />
                      </div>
                    </div>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Weekend Settings */}
          {activeSection === "weekend" && isAdmin && !user?.must_change_password && (
            <Card className="shadow-lg border-2 border-border/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-primary" />
                  {t("settingsPage.weekendCardTitle")}
                </CardTitle>
                <CardDescription>{t("settingsPage.weekendCardDesc")}</CardDescription>
              </CardHeader>
              <CardContent className="p-4 sm:p-6 space-y-6">
                <form onSubmit={weekendForm.handleSubmit(() => handleSave("Weekend"))} className="space-y-6">
                  <div className="space-y-4">
                    <div>
                      <Label>{t("settingsPage.weekendDays")}</Label>
                      <p className="text-xs text-muted-foreground mb-3">
                        {t("settingsPage.weekendDaysHint")}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {weekendDayLabels.map((day) => {
                          const isSelected = weekendForm.watch("days")?.includes(day.value) || false;
                          return (
                            <div
                              key={day.value}
                              className={`flex items-center justify-between gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${
                                isSelected
                                  ? "bg-primary/10 border-primary text-primary"
                                  : "bg-muted/30 border-border/50 hover:border-primary/50"
                              }`}
                              onClick={() => {
                                const currentDays = weekendForm.getValues("days") || [];
                                if (isSelected) {
                                  weekendForm.setValue(
                                    "days",
                                    currentDays.filter((d) => d !== day.value)
                                  );
                                } else {
                                  weekendForm.setValue("days", [...currentDays, day.value]);
                                }
                              }}
                            >
                              <span className="text-sm font-medium">{day.label}</span>
                              <div
                                className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
                                  isSelected
                                    ? "bg-primary border-primary"
                                    : "border-border"
                                }`}
                              >
                                {isSelected && (
                                  <svg
                                    className="w-3 h-3 text-primary-foreground"
                                    fill="none"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth="2"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                  >
                                    <path d="M5 13l4 4L19 7"></path>
                                  </svg>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      {weekendForm.formState.errors.days && (
                        <p className="text-xs text-destructive mt-1">
                          {weekendForm.formState.errors.days.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label>{t("settingsPage.description")}</Label>
                      <Textarea
                        {...weekendForm.register("description")}
                        placeholder={t("settingsPage.weekendDescriptionPlaceholder")}
                        rows={3}
                      />
                      <p className="text-xs text-muted-foreground">
                        {t("settingsPage.weekendDescriptionHint")}
                      </p>
                    </div>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Leave Settings */}
          {activeSection === "leave" && isAdmin && !user?.must_change_password && (
            <Card className="shadow-lg border-2 border-border/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-primary" />
                  {t("settingsPage.leaveCardTitle")}
                </CardTitle>
                <CardDescription>{t("settingsPage.leaveCardDesc")}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <form onSubmit={leaveForm.handleSubmit(() => handleSave("Leave"))} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>{t("settingsPage.annualLeaveDays")}</Label>
                      <Input 
                        type="number" 
                        {...leaveForm.register("annualLeaveDays", { valueAsNumber: true })}
                        min="0"
                      />
                      {leaveForm.formState.errors.annualLeaveDays && (
                        <p className="text-sm text-destructive">{leaveForm.formState.errors.annualLeaveDays.message}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label>{t("settingsPage.sickLeaveDays")}</Label>
                      <Input 
                        type="number" 
                        {...leaveForm.register("sickLeaveDays", { valueAsNumber: true })}
                        min="0"
                      />
                      {leaveForm.formState.errors.sickLeaveDays && (
                        <p className="text-sm text-destructive">{leaveForm.formState.errors.sickLeaveDays.message}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label>{t("settingsPage.personalLeaveDays")}</Label>
                      <Input 
                        type="number" 
                        {...leaveForm.register("personalLeaveDays", { valueAsNumber: true })}
                        min="0"
                      />
                      {leaveForm.formState.errors.personalLeaveDays && (
                        <p className="text-sm text-destructive">{leaveForm.formState.errors.personalLeaveDays.message}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label>{t("settingsPage.maxCarryForward")}</Label>
                      <Input 
                        type="number" 
                        {...leaveForm.register("maxCarryForward", { valueAsNumber: true })}
                        min="0"
                      />
                      {leaveForm.formState.errors.maxCarryForward && (
                        <p className="text-sm text-destructive">{leaveForm.formState.errors.maxCarryForward.message}</p>
                      )}
                    </div>
                  </div>

                  <Separator />

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{t("settingsPage.multiLevelApproval")}</p>
                      <p className="text-xs text-muted-foreground">
                        {t("settingsPage.multiLevelApprovalDesc")}
                      </p>
                    </div>
                    <Switch 
                      checked={leaveForm.watch("multiLevelApproval")}
                      onCheckedChange={(checked) => leaveForm.setValue("multiLevelApproval", checked)}
                    />
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Roles & Permissions - hidden */}
          {false && activeSection === "roles" && isAdmin && !user?.must_change_password && (
            <Card className="shadow-lg border-2 border-border/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-primary" />
                  Roles & Permissions
                </CardTitle>
                <CardDescription>Manage user roles and access permissions</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="p-4 rounded-lg bg-muted/30 border border-border/50">
                    <h4 className="font-semibold mb-2">Admin</h4>
                    <p className="text-sm text-muted-foreground mb-3">Full system access and management</p>
                    <div className="flex flex-wrap gap-2">
                      {["View All", "Edit All", "Delete", "Approve", "Export"].map((perm) => (
                        <span key={perm} className="px-2 py-1 text-xs bg-primary/10 text-primary rounded">
                          {perm}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="p-4 rounded-lg bg-muted/30 border border-border/50">
                    <h4 className="font-semibold mb-2">Manager</h4>
                    <p className="text-sm text-muted-foreground mb-3">Team management and approvals</p>
                    <div className="flex flex-wrap gap-2">
                      {["View Team", "Approve Leave", "Approve Expenses", "View Reports"].map((perm) => (
                        <span key={perm} className="px-2 py-1 text-xs bg-info/10 text-info rounded">
                          {perm}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="p-4 rounded-lg bg-muted/30 border border-border/50">
                    <h4 className="font-semibold mb-2">Employee</h4>
                    <p className="text-sm text-muted-foreground mb-3">Basic access to personal data</p>
                    <div className="flex flex-wrap gap-2">
                      {["View Own", "Submit Leave", "Submit Expenses", "Clock In/Out"].map((perm) => (
                        <span key={perm} className="px-2 py-1 text-xs bg-success/10 text-success rounded">
                          {perm}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Notifications */}
          {activeSection === "notifications" && isAdmin && !user?.must_change_password && (
            <Card className="shadow-lg border-2 border-border/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bell className="w-5 h-5 text-primary" />
                  {t("settingsPage.notificationsCardTitle")}
                </CardTitle>
                <CardDescription>{t("settingsPage.notificationsCardDesc")}</CardDescription>
              </CardHeader>
              <CardContent className="p-4 sm:p-6 space-y-4">
                <form onSubmit={notificationForm.handleSubmit(() => handleSave("Notifications"))} className="space-y-3">
                  <Separator />
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{t("settingsPage.leaveRequestAlerts")}</p>
                      <p className="text-xs text-muted-foreground">{t("settingsPage.leaveRequestAlertsDesc")}</p>
                    </div>
                    <Switch
                      checked={notificationForm.watch("leave_alerts")}
                      onCheckedChange={(v) => notificationForm.setValue("leave_alerts", !!v, { shouldDirty: true })}
                    />
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{t("settingsPage.attendanceReminders")}</p>
                      <p className="text-xs text-muted-foreground">{t("settingsPage.attendanceRemindersDesc")}</p>
                    </div>
                    <Switch
                      checked={notificationForm.watch("attendance_reminders")}
                      onCheckedChange={(v) => notificationForm.setValue("attendance_reminders", !!v, { shouldDirty: true })}
                    />
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{t("settingsPage.weeklyReports")}</p>
                      <p className="text-xs text-muted-foreground">{t("settingsPage.weeklyReportsDesc")}</p>
                    </div>
                    <Switch
                      checked={notificationForm.watch("weekly_reports")}
                      onCheckedChange={(v) => notificationForm.setValue("weekly_reports", !!v, { shouldDirty: true })}
                    />
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Security */}
          {activeSection === "security" && (
            <Card className="shadow-lg border-2 border-border/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="w-5 h-5 text-primary" />
                  {t("settingsPage.securityCardTitle")}
                </CardTitle>
                <CardDescription>{t("settingsPage.securityCardDesc")}</CardDescription>
              </CardHeader>
              <CardContent className="p-4 sm:p-6 space-y-6">
                {/* Change Password Form */}
                <div className="space-y-4 p-4 rounded-lg bg-muted/30 border border-border/50">
                  <div>
                    <h4 className="text-sm font-semibold text-foreground mb-1">{t("settingsPage.changePasswordTitle")}</h4>
                    <p className="text-xs text-muted-foreground">
                      {t("settingsPage.changePasswordDesc")}
                    </p>
                  </div>
                  <form onSubmit={passwordForm.handleSubmit(handlePasswordChange)} className="space-y-4">
                    {passwordSuccessMessage ? (
                      <div className="rounded-md border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">
                        {passwordSuccessMessage}
                      </div>
                    ) : null}
                    {passwordErrorMessage ? (
                      <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                        {passwordErrorMessage}
                      </div>
                    ) : null}
                    <div className="space-y-2">
                      <Label htmlFor="currentPassword">{t("settingsPage.currentPassword")}</Label>
                      <div className="relative">
                        <Input
                          id="currentPassword"
                          type={showCurrentPassword ? "text" : "password"}
                          {...passwordForm.register("currentPassword")}
                          placeholder={t("settingsPage.currentPasswordPlaceholder")}
                          className="pr-10"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                          onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                        >
                          {showCurrentPassword ? (
                            <EyeOff className="w-4 h-4 text-muted-foreground" />
                          ) : (
                            <Eye className="w-4 h-4 text-muted-foreground" />
                          )}
                        </Button>
                      </div>
                      {passwordForm.formState.errors.currentPassword && (
                        <p className="text-xs text-destructive">
                          {passwordForm.formState.errors.currentPassword.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="newPassword">{t("settingsPage.newPassword")}</Label>
                      <div className="relative">
                        <Input
                          id="newPassword"
                          type={showNewPassword ? "text" : "password"}
                          {...passwordForm.register("newPassword")}
                          placeholder={t("settingsPage.newPasswordPlaceholder")}
                          className="pr-10"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                        >
                          {showNewPassword ? (
                            <EyeOff className="w-4 h-4 text-muted-foreground" />
                          ) : (
                            <Eye className="w-4 h-4 text-muted-foreground" />
                          )}
                        </Button>
                      </div>
                      {passwordForm.formState.errors.newPassword && (
                        <p className="text-xs text-destructive">
                          {passwordForm.formState.errors.newPassword.message}
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground">{t("profileComponents.passwordHint")}</p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="confirmPassword">{t("settingsPage.confirmNewPassword")}</Label>
                      <div className="relative">
                        <Input
                          id="confirmPassword"
                          type={showConfirmPassword ? "text" : "password"}
                          {...passwordForm.register("confirmPassword")}
                          placeholder={t("settingsPage.confirmNewPasswordPlaceholder")}
                          className="pr-10"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        >
                          {showConfirmPassword ? (
                            <EyeOff className="w-4 h-4 text-muted-foreground" />
                          ) : (
                            <Eye className="w-4 h-4 text-muted-foreground" />
                          )}
                        </Button>
                      </div>
                      {passwordForm.formState.errors.confirmPassword && (
                        <p className="text-xs text-destructive">
                          {passwordForm.formState.errors.confirmPassword.message}
                        </p>
                      )}
                    </div>
                    <Button
                      type="submit"
                      className="w-full gradient-primary text-primary-foreground shadow-glow"
                      disabled={isChangingPassword}
                    >
                      {isChangingPassword ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          {t("settingsPage.changingPassword")}
                        </>
                      ) : (
                        <>
                          <Lock className="w-4 h-4 mr-2" />
                          {t("settingsPage.changePasswordBtn")}
                        </>
                      )}
                    </Button>
                  </form>
                </div>

                {!user?.must_change_password && <Separator />}

                {/* Other Security Settings */}
                {!user?.must_change_password && <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{t("settingsPage.twoFactor")}</p>
                      <p className="text-xs text-muted-foreground">
                        {t("settingsPage.twoFactorDesc")}
                      </p>
                    </div>
                    <Switch />
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{t("settingsPage.passwordPolicy")}</p>
                      <p className="text-xs text-muted-foreground">
                        {t("settingsPage.passwordPolicyDesc")}
                      </p>
                    </div>
                    <Switch defaultChecked />
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50">
                    <div>
                      <p className="text-sm font-medium">{t("settingsPage.sessionTimeout")}</p>
                      <p className="text-xs text-muted-foreground">
                        {t("settingsPage.sessionTimeoutDesc")}
                      </p>
                    </div>
                    <Switch defaultChecked />
                  </div>
                  <div className="p-3 rounded-lg bg-muted/30 border border-border/50">
                    <Label className="text-sm font-medium mb-2 block">{t("settingsPage.sessionTimeoutMinutes")}</Label>
                    <Input type="number" defaultValue="30" min="5" max="480" className="w-full sm:w-32" />
                  </div>
                </div>}
              </CardContent>
            </Card>
          )}
      </motion.div>
    </>
  );
};

export default Settings;
