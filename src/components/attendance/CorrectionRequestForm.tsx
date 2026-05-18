import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Calendar, AlertCircle, Loader2, Send, Clock } from "lucide-react";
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { formatAppDate } from "@/lib/app-timezone";
import { useCreateCorrectionRequest } from "@/hooks/useAttendanceCorrections";
import { useEmployeeAttendance } from "@/hooks/useAttendance";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { Attendance } from "@/services/attendance";
import { useTranslation } from "react-i18next";

interface CorrectionRequestFormProps {
  onSuccess?: () => void;
}

export const CorrectionRequestForm = ({ onSuccess }: CorrectionRequestFormProps) => {
  const { t } = useTranslation();
  const statusOptions = [
    { value: "present", label: t("common.present") },
    { value: "on-time", label: t("attendanceCorrections.onTime") },
    { value: "late", label: t("attendancePage.statusLate") },
    { value: "absent", label: t("attendancePage.statusAbsent") },
  ];
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [correctionType, setCorrectionType] = useState<"in_time" | "out_time" | "status">("in_time");
  const [correctedTime, setCorrectedTime] = useState<string>("");
  const [currentStatus, setCurrentStatus] = useState<string>("");
  const [requestedStatus, setRequestedStatus] = useState<string>("");
  const [reason, setReason] = useState<string>("");
  const [attendanceId, setAttendanceId] = useState<string | undefined>();
  const [currentClockIn, setCurrentClockIn] = useState<string>("");
  const [currentClockOut, setCurrentClockOut] = useState<string>("");

  const { data: currentEmployee } = useCurrentEmployee();
  const createRequest = useCreateCorrectionRequest();

  // Get attendance for selected date
  const dateString = selectedDate ? formatAppDate(selectedDate) : "";
  const { data: attendanceData = [] } = useEmployeeAttendance(
    currentEmployee?.id || "",
    dateString,
    dateString
  );

  // Find attendance record for selected date
  const attendanceRecord = attendanceData.find(
    (a: Attendance) => a.date === dateString
  );

  // Update current status and times when date or attendance changes
  useEffect(() => {
    if (attendanceRecord) {
      setCurrentStatus(attendanceRecord.status);
      setAttendanceId(attendanceRecord.id);
      setCurrentClockIn(attendanceRecord.clock_in || "");
      setCurrentClockOut(attendanceRecord.clock_out || "");
    } else {
      setCurrentStatus("absent");
      setAttendanceId(undefined);
      setCurrentClockIn("");
      setCurrentClockOut("");
    }
  }, [attendanceRecord, dateString]);

  // Format time for display
  const formatTimeForDisplay = (timeStr?: string) => {
    if (!timeStr) return "";
    try {
      const date = new Date(timeStr);
      return date.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
    } catch {
      return timeStr;
    }
  };

  // Validate form
  const isValid = () => {
    if (!selectedDate) return false;
    if (!reason.trim()) return false;
    
    if (correctionType === "in_time" || correctionType === "out_time") {
      // For time corrections, time is required
      if (!correctedTime.trim()) return false;
    } else if (correctionType === "status") {
      // For status corrections, requested status is required and must be different
      if (!requestedStatus) return false;
      if (currentStatus === requestedStatus) return false;
    }
    
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isValid() || !selectedDate) return;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const requestDate = new Date(selectedDate);
    requestDate.setHours(0, 0, 0, 0);

    if (requestDate > today) {
      return;
    }

    try {
      // Build the request data based on correction type
      const requestData: any = {
        attendance_id: attendanceId,
        request_date: formatAppDate(selectedDate),
        reason: reason.trim(),
      };

      if (correctionType === "in_time" || correctionType === "out_time") {
        // For time corrections
        requestData.correction_type = correctionType;
        requestData.corrected_time = correctedTime;
        requestData.current_status = currentStatus || "present";
        // Set requested status based on time correction
        requestData.requested_status = currentStatus || "present";
      } else {
        // For status corrections
        requestData.correction_type = "status";
        requestData.current_status = currentStatus;
        requestData.requested_status = requestedStatus;
      }

      await createRequest.mutateAsync(requestData);

      // Reset form
      setSelectedDate(new Date());
      setCorrectionType("in_time");
      setCorrectedTime("");
      setRequestedStatus("");
      setReason("");

      if (onSuccess) {
        onSuccess();
      }
    } catch (error) {
      // Error handled by mutation
    }
  };

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-gradient-to-br from-card via-card to-card/50 rounded-2xl shadow-2xl border-2 border-border/50 overflow-hidden"
    >
      <div className="p-4 sm:p-6 border-b border-border/50 bg-gradient-to-r from-primary/5 to-transparent">
        <h3 className="text-lg font-bold text-foreground">{t("attendanceCorrections.requestTitle")}</h3>
        <p className="text-sm text-muted-foreground mt-1">
          {t("attendanceCorrections.requestSubtitle")}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-6">
        {/* Date Selection */}
        <div className="space-y-2">
          <Label htmlFor="date">{t("attendanceCorrections.selectDate")}</Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  "w-full justify-start text-left font-normal",
                  !selectedDate && "text-muted-foreground"
                )}
              >
                <Calendar className="mr-2 h-4 w-4" />
                {selectedDate ? format(selectedDate, "PPP") : t("attendanceCorrections.pickDate")}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <CalendarComponent
                mode="single"
                selected={selectedDate}
                onSelect={setSelectedDate}
                disabled={(date) => date > today}
                initialFocus
              />
            </PopoverContent>
          </Popover>
          {selectedDate && selectedDate > today && (
            <p className="text-sm text-destructive flex items-center gap-1">
              <AlertCircle className="w-4 h-4" />
              {t("attendanceCorrections.noFutureDates")}
            </p>
          )}
        </div>

        {/* Correction Type Selection */}
        <div className="space-y-3">
          <Label>{t("attendanceCorrections.whatToCorrect")} *</Label>
          <RadioGroup value={correctionType} onValueChange={(value) => {
            setCorrectionType(value as "in_time" | "out_time" | "status");
            setCorrectedTime("");
            setRequestedStatus("");
          }}>
            <div className="flex items-start space-x-2 p-3 border rounded-lg hover:bg-muted/50 cursor-pointer">
              <RadioGroupItem value="in_time" id="in_time" />
              <Label htmlFor="in_time" className="cursor-pointer flex-1">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <span className="font-medium break-words">{t("attendanceCorrections.inTime")}</span>
                  {currentClockIn && (
                    <span className="text-sm text-muted-foreground break-words">
                      {t("attendanceCorrections.current")}: {formatTimeForDisplay(currentClockIn)}
                    </span>
                  )}
                </div>
              </Label>
            </div>
            <div className="flex items-start space-x-2 p-3 border rounded-lg hover:bg-muted/50 cursor-pointer">
              <RadioGroupItem value="out_time" id="out_time" />
              <Label htmlFor="out_time" className="cursor-pointer flex-1">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <span className="font-medium break-words">{t("attendanceCorrections.outTime")}</span>
                  {currentClockOut && (
                    <span className="text-sm text-muted-foreground break-words">
                      {t("attendanceCorrections.current")}: {formatTimeForDisplay(currentClockOut)}
                    </span>
                  )}
                </div>
              </Label>
            </div>
            <div className="flex items-start space-x-2 p-3 border rounded-lg hover:bg-muted/50 cursor-pointer">
              <RadioGroupItem value="status" id="status" />
              <Label htmlFor="status" className="cursor-pointer flex-1">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <span className="font-medium break-words">{t("common.status")}</span>
                  {currentStatus && (
                    <span className="text-sm text-muted-foreground break-words">
                      {t("attendanceCorrections.current")}: {statusOptions.find(s => s.value === currentStatus)?.label || currentStatus}
                    </span>
                  )}
                </div>
              </Label>
            </div>
          </RadioGroup>
        </div>

        {/* Time Input (for In Time or Out Time corrections) */}
        {(correctionType === "in_time" || correctionType === "out_time") && (
          <div className="space-y-2">
            <Label htmlFor="corrected-time">
              {t("attendanceCorrections.correctedTimeLabel", {
                type: correctionType === "in_time" ? t("attendanceCorrections.inTimeShort") : t("attendanceCorrections.outTimeShort"),
              })} *
            </Label>
            <div className="flex items-center gap-2">
              <Input
                id="corrected-time"
                type="time"
                value={correctedTime}
                onChange={(e) => setCorrectedTime(e.target.value)}
                className="flex-1"
                required
              />
              <Clock className="w-4 h-4 text-muted-foreground" />
            </div>
            <p className="text-xs text-muted-foreground">
              {t("attendanceCorrections.selectCorrectTime", {
                type: correctionType === "in_time" ? t("attendanceCorrections.clockIn") : t("attendanceCorrections.clockOut"),
              })}
            </p>
          </div>
        )}

        {/* Status Selection (for Status corrections) */}
        {correctionType === "status" && (
          <>
            {/* Current Status (Read-only) */}
            <div className="space-y-2">
              <Label>{t("attendanceCorrections.currentStatus")}</Label>
              <Input
                value={currentStatus ? statusOptions.find(s => s.value === currentStatus)?.label || currentStatus : t("attendanceCorrections.noRecordFound")}
                readOnly
                className="bg-muted"
              />
              {attendanceRecord && (
                <p className="text-xs text-muted-foreground">
                  {t("attendanceCorrections.statusBasedOnRecord")}
                </p>
              )}
              {!attendanceRecord && (
                <p className="text-xs text-muted-foreground">
                  {t("attendanceCorrections.noAttendanceMarkedAbsent")}
                </p>
              )}
            </div>

            {/* Requested Status */}
            <div className="space-y-2">
              <Label htmlFor="requested-status">{t("attendanceCorrections.requestedStatus")} *</Label>
              <Select value={requestedStatus} onValueChange={setRequestedStatus}>
                <SelectTrigger>
                  <SelectValue placeholder={t("attendanceCorrections.selectRequestedStatus")} />
                </SelectTrigger>
                <SelectContent>
                  {statusOptions
                    .filter((option) => option.value !== currentStatus)
                    .map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              {currentStatus === requestedStatus && requestedStatus && (
                <p className="text-sm text-destructive flex items-center gap-1">
                  <AlertCircle className="w-4 h-4" />
                  {t("attendanceCorrections.requestedStatusDifferent")}
                </p>
              )}
            </div>
          </>
        )}

        {/* Reason */}
        <div className="space-y-2">
          <Label htmlFor="reason">{t("leaveRequestDialog.reason")} *</Label>
          <Textarea
            id="reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t("attendanceCorrections.reasonPlaceholder")}
            className="min-h-[100px]"
            required
          />
          <p className="text-xs text-muted-foreground">
            {t("attendanceCorrections.reasonHelp")}
          </p>
        </div>

        {/* Submit Button */}
        <Button
          type="submit"
          className="w-full gradient-primary text-primary-foreground shadow-glow"
          disabled={!isValid() || createRequest.isPending}
        >
          {createRequest.isPending ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              {t("leaveRequestDialog.submitting")}
            </>
          ) : (
            <>
              <Send className="w-4 h-4 mr-2" />
              {t("leaveRequestDialog.submitRequest")}
            </>
          )}
        </Button>

        {!isValid() && (
          <p className="text-sm text-muted-foreground text-center">
            {t("attendanceCorrections.fillRequired")}
          </p>
        )}
      </form>
    </motion.div>
  );
};
