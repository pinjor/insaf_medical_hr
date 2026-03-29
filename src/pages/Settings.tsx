import React, { useState, useEffect } from "react";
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

const organizationSchema = z.object({
  orgName: z.string().min(1, "Organization name is required"),
  timezone: z.string().min(1, "Timezone is required"),
  address: z.string().min(1, "Address is required"),
  phone: z.string().optional(),
  email: z.string().email("Invalid email").optional(),
});

const workHoursSchema = z.object({
  workStart: z.string().min(1, "Work start time is required"),
  workEnd: z.string().min(1, "Work end time is required"),
  lateGracePeriod: z.number().min(0, "Grace period must be positive"),
  requireLocation: z.boolean(),
  autoClockOut: z.boolean(),
  saturdayWork: z.boolean(),
  sundayWork: z.boolean(),
});

const weekendSchema = z.object({
  days: z.array(z.number().min(0).max(6)),
  description: z.string().optional(),
});

const notificationSchema = z.object({
  email_enabled: z.boolean().default(true),
  sms_enabled: z.boolean().default(false),
  push_enabled: z.boolean().default(false),
  // Granular toggles (optional)
  leave_alerts: z.boolean().default(true),
  expense_approval_alerts: z.boolean().default(true),
  attendance_reminders: z.boolean().default(false),
  weekly_reports: z.boolean().default(true),
});

