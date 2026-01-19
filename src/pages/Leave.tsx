import { motion } from "framer-motion";
import { Plus, Calendar, CheckCircle, XCircle, Clock, Filter } from "lucide-react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

const leaveBalances = [
  { type: "Annual Leave", used: 10, total: 20, color: "bg-primary" },
  { type: "Sick Leave", used: 3, total: 10, color: "bg-destructive" },
  { type: "Personal Leave", used: 2, total: 5, color: "bg-secondary" },
  { type: "Unpaid Leave", used: 0, total: 15, color: "bg-muted-foreground" },
];

const leaveRequests = [
  {
    id: 1,
    employee: "John Smith",
    avatar: "JS",
    type: "Annual",
    startDate: "Jan 20, 2025",
    endDate: "Jan 24, 2025",
    days: 5,
    status: "pending",
    reason: "Family vacation",
    approvers: ["Manager", "HR"],
    currentApprover: 0,
  },
  {
    id: 2,
    employee: "Emma Wilson",
    avatar: "EW",
    type: "Sick",
    startDate: "Jan 18, 2025",
    endDate: "Jan 18, 2025",
    days: 1,
    status: "approved",
    reason: "Medical appointment",
    approvers: ["Manager", "HR"],
    currentApprover: 2,
  },
  {
    id: 3,
    employee: "Michael Brown",
    avatar: "MB",
    type: "Personal",
    startDate: "Jan 25, 2025",
    endDate: "Jan 27, 2025",
    days: 3,
    status: "pending",
    reason: "Personal matters",
    approvers: ["Manager", "HR"],
    currentApprover: 1,
  },
  {
    id: 4,
    employee: "Sarah Davis",
    avatar: "SD",
    type: "Annual",
    startDate: "Feb 1, 2025",
    endDate: "Feb 5, 2025",
    days: 5,
    status: "rejected",
    reason: "Vacation",
    approvers: ["Manager", "HR"],
    currentApprover: 0,
  },
];

const statusConfig = {
  pending: { label: "Pending", color: "bg-warning/10 text-warning", icon: Clock },
  approved: { label: "Approved", color: "bg-success/10 text-success", icon: CheckCircle },
  rejected: { label: "Rejected", color: "bg-destructive/10 text-destructive", icon: XCircle },
};

const Leave = () => {
  return (
    <MainLayout>
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8"
      >
        <div>
          <h1 className="text-2xl font-bold text-foreground">Leave Management</h1>
          <p className="text-muted-foreground mt-1">
            Track leave balances and manage requests
          </p>
        </div>
        <Button className="gradient-primary text-primary-foreground shadow-glow">
          <Plus className="w-4 h-4 mr-2" />
          Request Leave
        </Button>
      </motion.div>

      {/* Leave Balances */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8"
      >
        {leaveBalances.map((balance, index) => (
          <motion.div
            key={balance.type}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 + index * 0.05 }}
            className="bg-card rounded-xl p-4 shadow-card border border-border/50"
          >
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-medium text-muted-foreground">{balance.type}</p>
              <div className={cn("w-2 h-2 rounded-full", balance.color)} />
            </div>
            <div className="flex items-baseline gap-1 mb-2">
              <span className="text-2xl font-bold text-foreground">
                {balance.total - balance.used}
              </span>
              <span className="text-sm text-muted-foreground">/ {balance.total} days</span>
            </div>
            <Progress
              value={(balance.used / balance.total) * 100}
              className="h-2"
            />
            <p className="text-xs text-muted-foreground mt-2">
              {balance.used} days used
            </p>
          </motion.div>
        ))}
      </motion.div>

      {/* Leave Requests */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="bg-card rounded-xl shadow-card border border-border/50"
      >
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h3 className="font-semibold text-foreground">Leave Requests</h3>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm">
              <Filter className="w-4 h-4 mr-2" />
              Filter
            </Button>
            <Button variant="ghost" size="sm">
              <Calendar className="w-4 h-4 mr-2" />
              Calendar View
            </Button>
          </div>
        </div>

        <div className="divide-y divide-border">
          {leaveRequests.map((request, index) => {
            const status = statusConfig[request.status as keyof typeof statusConfig];
            const StatusIcon = status.icon;
            return (
              <motion.div
                key={request.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 + index * 0.05 }}
                className="p-4 hover:bg-muted/50 transition-colors cursor-pointer"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium text-primary">
                      {request.avatar}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-medium text-foreground">{request.employee}</h4>
                        <Badge variant="secondary">{request.type}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mb-2">
                        {request.startDate} - {request.endDate} ({request.days} days)
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Reason: {request.reason}
                      </p>
                      
                      {/* Approval Progress */}
                      <div className="flex items-center gap-2 mt-3">
                        {request.approvers.map((approver, i) => (
                          <div key={i} className="flex items-center gap-1">
                            <div
                              className={cn(
                                "w-6 h-6 rounded-full flex items-center justify-center text-xs",
                                i < request.currentApprover
                                  ? "bg-success text-success-foreground"
                                  : i === request.currentApprover && request.status === "pending"
                                  ? "bg-warning text-warning-foreground"
                                  : request.status === "rejected" && i === request.currentApprover
                                  ? "bg-destructive text-destructive-foreground"
                                  : "bg-muted text-muted-foreground"
                              )}
                            >
                              {i + 1}
                            </div>
                            <span className="text-xs text-muted-foreground">{approver}</span>
                            {i < request.approvers.length - 1 && (
                              <div className="w-4 h-0.5 bg-border mx-1" />
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <Badge className={cn("gap-1", status.color)}>
                      <StatusIcon className="w-3 h-3" />
                      {status.label}
                    </Badge>
                    {request.status === "pending" && (
                      <div className="flex gap-2">
                        <Button size="sm" variant="ghost" className="text-success hover:text-success">
                          Approve
                        </Button>
                        <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive">
                          Reject
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </motion.div>
    </MainLayout>
  );
};

export default Leave;
