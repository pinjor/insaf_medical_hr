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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Clock, Edit } from "lucide-react";
import { useUpdateAttendance } from "@/hooks/useAttendance";
import { Attendance } from "@/services/attendance";

const attendanceSchema = z.object({
  clock_in: z.string().optional(),
  clock_out: z.string().optional(),
  status: z.enum(["present", "absent", "late", "leave", "half-day"]),
  notes: z.string().optional(),
}).refine((data) => {
  // If both times are provided, clock_out must be after clock_in
  if (data.clock_in && data.clock_out) {
    return new Date(data.clock_out) > new Date(data.clock_in);
  }
  return true;
}, {
  message: "Clock out time must be after clock in time",
  path: ["clock_out"],
});

type AttendanceFormData = z.infer<typeof attendanceSchema>;

interface EditAttendanceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  attendance: Attendance | null;
}

export const EditAttendanceDialog = ({ open, onOpenChange, attendance }: EditAttendanceDialogProps) => {
  const updateAttendance = useUpdateAttendance();
  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm<AttendanceFormData>({
    resolver: zodResolver(attendanceSchema),
    defaultValues: {
      clock_in: "",
      clock_out: "",
      status: "present",
      notes: "",
    },
  });

  // Update form when attendance changes
  useEffect(() => {
    if (attendance) {
      const formatDateTime = (dateStr?: string) => {
        if (!dateStr) return "";
        const date = new Date(dateStr);
        // Format as YYYY-MM-DDTHH:mm for datetime-local input
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");
        const hours = String(date.getHours()).padStart(2, "0");
        const minutes = String(date.getMinutes()).padStart(2, "0");
        return `${year}-${month}-${day}T${hours}:${minutes}`;
      };

      setValue("clock_in", formatDateTime(attendance.clock_in));
      setValue("clock_out", formatDateTime(attendance.clock_out));
      setValue("status", attendance.status as "present" | "absent" | "late" | "leave" | "half-day");
      setValue("notes", attendance.notes || "");
    }
  }, [attendance, setValue]);

  const onSubmit = async (data: AttendanceFormData) => {
    if (!attendance) return;

    try {
      // Convert datetime-local format to ISO string
      const updates: Partial<Attendance> = {
        status: data.status,
        notes: data.notes,
      };

      if (data.clock_in) {
        updates.clock_in = new Date(data.clock_in).toISOString();
      }

      if (data.clock_out) {
        updates.clock_out = new Date(data.clock_out).toISOString();
      }

      await updateAttendance.mutateAsync({
        id: attendance.id,
        updates,
      });

      reset();
      onOpenChange(false);
    } catch (error) {
      // Error handled by mutation
    }
  };

  const status = watch("status");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Edit className="w-5 h-5" />
            Edit Attendance
          </DialogTitle>
          <DialogDescription>
            Update attendance record for {attendance && new Date(attendance.date).toLocaleDateString("en-US", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="clock_in">Clock In</Label>
              <Input
                id="clock_in"
                type="datetime-local"
                {...register("clock_in")}
                disabled={updateAttendance.isPending}
              />
              {errors.clock_in && (
                <p className="text-sm text-destructive">{errors.clock_in.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="clock_out">Clock Out</Label>
              <Input
                id="clock_out"
                type="datetime-local"
                {...register("clock_out")}
                disabled={updateAttendance.isPending}
              />
              {errors.clock_out && (
                <p className="text-sm text-destructive">{errors.clock_out.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="status">Status *</Label>
            <Select
              value={status}
              onValueChange={(value) => setValue("status", value as AttendanceFormData["status"])}
              disabled={updateAttendance.isPending}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="present">Present</SelectItem>
                <SelectItem value="absent">Absent</SelectItem>
                <SelectItem value="late">Late</SelectItem>
                <SelectItem value="leave">On Leave</SelectItem>
                <SelectItem value="half-day">Half Day</SelectItem>
              </SelectContent>
            </Select>
            {errors.status && (
              <p className="text-sm text-destructive">{errors.status.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              placeholder="Add any notes or remarks..."
              {...register("notes")}
              disabled={updateAttendance.isPending}
              rows={3}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                reset();
                onOpenChange(false);
              }}
              disabled={updateAttendance.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={updateAttendance.isPending}>
              {updateAttendance.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Updating...
                </>
              ) : (
                <>
                  <Clock className="w-4 h-4 mr-2" />
                  Update Attendance
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
