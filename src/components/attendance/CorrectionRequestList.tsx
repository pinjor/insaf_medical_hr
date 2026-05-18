import { motion } from "framer-motion";
import { Calendar, Clock, X, CheckCircle, XCircle, AlertCircle, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { useMyCorrectionRequests, useCancelCorrectionRequest } from "@/hooks/useAttendanceCorrections";
import { AttendanceCorrectionRequest } from "@/services/attendanceCorrections";
import { useConfirmDialog } from "@/hooks/useConfirmDialog";
import { useTranslation } from "react-i18next";

const statusConfig = (t: (k: string, o?: any) => string) => ({
  pending: { label: t("attendanceCorrections.statusPending"), color: "bg-warning/10 text-warning", icon: Clock },
  approved: { label: t("attendanceCorrections.statusApproved"), color: "bg-success/10 text-success", icon: CheckCircle },
  rejected: { label: t("attendanceCorrections.statusRejected"), color: "bg-destructive/10 text-destructive", icon: XCircle },
  cancelled: { label: t("attendanceCorrections.statusCancelled"), color: "bg-muted text-muted-foreground", icon: X },
});

export const CorrectionRequestList = () => {
  const { t } = useTranslation();
  const { data: requests = [], isLoading } = useMyCorrectionRequests();
  const cancelRequest = useCancelCorrectionRequest();
  const { confirm, Dialog: ConfirmDialog } = useConfirmDialog();

  const handleCancel = (request: AttendanceCorrectionRequest) => {
    if (request.status !== "pending") return;

    confirm(
      t("attendanceCorrections.cancelConfirm"),
      async () => {
        try {
          await cancelRequest.mutateAsync(request.id);
        } catch (error) {
          // Error handled by mutation
        }
      },
      {
        title: t("attendanceCorrections.cancelRequest"),
        confirmText: t("attendanceCorrections.cancelRequest"),
        cancelText: t("attendanceCorrections.keepRequest"),
        variant: "destructive",
      }
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  if (requests.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-br from-card via-card to-card/50 rounded-2xl shadow-2xl border-2 border-border/50 p-6 sm:p-12 text-center"
      >
        <Calendar className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
        <h3 className="text-lg font-semibold text-foreground mb-2">{t("attendanceCorrections.noRequests")}</h3>
        <p className="text-sm text-muted-foreground">
          {t("attendanceCorrections.noRequestsDesc")}
        </p>
      </motion.div>
    );
  }

  return (
    <>
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-gradient-to-br from-card via-card to-card/50 rounded-2xl shadow-2xl border-2 border-border/50 overflow-hidden"
    >
      <div className="p-4 sm:p-6 border-b border-border/50 bg-gradient-to-r from-primary/5 to-transparent">
        <h3 className="text-lg font-bold text-foreground">{t("attendanceCorrections.myRequests")}</h3>
        <p className="text-sm text-muted-foreground mt-1">
          {t("attendanceCorrections.requestsFound", { count: requests.length })}
        </p>
      </div>

      <div className="divide-y divide-border/50">
        {requests.map((request, index) => {
          const status = statusConfig(t)[request.status];
          const StatusIcon = status.icon;

          return (
            <motion.div
              key={request.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
              className="p-4 sm:p-6 hover:bg-muted/30 transition-colors"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="flex-1 min-w-0 space-y-3">
                  {/* Header */}
                  <div className="flex items-center gap-3 flex-wrap">
                    <Badge className={cn("gap-1", status.color)}>
                      <StatusIcon className="w-3 h-3" />
                      {status.label}
                    </Badge>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Calendar className="w-4 h-4" />
                      {format(new Date(request.request_date), "PPP")}
                    </div>
                  </div>

                  {/* Correction Details */}
                  {request.correction_type === "in_time" || request.correction_type === "out_time" ? (
                    <div className="flex items-center gap-2 text-sm flex-wrap min-w-0">
                      <span className="text-muted-foreground">
                        {t("attendanceCorrections.correctTimeLabel", {
                          type: request.correction_type === "in_time" ? t("attendanceCorrections.inTime") : t("attendanceCorrections.outTime"),
                        })}
                      </span>
                      <Badge variant="outline" className="border-primary text-primary font-mono max-w-full">
                        {request.corrected_time || t("common.na")}
                      </Badge>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-sm flex-wrap min-w-0">
                      <span className="text-muted-foreground">{t("attendanceCorrections.changeFrom")}</span>
                      <Badge variant="outline">{request.current_status}</Badge>
                      <span className="text-muted-foreground">{t("common.to")}:</span>
                      <Badge variant="outline" className="border-primary text-primary">
                        {request.requested_status}
                      </Badge>
                    </div>
                  )}

                  {/* Reason */}
                  <div>
                    <p className="text-sm font-medium text-foreground mb-1">{t("leaveRequestDialog.reason")}:</p>
                    <p className="text-sm text-muted-foreground break-words">{request.reason}</p>
                  </div>

                  {/* Supporting Notes */}
                  {request.supporting_notes && (
                    <div>
                      <p className="text-sm font-medium text-foreground mb-1">{t("attendanceCorrections.supportingNotes")}:</p>
                      <p className="text-sm text-muted-foreground break-words">{request.supporting_notes}</p>
                    </div>
                  )}

                  {/* Review Notes (if reviewed) */}
                  {request.review_notes && (
                    <div>
                      <p className="text-sm font-medium text-foreground mb-1">
                        {request.status === "approved" ? t("attendanceCorrections.approvalNotes") : t("attendanceCorrections.rejectionNotes")}
                      </p>
                      <p className="text-sm text-muted-foreground break-words">{request.review_notes}</p>
                    </div>
                  )}

                  {/* Timestamps */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-xs text-muted-foreground pt-2">
                    <div className="flex items-center gap-1 break-words">
                      <Clock className="w-3 h-3" />
                      {t("attendanceCorrections.submittedAt")}: {format(new Date(request.created_at), "PPp")}
                    </div>
                    {request.reviewed_at && (
                      <div className="flex items-center gap-1 break-words">
                        <Clock className="w-3 h-3" />
                        {t("attendanceCorrections.reviewedAt")}: {format(new Date(request.reviewed_at), "PPp")}
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                {request.status === "pending" && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleCancel(request)}
                    disabled={cancelRequest.isPending}
                    className="text-destructive hover:text-destructive hover:bg-destructive/10 w-full sm:w-auto"
                  >
                    {cancelRequest.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <X className="w-4 h-4 mr-1" />
                        {t("common.cancel")}
                      </>
                    )}
                  </Button>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
    <ConfirmDialog />
    </>
  );
};
