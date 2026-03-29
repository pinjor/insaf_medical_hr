import 'package:json_annotation/json_annotation.dart';

part 'report_model.g.dart';

@JsonSerializable()
class AttendanceReportModel {
  final String month;
  final int present;
  final int absent;
  final int late;
  final int leave;
  final int total;
  
  AttendanceReportModel({
    required this.month,
    required this.present,
    required this.absent,
    required this.late,
    required this.leave,
    required this.total,
  });
  
  factory AttendanceReportModel.fromJson(Map<String, dynamic> json) => _$AttendanceReportModelFromJson(json);
  Map<String, dynamic> toJson() => _$AttendanceReportModelToJson(this);
}

@JsonSerializable()
class ExpenseReportModel {
  final String month;
  @JsonKey(name: 'total_approved')
  final double totalApproved;
  @JsonKey(name: 'total_pending')
  final double totalPending;
  @JsonKey(name: 'total_rejected')
  final double totalRejected;
  
  ExpenseReportModel({
    required this.month,
    required this.totalApproved,
    required this.totalPending,
    required this.totalRejected,
  });
  
  factory ExpenseReportModel.fromJson(Map<String, dynamic> json) => _$ExpenseReportModelFromJson(json);
  Map<String, dynamic> toJson() => _$ExpenseReportModelToJson(this);
}

@JsonSerializable()
class LeaveReportModel {
  final String month;
  @JsonKey(name: 'total_requests')
  final int totalRequests;
  @JsonKey(name: 'approved_requests')
  final int approvedRequests;
  @JsonKey(name: 'rejected_requests')
  final int rejectedRequests;
  @JsonKey(name: 'total_days')
  final int totalDays;
  
  LeaveReportModel({
    required this.month,
    required this.totalRequests,
    required this.approvedRequests,
    required this.rejectedRequests,
    required this.totalDays,
  });
  
  factory LeaveReportModel.fromJson(Map<String, dynamic> json) => _$LeaveReportModelFromJson(json);
  Map<String, dynamic> toJson() => _$LeaveReportModelToJson(this);
}

@JsonSerializable()
class OverviewReportModel {
  @JsonKey(name: 'total_employees')
  final int totalEmployees;
  @JsonKey(name: 'present_today')
  final int presentToday;
  @JsonKey(name: 'on_leave_today')
  final int onLeaveToday;
  @JsonKey(name: 'pending_expenses')
  final double pendingExpenses;
  @JsonKey(name: 'pending_leave_requests')
  final int pendingLeaveRequests;
  
  OverviewReportModel({
    required this.totalEmployees,
    required this.presentToday,
    required this.onLeaveToday,
    required this.pendingExpenses,
    required this.pendingLeaveRequests,
  });
  
  factory OverviewReportModel.fromJson(Map<String, dynamic> json) => _$OverviewReportModelFromJson(json);
  Map<String, dynamic> toJson() => _$OverviewReportModelToJson(this);
}
