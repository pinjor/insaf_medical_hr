import { motion } from "framer-motion";
import { Clock, CheckCircle, XCircle, AlertCircle, Calendar } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface AttendanceHistoryProps {
  employeeId: number;
}

// Mock attendance data
const generateAttendanceData = (employeeId: number) => {
  const statuses = ["present", "present", "present", "late", "absent", "leave", "present"];
  const data = [];
  
  for (let i = 0; i < 14; i++) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    
    if (date.getDay() === 0 || date.getDay() === 6) continue; // Skip weekends
    
    const status = statuses[Math.floor(Math.random() * statuses.length)];
    const punchIn = status === "present" || status === "late" 
      ? `${8 + (status === "late" ? 1 : 0)}:${String(Math.floor(Math.random() * 60)).padStart(2, "0")} AM`
      : "-";
    const punchOut = status === "present" || status === "late"
      ? `${5 + Math.floor(Math.random() * 2)}:${String(Math.floor(Math.random() * 60)).padStart(2, "0")} PM`
      : "-";
    const hours = status === "present" || status === "late" ? `${7 + Math.floor(Math.random() * 3)}h ${Math.floor(Math.random() * 60)}m` : "-";

    data.push({
      id: i + 1,
      date: date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }),
      status,
      punchIn,
      punchOut,
      hoursWorked: hours,
      location: status !== "absent" && status !== "leave" ? "Office - HQ" : "-",
    });
  }
  
  return data;
};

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

const getStatusBadge = (status: string) => {
  const variants: Record<string, string> = {
    present: "bg-success/10 text-success hover:bg-success/20",
    late: "bg-warning/10 text-warning hover:bg-warning/20",
    absent: "bg-destructive/10 text-destructive hover:bg-destructive/20",
    leave: "bg-info/10 text-info hover:bg-info/20",
  };
  
  return (
    <Badge className={variants[status] || ""}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </Badge>
  );
};

export const AttendanceHistory = ({ employeeId }: AttendanceHistoryProps) => {
  const attendanceData = generateAttendanceData(employeeId);

  // Calculate summary
  const summary = {
    present: attendanceData.filter((d) => d.status === "present").length,
    late: attendanceData.filter((d) => d.status === "late").length,
    absent: attendanceData.filter((d) => d.status === "absent").length,
    leave: attendanceData.filter((d) => d.status === "leave").length,
  };

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Present", value: summary.present, color: "success", icon: CheckCircle },
          { label: "Late", value: summary.late, color: "warning", icon: AlertCircle },
          { label: "Absent", value: summary.absent, color: "destructive", icon: XCircle },
          { label: "On Leave", value: summary.leave, color: "info", icon: Calendar },
        ].map((stat, index) => (
          <motion.div
            key={stat.label}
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

      {/* Attendance Table */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="bg-card rounded-xl shadow-card border border-border/50 overflow-hidden"
      >
        <div className="p-4 border-b border-border">
          <h3 className="text-lg font-semibold text-foreground">Recent Attendance</h3>
          <p className="text-sm text-muted-foreground">Last 14 working days</p>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Punch In</TableHead>
                <TableHead>Punch Out</TableHead>
                <TableHead>Hours Worked</TableHead>
                <TableHead>Location</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {attendanceData.map((record, index) => (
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
              ))}
            </TableBody>
          </Table>
        </div>
      </motion.div>
    </div>
  );
};
