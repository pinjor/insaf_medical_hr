import { motion } from "framer-motion";
import { useTranslation } from "react-i18next";
import { Clock, CheckCircle, XCircle, AlertCircle, Calendar, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useEmployeeAttendance } from "@/hooks/useAttendance";
import { format, subDays } from "date-fns";
import { useMemo } from "react";

interface AttendanceHistoryProps {
  employeeId: string;
}

const getStatusIcon = (status: string) => {
  switch (status) {
    case "present":
      return <CheckCircle className="w-4 h-4 text-success" />;
    case "late":
      return <AlertCircle className="w-4 h-4 text-warning" />;
    case "absent":
      return <XCircle className="w-4 h-4 text-destructive" />;
    case "leave":
      return <Calendar className="w-4 h-4 text-info" />;
    default:
      return <Clock className="w-4 h-4 text-muted-foreground" />;
  }
};

export const AttendanceHistory = ({ employeeId }: AttendanceHistoryProps) => {
  const { t } = useTranslation();
  const endDate = format(new Date(), "yyyy-MM-dd");
  const startDate = format(subDays(new Date(), 14), "yyyy-MM-dd");

  const { data: attendanceRecords = [], isLoading } = useEmployeeAttendance(employeeId, startDate, endDate);

  const statusLabel = (status: string) => {
    const map: Record<string, string> = {
      present: t("profileComponents.present"),
      late: t("profileComponents.late"),
      absent: t("profileComponents.absent"),
      leave: t("profileComponents.onLeave"),
    };
    return map[status] ?? status;
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, string> = {
      present: "bg-success/10 text-success hover:bg-success/20",
      late: "bg-warning/10 text-warning hover:bg-warning/20",
      absent: "bg-destructive/10 text-destructive hover:bg-destructive/20",
      leave: "bg-info/10 text-info hover:bg-info/20",
    };

    return (
      <Badge className={variants[status] || ""}>{statusLabel(status)}</Badge>
    );
  };

  const attendanceData = useMemo(() => {
    return attendanceRecords
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 14)
      .map((record) => {
        const formatTime = (timeStr?: string) => {
          if (!timeStr) return "-";
          return new Date(timeStr).toLocaleTimeString("en-US", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
          });
        };
        const formatHours = (hours?: number) => {
          const val = Number(hours);
          if (!Number.isFinite(val) || val <= 0) return "-";
          const h = Math.floor(val);
          const m = Math.floor((val - h) * 60);
          return `${h}h ${m}m`;
        };
        const formatLocation = (lat: any, lng: any) => {
          const latNum = Number(lat);
          const lngNum = Number(lng);
          if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) return "-";
          return `${latNum.toFixed(4)}, ${lngNum.toFixed(4)}`;
        };

        return {
          id: record.id,
          date: format(new Date(record.date), "EEE, MMM d"),
          status: record.status,
          punchIn: formatTime(record.clock_in),
          punchOut: formatTime(record.clock_out),
          hoursWorked: formatHours(record.hours_worked),
          location: formatLocation(record.location_latitude, record.location_longitude),
        };
      });
  }, [attendanceRecords]);

  const summary = {
    present: attendanceData.filter((d) => d.status === "present").length,
    late: attendanceData.filter((d) => d.status === "late").length,
    absent: attendanceData.filter((d) => d.status === "absent").length,
    leave: attendanceData.filter((d) => d.status === "leave").length,
  };

  const statCards = useMemo(
    () => [
      { key: "present", label: t("profileComponents.present"), value: summary.present, color: "success", icon: CheckCircle },
      { key: "late", label: t("profileComponents.late"), value: summary.late, color: "warning", icon: AlertCircle },
      { key: "absent", label: t("profileComponents.absent"), value: summary.absent, color: "destructive", icon: XCircle },
      { key: "leave", label: t("profileComponents.onLeave"), value: summary.leave, color: "info", icon: Calendar },
    ],
    [t, summary.present, summary.late, summary.absent, summary.leave]
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        {statCards.map((stat, index) => (
          <motion.div
            key={stat.key}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            className="bg-card rounded-xl p-4 shadow-card border border-border/50"
          >
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-lg bg-${stat.color}/10 flex items-center justify-center`}>
                <stat.icon className={`w-5 h-5 text-${stat.color}`} />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{stat.value}</p>
                <p className="text-sm text-muted-foreground">{stat.label}</p>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="bg-card rounded-xl shadow-card border border-border/50 overflow-hidden"
      >
        <div className="p-4 border-b border-border">
          <h3 className="text-lg font-semibold text-foreground">{t("profileComponents.recentAttendance")}</h3>
          <p className="text-sm text-muted-foreground">{t("profileComponents.last14Days")}</p>
        </div>
        <div className="overflow-x-auto">
          <Table className="min-w-[760px]">
            <TableHeader>
              <TableRow>
                <TableHead>{t("profileComponents.date")}</TableHead>
                <TableHead>{t("profileComponents.status")}</TableHead>
                <TableHead>{t("profileComponents.punchIn")}</TableHead>
                <TableHead>{t("profileComponents.punchOut")}</TableHead>
                <TableHead>{t("profileComponents.hoursWorked")}</TableHead>
                <TableHead>{t("profileComponents.location")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-primary mx-auto" />
                  </TableCell>
                </TableRow>
              ) : attendanceData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    {t("profileComponents.noRecords")}
                  </TableCell>
                </TableRow>
              ) : (
                attendanceData.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell className="font-medium">{record.date}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {getStatusIcon(record.status)}
                        {getStatusBadge(record.status)}
                      </div>
                    </TableCell>
                    <TableCell>{record.punchIn}</TableCell>
                    <TableCell>{record.punchOut}</TableCell>
                    <TableCell>{record.hoursWorked}</TableCell>
                    <TableCell className="text-muted-foreground">{record.location}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </motion.div>
    </div>
  );
};
