import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { useCreateLeaveRequest, useLeaveTypes } from "@/hooks/useLeave";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";

const leaveRequestSchema = z.object({
  leave_type_id: z.string().min(1, "Leave type is required"),
  start_date: z.string().min(1, "Start date is required"),
  end_date: z.string().min(1, "End date is required"),
  reason: z.string().min(1, "Reason is required"),
}).refine((data) => {
  const start = new Date(data.start_date);
  const end = new Date(data.end_date);
  return end >= start;
}, {
  message: "End date must be after start date",
  path: ["end_date"],
});

type LeaveRequestFormData = z.infer<typeof leaveRequestSchema>;

interface LeaveRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const LeaveRequestDialog = ({ open, onOpenChange }: LeaveRequestDialogProps) => {
  const { t } = useTranslation();
  const createLeaveRequest = useCreateLeaveRequest();
  const { data: leaveTypes = [] } = useLeaveTypes();
  const { data: currentEmployee } = useCurrentEmployee();
  const [calculatedDays, setCalculatedDays] = useState(0);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm<LeaveRequestFormData>({
    resolver: zodResolver(leaveRequestSchema),
    defaultValues: {
      start_date: new Date().toISOString().split("T")[0],
      end_date: new Date().toISOString().split("T")[0],
    },
  });

  const startDate = watch("start_date");
  const endDate = watch("end_date");

  useEffect(() => {
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      const diffTime = Math.abs(end.getTime() - start.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
      setCalculatedDays(diffDays);
    }
  }, [startDate, endDate]);

  const onSubmit = async (data: LeaveRequestFormData) => {
    if (!currentEmployee?.id) {
      toast.error(t("leavePage.employeeInfoNotFound"));
      return;
    }

    try {
      await createLeaveRequest.mutateAsync({
        employee_id: currentEmployee.id,
        leave_type_id: data.leave_type_id,
        start_date: data.start_date,
        end_date: data.end_date,
        days: calculatedDays,
        reason: data.reason,
      });
      
      reset();
      onOpenChange(false);
    } catch (error: any) {
      // Error is already handled by the mutation
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>{t("leavePage.requestLeave")}</DialogTitle>
          <DialogDescription className="break-words">
            {t("leaveRequestDialog.description")}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pb-1">
          <div className="space-y-2">
            <Label htmlFor="leave_type_id">{t("leaveRequestDialog.leaveType")} *</Label>
            <Select
              value={watch("leave_type_id")}
              onValueChange={(value) => setValue("leave_type_id", value)}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder={t("leaveRequestDialog.selectLeaveType")} />
              </SelectTrigger>
              <SelectContent>
                {leaveTypes.map((type) => (
                  <SelectItem key={type.id} value={type.id}>
                    {type.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.leave_type_id && (
              <p className="text-sm text-destructive">{errors.leave_type_id.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="start_date">{t("leaveRequestDialog.startDate")} *</Label>
              <Input
                id="start_date"
                type="date"
                {...register("start_date")}
                min={new Date().toISOString().split("T")[0]}
              />
              {errors.start_date && (
                <p className="text-sm text-destructive">{errors.start_date.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="end_date">{t("leaveRequestDialog.endDate")} *</Label>
              <Input
                id="end_date"
                type="date"
                {...register("end_date")}
                min={startDate || new Date().toISOString().split("T")[0]}
              />
              {errors.end_date && (
                <p className="text-sm text-destructive">{errors.end_date.message}</p>
              )}
            </div>
          </div>

          {calculatedDays > 0 && (
            <div className="p-3 bg-muted rounded-lg break-words">
              <p className="text-sm text-muted-foreground">
                {t("leaveRequestDialog.totalDays")}: <span className="font-semibold text-foreground">{calculatedDays}</span>
              </p>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="reason">{t("leaveRequestDialog.reason")} *</Label>
            <Textarea
              id="reason"
              {...register("reason")}
              placeholder={t("leaveRequestDialog.reasonPlaceholder")}
              rows={4}
            />
            {errors.reason && (
              <p className="text-sm text-destructive">{errors.reason.message}</p>
            )}
          </div>

          <DialogFooter className="flex-col-reverse sm:flex-row gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={createLeaveRequest.isPending}
              className="w-full sm:w-auto"
            >
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={createLeaveRequest.isPending} className="w-full sm:w-auto">
              {createLeaveRequest.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {t("leaveRequestDialog.submitting")}
                </>
              ) : (
                t("leaveRequestDialog.submitRequest")
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
