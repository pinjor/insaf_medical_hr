// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'report_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AttendanceReportModel _$AttendanceReportModelFromJson(
        Map<String, dynamic> json) =>
    AttendanceReportModel(
      month: json['month'] as String,
      present: (json['present'] as num).toInt(),
      absent: (json['absent'] as num).toInt(),
      late: (json['late'] as num).toInt(),
      leave: (json['leave'] as num).toInt(),
      total: (json['total'] as num).toInt(),
    );

Map<String, dynamic> _$AttendanceReportModelToJson(
        AttendanceReportModel instance) =>
    <String, dynamic>{
      'month': instance.month,
      'present': instance.present,
      'absent': instance.absent,
      'late': instance.late,
      'leave': instance.leave,
      'total': instance.total,
    };

ExpenseReportModel _$ExpenseReportModelFromJson(Map<String, dynamic> json) =>
    ExpenseReportModel(
      month: json['month'] as String,
      totalApproved: (json['total_approved'] as num).toDouble(),
      totalPending: (json['total_pending'] as num).toDouble(),
      totalRejected: (json['total_rejected'] as num).toDouble(),
    );

Map<String, dynamic> _$ExpenseReportModelToJson(ExpenseReportModel instance) =>
    <String, dynamic>{
      'month': instance.month,
      'total_approved': instance.totalApproved,
      'total_pending': instance.totalPending,
      'total_rejected': instance.totalRejected,
    };

LeaveReportModel _$LeaveReportModelFromJson(Map<String, dynamic> json) =>
    LeaveReportModel(
      month: json['month'] as String,
      totalRequests: (json['total_requests'] as num).toInt(),
      approvedRequests: (json['approved_requests'] as num).toInt(),
      rejectedRequests: (json['rejected_requests'] as num).toInt(),
      totalDays: (json['total_days'] as num).toInt(),
    );

Map<String, dynamic> _$LeaveReportModelToJson(LeaveReportModel instance) =>
    <String, dynamic>{
      'month': instance.month,
      'total_requests': instance.totalRequests,
      'approved_requests': instance.approvedRequests,
      'rejected_requests': instance.rejectedRequests,
      'total_days': instance.totalDays,
    };

OverviewReportModel _$OverviewReportModelFromJson(Map<String, dynamic> json) =>
    OverviewReportModel(
      totalEmployees: (json['total_employees'] as num).toInt(),
      presentToday: (json['present_today'] as num).toInt(),
      onLeaveToday: (json['on_leave_today'] as num).toInt(),
      pendingExpenses: (json['pending_expenses'] as num).toDouble(),
      pendingLeaveRequests: (json['pending_leave_requests'] as num).toInt(),
    );

Map<String, dynamic> _$OverviewReportModelToJson(
        OverviewReportModel instance) =>
    <String, dynamic>{
      'total_employees': instance.totalEmployees,
      'present_today': instance.presentToday,
      'on_leave_today': instance.onLeaveToday,
      'pending_expenses': instance.pendingExpenses,
      'pending_leave_requests': instance.pendingLeaveRequests,
    };
