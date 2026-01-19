import { useState } from "react";
import { motion } from "framer-motion";
import { Clock, CheckCircle, XCircle, AlertCircle, Filter, Download } from "lucide-react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

const attendanceData = [
  {
    id: 1,
    name: "Sarah Johnson",
    avatar: "SJ",
    department: "Engineering",
    clockIn: "08:55",
    clockOut: "17:32",
    status: "present",
    hours: "8h 37m",
    shift: "Day Shift",
  },
  {
    id: 2,
    name: "Michael Chen",
    avatar: "MC",
    department: "Design",
    clockIn: "09:02",
    clockOut: "18:15",
    status: "present",
    hours: "9h 13m",
    shift: "Day Shift",
  },
  {
    id: 3,
    name: "Emily Davis",
    avatar: "ED",
    department: "Marketing",
    clockIn: null,
    clockOut: null,
    status: "leave",
    hours: "-",
    shift: "Day Shift",
  },
  {
    id: 4,
    name: "James Wilson",
    avatar: "JW",
    department: "Operations",
    clockIn: "06:00",
    clockOut: "14:05",
    status: "present",
    hours: "8h 05m",
    shift: "Morning Shift",
  },
  {
    id: 5,
    name: "Amanda Rodriguez",
    avatar: "AR",
    department: "HR",
    clockIn: "09:15",
    clockOut: null,
    status: "late",
    hours: "In progress",
    shift: "Day Shift",
  },
  {
    id: 6,
    name: "David Thompson",
    avatar: "DT",
    department: "Finance",
    clockIn: null,
    clockOut: null,
    status: "absent",
    hours: "-",
    shift: "Day Shift",
  },
];

const statusConfig = {
  present: { label: "Present", color: "bg-success/10 text-success", icon: CheckCircle },
  absent: { label: "Absent", color: "bg-destructive/10 text-destructive", icon: XCircle },
  leave: { label: "On Leave", color: "bg-info/10 text-info", icon: AlertCircle },
  late: { label: "Late", color: "bg-warning/10 text-warning", icon: Clock },
};

const Attendance = () => {
  const [selectedDate] = useState(new Date());

  const stats = {
    present: attendanceData.filter((a) => a.status === "present").length,
    absent: attendanceData.filter((a) => a.status === "absent").length,
    leave: attendanceData.filter((a) => a.status === "leave").length,
    late: attendanceData.filter((a) => a.status === "late").length,
  };

  return (
    <MainLayout>
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8"
      >
        <div>
          <h1 className="text-2xl font-bold text-foreground">Attendance</h1>
          <p className="text-muted-foreground mt-1">
            Track daily attendance and working hours
          </p>
        </div>
        <div className="flex gap-3">
          <Input
            type="date"
            value={selectedDate.toISOString().split("T")[0]}
            className="w-auto"
          />
          <Button variant="outline">
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
        </div>
      </motion.div>

      {/* Stats Cards */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8"
      >
        {Object.entries(statusConfig).map(([key, config], index) => {
          const StatusIcon = config.icon;
          return (
            <motion.div
              key={key}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.1 + index * 0.05 }}
              className="bg-card rounded-xl p-4 shadow-card border border-border/50"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground capitalize">{config.label}</p>
                  <p className="text-2xl font-bold text-foreground mt-1">
                    {stats[key as keyof typeof stats]}
                  </p>
                </div>
                <div className={cn("p-3 rounded-xl", config.color)}>
                  <StatusIcon className="w-5 h-5" />
                </div>
              </div>
            </motion.div>
          );
        })}
      </motion.div>

      {/* Attendance Table */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="bg-card rounded-xl shadow-card border border-border/50 overflow-hidden"
      >
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h3 className="font-semibold text-foreground">Today's Attendance</h3>
          <Button variant="ghost" size="sm">
            <Filter className="w-4 h-4 mr-2" />
            Filter
          </Button>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Employee</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Shift</TableHead>
              <TableHead>Clock In</TableHead>
              <TableHead>Clock Out</TableHead>
              <TableHead>Hours</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {attendanceData.map((record, index) => {
              const status = statusConfig[record.status as keyof typeof statusConfig];
              const StatusIcon = status.icon;
              return (
                <motion.tr
                  key={record.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3 + index * 0.05 }}
                  className="hover:bg-muted/50 transition-colors cursor-pointer"
                >
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-medium text-primary">
                        {record.avatar}
                      </div>
                      <span className="font-medium">{record.name}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{record.department}</TableCell>
                  <TableCell className="text-muted-foreground">{record.shift}</TableCell>
                  <TableCell>
                    {record.clockIn ? (
                      <span className="font-mono">{record.clockIn}</span>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {record.clockOut ? (
                      <span className="font-mono">{record.clockOut}</span>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell className="font-medium">{record.hours}</TableCell>
                  <TableCell>
                    <Badge className={cn("gap-1", status.color)}>
                      <StatusIcon className="w-3 h-3" />
                      {status.label}
                    </Badge>
                  </TableCell>
                </motion.tr>
              );
            })}
          </TableBody>
        </Table>
      </motion.div>
    </MainLayout>
  );
};

export default Attendance;
