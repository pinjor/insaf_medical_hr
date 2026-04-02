import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Calendar, Clock, User, CheckCircle, XCircle, Loader2, AlertCircle, ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import {
  usePendingCorrectionRequests,
  useApproveCorrectionRequest,
  useRejectCorrectionRequest,
} from "@/hooks/useAttendanceCorrections";
import { AttendanceCorrectionRequest } from "@/services/attendanceCorrections";
import { useConfirmDialog } from "@/hooks/useConfirmDialog";
import { useTranslation } from "react-i18next";

const statusConfig = (t: (k: string, o?: any) => string) => ({
  pending: { label: t("attendanceCorrections.statusPending"), color: "bg-warning/10 text-warning", icon: Clock },
  approved: { label: t("attendanceCorrections.statusApproved"), color: "bg-success/10 text-success", icon: CheckCircle },
  rejected: { label: t("attendanceCorrections.statusRejected"), color: "bg-destructive/10 text-destructive", icon: XCircle },
});

export const PendingCorrectionsPanel = () => {
  const { t } = useTranslation();
  const { data: requests = [], isLoading } = usePendingCorrectionRequests();
  const approveRequest = useApproveCorrectionRequest();
  const rejectRequest = useRejectCorrectionRequest();
  const confirm = useConfirmDialog();

  const [selectedRequest, setSelectedRequest] = useState<AttendanceCorrectionRequest | null>(null);
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [reviewNotes, setReviewNotes] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const totalPages = Math.max(1, Math.ceil(requests.length / itemsPerPage));
  const paginatedRequests = requests.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  useEffect(() => {
    setCurrentPage(1);
  }, [itemsPerPage]);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const handleApprove = (request: AttendanceCorrectionRequest) => {
    setSelectedRequest(request);
    setReviewNotes("");
    setApproveDialogOpen(true);
  };

  const handleReject = (request: AttendanceCorrectionRequest) => {
    setSelectedRequest(request);
    setReviewNotes("");
    setRejectDialogOpen(true);
  };

  const confirmApprove = async () => {
    if (!selectedRequest) return;

    try {
      await approveRequest.mutateAsync({
        id: selectedRequest.id,
        data: reviewNotes ? { review_notes: reviewNotes } : undefined,
      });
      setApproveDialogOpen(false);
      setSelectedRequest(null);
      setReviewNotes("");
    } catch (error) {
      // Error handled by mutation
    }
  };

  const confirmReject = async () => {
    if (!selectedRequest) return;

    if (!reviewNotes.trim()) {
      return; // Validation handled in dialog
    }

    try {
      await rejectRequest.mutateAsync({
        id: selectedRequest.id,
        data: { review_notes: reviewNotes },
      });
      setRejectDialogOpen(false);
      setSelectedRequest(null);
      setReviewNotes("");
    } catch (error) {
      // Error handled by mutation
    }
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
        <CheckCircle className="w-12 h-12 mx-auto text-success mb-4" />
        <h3 className="text-lg font-semibold text-foreground mb-2">{t("attendanceCorrections.noPending")}</h3>
        <p className="text-sm text-muted-foreground">
          {t("attendanceCorrections.noPendingDesc")}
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
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold text-foreground">{t("attendanceCorrections.pendingRequests")}</h3>
              <p className="text-sm text-muted-foreground mt-1">
                {t("attendanceCorrections.awaitingReview", { count: requests.length })}
              </p>
            </div>
            <Badge className="bg-warning/10 text-warning border-warning/20">
              <Clock className="w-3 h-3 mr-1" />
              {t("attendanceCorrections.pendingCount", { count: requests.length })}
            </Badge>
          </div>
        </div>

        <div className="divide-y divide-border/50">
          {paginatedRequests.map((request, index) => {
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
                <div className="space-y-4">
                  {/* Header */}
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-center gap-3 flex-wrap">
                        <div className="flex items-center gap-2 min-w-0">
                          <User className="w-4 h-4 text-muted-foreground" />
                          <span className="font-semibold text-foreground break-words">
                            {request.employee_name || t("leavePage.unknownEmployee")}
                          </span>
                          {request.employee_code && (
                            <span className="text-sm text-muted-foreground">
                              ({request.employee_code})
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground min-w-0">
                          <Calendar className="w-4 h-4" />
                          {format(new Date(request.request_date), "PPP")}
                        </div>
                      </div>

                      {/* Correction Details */}
                      {request.correction_type === "in_time" || request.correction_type === "out_time" ? (
                        <div className="flex items-center gap-2 text-sm flex-wrap">
                          <span className="text-muted-foreground">
                            {t("attendanceCorrections.correctTimeLabel", {
                              type: request.correction_type === "in_time" ? t("attendanceCorrections.inTime") : t("attendanceCorrections.outTime"),
                            })}
                          </span>
                          <Badge variant="outline" className="border-primary text-primary font-mono">
                            {request.corrected_time || t("common.na")}
                          </Badge>
                          {request.correction_type === "in_time" && request.attendance_id && (
                            <span className="text-xs text-muted-foreground">
                              ({t("attendanceCorrections.current")}: {request.current_status})
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-sm flex-wrap">
                          <span className="text-muted-foreground">{t("attendanceCorrections.changeFrom")}</span>
                          <Badge variant="outline">{request.current_status}</Badge>
                          <span className="text-muted-foreground">{t("common.to")}:</span>
                          <Badge variant="outline" className="border-primary text-primary">
                            {request.requested_status}
                          </Badge>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Reason */}
                  <div>
                    <p className="text-sm font-medium text-foreground mb-1">{t("leaveRequestDialog.reason")}:</p>
                    <p className="text-sm text-muted-foreground bg-muted/50 p-3 rounded-lg break-words">
                      {request.reason}
                    </p>
                  </div>

                  {/* Supporting Notes */}
                  {request.supporting_notes && (
                    <div>
                      <p className="text-sm font-medium text-foreground mb-1">{t("attendanceCorrections.supportingNotes")}:</p>
                      <p className="text-sm text-muted-foreground bg-muted/50 p-3 rounded-lg break-words">
                        {request.supporting_notes}
                      </p>
                    </div>
                  )}

                  {/* Timestamp */}
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="w-3 h-3" />
                    {t("attendanceCorrections.submittedAt")}: {format(new Date(request.created_at), "PPp")}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                    <Button
                      size="sm"
                      className="bg-success/10 text-success hover:bg-success/20 border-success/20 w-full sm:w-auto"
                      onClick={() => handleApprove(request)}
                      disabled={approveRequest.isPending || rejectRequest.isPending}
                    >
                      <CheckCircle className="w-4 h-4 mr-1" />
                      {t("common.approve")}
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      className="w-full sm:w-auto"
                      onClick={() => handleReject(request)}
                      disabled={approveRequest.isPending || rejectRequest.isPending}
                    >
                      <XCircle className="w-4 h-4 mr-1" />
                      {t("leavePage.reject")}
                    </Button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
        {requests.length > 0 && (
          <div className="p-4 sm:p-6 border-t border-border/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="text-sm text-muted-foreground">
              {t("common.showing")} <span className="font-semibold text-foreground">{(currentPage - 1) * itemsPerPage + 1}</span> {t("common.to")}{" "}
              <span className="font-semibold text-foreground">{Math.min(currentPage * itemsPerPage, requests.length)}</span> {t("common.of")}{" "}
              <span className="font-semibold text-foreground">{requests.length}</span>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={String(itemsPerPage)}
                onChange={(e) => {
                  setItemsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="h-9 rounded-md border bg-background px-2 text-sm"
              >
                <option value="5">{t("common.perPage", { n: 5 })}</option>
                <option value="10">{t("common.perPage", { n: 10 })}</option>
                <option value="20">{t("common.perPage", { n: 20 })}</option>
                <option value="50">{t("common.perPage", { n: 50 })}</option>
              </select>
              <Button variant="outline" size="sm" onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={currentPage === 1}>
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-sm min-w-[70px] text-center text-muted-foreground">{currentPage}/{totalPages}</span>
              <Button variant="outline" size="sm" onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </motion.div>

      {/* Approve Dialog */}
      <Dialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
        <DialogContent className="w-[95vw] sm:max-w-[560px] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle>{t("attendanceCorrections.approveRequestTitle")}</DialogTitle>
            <DialogDescription className="break-words">
              Approve the attendance correction request for {selectedRequest?.employee_name} on{" "}
              {selectedRequest && format(new Date(selectedRequest.request_date), "PPP")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="approve-notes">{t("attendanceCorrections.approvalNotesOptional")}</Label>
              <Textarea
                id="approve-notes"
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder={t("attendanceCorrections.approvalNotesPlaceholder")}
                className="min-h-[100px]"
              />
            </div>
            <div className="bg-muted/50 p-3 rounded-lg space-y-2 text-sm">
              <p className="font-medium">{t("common.details")}:</p>
              {selectedRequest?.correction_type === "in_time" || selectedRequest?.correction_type === "out_time" ? (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-muted-foreground">
                    {t("attendanceCorrections.correctTimeLabel", {
                      type: selectedRequest.correction_type === "in_time" ? t("attendanceCorrections.inTime") : t("attendanceCorrections.outTime"),
                    })}
                  </span>
                  <Badge variant="outline" className="border-primary text-primary font-mono">
                    {selectedRequest.corrected_time || t("common.na")}
                  </Badge>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-muted-foreground">{t("attendancePage.from")}:</span>
                  <Badge variant="outline">
                    {selectedRequest?.current_status}
                  </Badge>
                  <span className="text-muted-foreground">{t("attendancePage.to")}:</span>
                  <Badge variant="outline" className="border-primary text-primary">
                    {selectedRequest?.requested_status}
                  </Badge>
                </div>
              )}
              <p className="text-muted-foreground mt-2 break-words">{selectedRequest?.reason}</p>
            </div>
          </div>
          <DialogFooter className="flex-col-reverse sm:flex-row gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setApproveDialogOpen(false);
                setReviewNotes("");
              }}
              disabled={approveRequest.isPending}
            >
              {t("common.cancel")}
            </Button>
            <Button
              className="bg-success/10 text-success hover:bg-success/20 border-success/20"
              onClick={confirmApprove}
              disabled={approveRequest.isPending}
            >
              {approveRequest.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {t("attendanceCorrections.approving")}
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4 mr-2" />
                  {t("attendanceCorrections.approveRequest")}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent className="w-[95vw] sm:max-w-[560px] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle>{t("attendanceCorrections.rejectRequestTitle")}</DialogTitle>
            <DialogDescription className="break-words">
              Reject the attendance correction request for {selectedRequest?.employee_name} on{" "}
              {selectedRequest && format(new Date(selectedRequest.request_date), "PPP")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="reject-notes">
                {t("attendanceCorrections.rejectionReason")} <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="reject-notes"
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder={t("attendanceCorrections.rejectionReasonPlaceholder")}
                className="min-h-[100px]"
                required
              />
              {!reviewNotes.trim() && (
                <p className="text-sm text-destructive flex items-center gap-1">
                  <AlertCircle className="w-4 h-4" />
                  {t("attendanceCorrections.rejectionReasonRequired")}
                </p>
              )}
            </div>
            <div className="bg-muted/50 p-3 rounded-lg space-y-2 text-sm">
              <p className="font-medium">{t("common.details")}:</p>
              {selectedRequest?.correction_type === "in_time" || selectedRequest?.correction_type === "out_time" ? (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-muted-foreground">
                    {t("attendanceCorrections.correctTimeLabel", {
                      type: selectedRequest.correction_type === "in_time" ? t("attendanceCorrections.inTime") : t("attendanceCorrections.outTime"),
                    })}
                  </span>
                  <Badge variant="outline" className="border-primary text-primary font-mono">
                    {selectedRequest.corrected_time || t("common.na")}
                  </Badge>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-muted-foreground">{t("attendancePage.from")}:</span>
                  <Badge variant="outline">
                    {selectedRequest?.current_status}
                  </Badge>
                  <span className="text-muted-foreground">{t("attendancePage.to")}:</span>
                  <Badge variant="outline" className="border-primary text-primary">
                    {selectedRequest?.requested_status}
                  </Badge>
                </div>
              )}
              <p className="text-muted-foreground mt-2 break-words">{selectedRequest?.reason}</p>
            </div>
          </div>
          <DialogFooter className="flex-col-reverse sm:flex-row gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setRejectDialogOpen(false);
                setReviewNotes("");
              }}
              disabled={rejectRequest.isPending}
            >
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={confirmReject}
              disabled={rejectRequest.isPending || !reviewNotes.trim()}
            >
              {rejectRequest.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {t("attendanceCorrections.rejecting")}
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 mr-2" />
                  {t("attendanceCorrections.rejectRequest")}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