const leaveSchema = z.object({
  annualLeaveDays: z.number().min(0, "Days must be positive"),
  sickLeaveDays: z.number().min(0, "Days must be positive"),
  personalLeaveDays: z.number().min(0, "Days must be positive"),
  maxCarryForward: z.number().min(0, "Days must be positive"),
  multiLevelApproval: z.boolean(),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string().min(1, "Please confirm your password"),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

type OrganizationFormData = z.infer<typeof organizationSchema>;
type WorkHoursFormData = z.infer<typeof workHoursSchema>;
type LeaveFormData = z.infer<typeof leaveSchema>;
type WeekendFormData = z.infer<typeof weekendSchema>;
type PasswordFormData = z.infer<typeof passwordSchema>;
type NotificationFormData = z.infer<typeof notificationSchema>;

const Settings = () => {
  const { isAdmin } = useRole();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [activeSection, setActiveSection] = useState("organization");
  useEffect(() => {
    const seg = pathname.split("/")[2];
    if (seg) {
      setActiveSection(seg);
    }
  }, [pathname]);
  const { data: settings, isLoading: settingsLoading } = useSettings();
  const updateSettings = useUpdateSettings();
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const orgForm = useForm<OrganizationFormData>({
    resolver: zodResolver(organizationSchema),
    defaultValues: {
      orgName: settings?.organization?.name || "Innovasi Hrm",
      timezone: settings?.organization?.timezone || "Asia/Dhaka",
      address: settings?.organization?.address || "Dhaka, Bangladesh",
      phone: settings?.organization?.phone || "+880-1712-345678",
      email: settings?.organization?.email || "admin@workforce.com",
    },
  });

  const workHoursForm = useForm<WorkHoursFormData>({
    resolver: zodResolver(workHoursSchema),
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
    resolver: zodResolver(leaveSchema),
    defaultValues: {
      annualLeaveDays: settings?.leave?.annualLeaveDays || 20,
      sickLeaveDays: settings?.leave?.sickLeaveDays || 10,
      personalLeaveDays: settings?.leave?.personalLeaveDays || 5,
      maxCarryForward: settings?.leave?.maxCarryForward || 5,
      multiLevelApproval: settings?.leave?.multiLevelApproval || true,
    },
  });

  const weekendForm = useForm<WeekendFormData>({
    resolver: zodResolver(weekendSchema),
    defaultValues: {
      days: (settings?.weekend_days?.days as number[]) || [0, 6], // Default: Sunday, Saturday
      description: settings?.weekend_days?.description || "",
    },
  });

  const notificationForm = useForm<NotificationFormData>({
    resolver: zodResolver(notificationSchema),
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
    resolver: zodResolver(passwordSchema),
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
          s === "organization" ? "Organization" :
          s === "work-hours" ? "Work Hours" :
          s === "leave" ? "Leave" :
          s === "weekend" ? "Weekend" :
          s === "notifications" ? "Notifications" : "Settings";
        toast.success(`${pretty} saved successfully`);
      }
    } catch (error) {
      // Error handled by mutation
    }
  };

  const handlePasswordChange = async (data: PasswordFormData) => {
    try {
      setIsChangingPassword(true);
      await authService.changePassword({
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      });
      toast.success("Password changed successfully");
      passwordForm.reset();
    } catch (error: any) {
      toast.error(error.message || "Failed to change password");
    } finally {
      setIsChangingPassword(false);
    }
  };

  // Only show admin sections for admins, employees only see Security
  const settingsSections = isAdmin
    ? [
        { icon: Building2, label: "organization", title: "Organization" },
        { icon: Clock, label: "work-hours", title: "Work Hours" },
        { icon: Calendar, label: "leave", title: "Leave" },
        { icon: Calendar, label: "weekend", title: "Weekend" },
        { icon: Bell, label: "notifications", title: "Notifications" },
      ]
    : [
        // For non-admins, hide Security and Roles & Permissions as requested
        { icon: Building2, label: "organization", title: "Organization" },
      ];

  return (
    <>
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8"
      >
        <div>
          <h1 className="text-2xl font-bold text-foreground">Settings</h1>
          <p className="text-muted-foreground mt-1">
            {isAdmin 
              ? "Configure Innovasi Hrm"
              : "Manage your account security settings"
            }
          </p>
        </div>
        {isAdmin && (
          <Button 
            className="gradient-primary text-primary-foreground shadow-glow"
            onClick={() => handleSave(activeSection)}
            disabled={updateSettings.isPending || settingsLoading}
          >
          {updateSettings.isPending ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="w-4 h-4 mr-2" />
              Save Changes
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
          {/* Organization Settings */}
          {activeSection === "organization" && isAdmin && (
            <Card className="shadow-lg border-2 border-border/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-primary" />
                  Organization Settings
                </CardTitle>
                <CardDescription>
                  Configure your organization's basic information
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <form onSubmit={orgForm.handleSubmit(() => handleSave("Organization"))} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="orgName">Organization Name *</Label>
                      <Input 
                        id="orgName" 
                        {...orgForm.register("orgName")}
                        placeholder="Enter organization name"
                      />
                      {orgForm.formState.errors.orgName && (
                        <p className="text-sm text-destructive">{orgForm.formState.errors.orgName.message}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="timezone">Timezone *</Label>
                      <Select
                        value={orgForm.watch("timezone")}
                        onValueChange={(value) => orgForm.setValue("timezone", value)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select timezone" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="asia/dhaka">Asia/Dhaka (BST)</SelectItem>
                          <SelectItem value="asia/kolkata">Asia/Kolkata (IST)</SelectItem>
                          <SelectItem value="asia/dubai">Asia/Dubai (GST)</SelectItem>
                          <SelectItem value="utc">UTC</SelectItem>
                        </SelectContent>
                      </Select>
                      {orgForm.formState.errors.timezone && (
                        <p className="text-sm text-destructive">{orgForm.formState.errors.timezone.message}</p>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="address">Address *</Label>
                    <Textarea 
                      id="address" 
                      {...orgForm.register("address")}
                      placeholder="Enter organization address"
                      rows={3}
                    />
                    {orgForm.formState.errors.address && (
                      <p className="text-sm text-destructive">{orgForm.formState.errors.address.message}</p>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone Number</Label>
                      <Input 
                        id="phone" 
                        {...orgForm.register("phone")}
                        placeholder="+880-1712-345678"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input 
                        id="email" 
                        type="email"
                        {...orgForm.register("email")}
                        placeholder="admin@workforce.com"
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
          {activeSection === "work-hours" && isAdmin && (
            <Card className="shadow-lg border-2 border-border/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-primary" />
                  Work Hours & Attendance
                </CardTitle>
                <CardDescription>
                  Configure default work hours and attendance rules
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <form onSubmit={workHoursForm.handleSubmit(() => handleSave("Work Hours"))} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Default Work Start *</Label>
                      <Input 
                        type="time" 
                        {...workHoursForm.register("workStart")}
                      />
                      {workHoursForm.formState.errors.workStart && (
                        <p className="text-sm text-destructive">{workHoursForm.formState.errors.workStart.message}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label>Default Work End *</Label>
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
                    <h4 className="text-sm font-semibold text-foreground">Weekend Work Settings</h4>
                    <p className="text-xs text-muted-foreground">Configure whether work happens on weekends</p>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50">
                        <span className="text-sm font-medium">Saturday</span>
                        <Switch 
                          checked={workHoursForm.watch("saturdayWork")}
                          onCheckedChange={(checked) => workHoursForm.setValue("saturdayWork", checked)}
                        />
                      </div>
                      <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50">
                        <span className="text-sm font-medium">Sunday</span>
                        <Switch 
                          checked={workHoursForm.watch("sundayWork")}
                          onCheckedChange={(checked) => workHoursForm.setValue("sundayWork", checked)}
                        />
                      </div>
                    </div>
                  </div>

                  <Separator />

                  <div className="space-y-4">
                    <h4 className="text-sm font-semibold text-foreground">Attendance Rules</h4>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50">
                        <div>
                          <p className="text-sm font-medium">Allow Late Clock-in</p>
                          <p className="text-xs text-muted-foreground">
                            Grace period before marking as late
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Input 
                            type="number" 
                            {...workHoursForm.register("lateGracePeriod", { valueAsNumber: true })}
                            className="w-20"
                            min="0"
                          />
                          <span className="text-sm text-muted-foreground">minutes</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50">
                        <div>
                          <p className="text-sm font-medium">Require Location</p>
                          <p className="text-xs text-muted-foreground">
                            Require GPS location for clock-in
                          </p>
                        </div>
                        <Switch 
                          checked={workHoursForm.watch("requireLocation")}
                          onCheckedChange={(checked) => workHoursForm.setValue("requireLocation", checked)}
                        />
                      </div>
                      <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50">
                        <div>
                          <p className="text-sm font-medium">Auto Clock-out</p>
                          <p className="text-xs text-muted-foreground">
                            Automatically clock out at shift end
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
          {activeSection === "weekend" && isAdmin && (
            <Card className="shadow-lg border-2 border-border/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-primary" />
                  Weekend Configuration
                </CardTitle>
                <CardDescription>Configure which days are considered weekends</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <form onSubmit={weekendForm.handleSubmit(() => handleSave("Weekend"))} className="space-y-6">
                  <div className="space-y-4">
                    <div>
                      <Label>Weekend Days *</Label>
                      <p className="text-xs text-muted-foreground mb-3">
                        Select the days that are considered weekends (employees will be marked as weekly-off on these days)
                      </p>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        {[
                          { label: "Sunday", value: 0 },
                          { label: "Monday", value: 1 },
                          { label: "Tuesday", value: 2 },
                          { label: "Wednesday", value: 3 },
                          { label: "Thursday", value: 4 },
                          { label: "Friday", value: 5 },
                          { label: "Saturday", value: 6 },
                        ].map((day) => {
                          const isSelected = weekendForm.watch("days")?.includes(day.value) || false;
                          return (
                            <div
                              key={day.value}
                              className={`flex items-center justify-between p-3 rounded-lg border-2 cursor-pointer transition-all ${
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
                      <Label>Description</Label>
                      <Textarea
                        {...weekendForm.register("description")}
                        placeholder="Enter description for weekend configuration (e.g., 'Friday and Saturday are weekends')"
                        rows={3}
                      />
                      <p className="text-xs text-muted-foreground">
                        Optional description for this weekend configuration
                      </p>
                    </div>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Leave Settings */}
          {activeSection === "leave" && isAdmin && (
            <Card className="shadow-lg border-2 border-border/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-primary" />
                  Leave Settings
                </CardTitle>
                <CardDescription>Configure leave types and policies</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <form onSubmit={leaveForm.handleSubmit(() => handleSave("Leave"))} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Annual Leave Days *</Label>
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
                      <Label>Sick Leave Days *</Label>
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
                      <Label>Personal Leave Days *</Label>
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
                      <Label>Max Carry Forward Days *</Label>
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

                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50">
                    <div>
                      <p className="text-sm font-medium">Multi-level Approval</p>
                      <p className="text-xs text-muted-foreground">
                        Require multiple approvers for leave requests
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
          {false && activeSection === "roles" && isAdmin && (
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
          {activeSection === "notifications" && isAdmin && (
            <Card className="shadow-lg border-2 border-border/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bell className="w-5 h-5 text-primary" />
                  Notification Settings
                </CardTitle>
                <CardDescription>Configure notification preferences</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <form onSubmit={notificationForm.handleSubmit(() => handleSave("Notifications"))} className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50">
                    <div>
                      <p className="text-sm font-medium">Email Notifications</p>
                      <p className="text-xs text-muted-foreground">Receive notifications via email</p>
                    </div>
                    <Switch
                      checked={notificationForm.watch("email_enabled")}
                      onCheckedChange={(v) => notificationForm.setValue("email_enabled", !!v, { shouldDirty: true })}
                    />
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50">
                    <div>
                      <p className="text-sm font-medium">Push Notifications</p>
                      <p className="text-xs text-muted-foreground">Receive push notifications</p>
                    </div>
                    <Switch
                      checked={notificationForm.watch("push_enabled")}
                      onCheckedChange={(v) => notificationForm.setValue("push_enabled", !!v, { shouldDirty: true })}
                    />
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50">
                    <div>
                      <p className="text-sm font-medium">SMS Notifications</p>
                      <p className="text-xs text-muted-foreground">Receive SMS notifications</p>
                    </div>
                    <Switch
                      checked={notificationForm.watch("sms_enabled")}
                      onCheckedChange={(v) => notificationForm.setValue("sms_enabled", !!v, { shouldDirty: true })}
                    />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50">
                    <div>
                      <p className="text-sm font-medium">Leave Request Alerts</p>
                      <p className="text-xs text-muted-foreground">Notify when leave requests are submitted</p>
                    </div>
                    <Switch
                      checked={notificationForm.watch("leave_alerts")}
                      onCheckedChange={(v) => notificationForm.setValue("leave_alerts", !!v, { shouldDirty: true })}
                    />
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50">
                    <div>
                      <p className="text-sm font-medium">Expense Approval Alerts</p>
                      <p className="text-xs text-muted-foreground">Notify when expenses need approval</p>
                    </div>
                    <Switch
                      checked={notificationForm.watch("expense_approval_alerts")}
                      onCheckedChange={(v) => notificationForm.setValue("expense_approval_alerts", !!v, { shouldDirty: true })}
                    />
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50">
                    <div>
                      <p className="text-sm font-medium">Attendance Reminders</p>
                      <p className="text-xs text-muted-foreground">Reminders for clock in/out</p>
                    </div>
                    <Switch
                      checked={notificationForm.watch("attendance_reminders")}
                      onCheckedChange={(v) => notificationForm.setValue("attendance_reminders", !!v, { shouldDirty: true })}
                    />
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50">
                    <div>
                      <p className="text-sm font-medium">Weekly Reports</p>
                      <p className="text-xs text-muted-foreground">Receive weekly summary reports</p>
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

          {/* Security - hidden */}
          {false && activeSection === "security" && (
            <Card className="shadow-lg border-2 border-border/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="w-5 h-5 text-primary" />
                  Security Settings
                </CardTitle>
                <CardDescription>Manage security and authentication settings</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Change Password Form */}
                <div className="space-y-4 p-4 rounded-lg bg-muted/30 border border-border/50">
                  <div>
                    <h4 className="text-sm font-semibold text-foreground mb-1">Change Password</h4>
                    <p className="text-xs text-muted-foreground">
                      Update your account password. Use a strong password for better security.
                    </p>
                  </div>
                  <form onSubmit={passwordForm.handleSubmit(handlePasswordChange)} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="currentPassword">Current Password</Label>
                      <div className="relative">
                        <Input
                          id="currentPassword"
                          type={showCurrentPassword ? "text" : "password"}
                          {...passwordForm.register("currentPassword")}
                          placeholder="Enter current password"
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
                      <Label htmlFor="newPassword">New Password</Label>
                      <div className="relative">
                        <Input
                          id="newPassword"
                          type={showNewPassword ? "text" : "password"}
                          {...passwordForm.register("newPassword")}
                          placeholder="Enter new password (min 8 characters)"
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
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="confirmPassword">Confirm New Password</Label>
                      <div className="relative">
                        <Input
                          id="confirmPassword"
                          type={showConfirmPassword ? "text" : "password"}
                          {...passwordForm.register("confirmPassword")}
                          placeholder="Confirm new password"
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
                          Changing Password...
                        </>
                      ) : (
                        <>
                          <Lock className="w-4 h-4 mr-2" />
                          Change Password
                        </>
                      )}
                    </Button>
                  </form>
                </div>

                <Separator />

                {/* Other Security Settings */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50">
                    <div>
                      <p className="text-sm font-medium">Two-Factor Authentication</p>
                      <p className="text-xs text-muted-foreground">
                        Require 2FA for all users
                      </p>
                    </div>
                    <Switch />
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50">
                    <div>
                      <p className="text-sm font-medium">Password Policy</p>
                      <p className="text-xs text-muted-foreground">
                        Enforce strong password requirements
                      </p>
                    </div>
                    <Switch defaultChecked />
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50">
                    <div>
                      <p className="text-sm font-medium">Session Timeout</p>
                      <p className="text-xs text-muted-foreground">
                        Auto-logout after inactivity
                      </p>
                    </div>
                    <Switch defaultChecked />
                  </div>
                  <div className="p-3 rounded-lg bg-muted/30 border border-border/50">
                    <Label className="text-sm font-medium mb-2 block">Session Timeout (minutes)</Label>
                    <Input type="number" defaultValue="30" min="5" max="480" className="w-32" />
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
      </motion.div>
    </>
  );
};

export default Settings;
