import 'package:json_annotation/json_annotation.dart';
import 'employee_model.dart';

part 'leave_model.g.dart';

@JsonSerializable()
class LeaveRequestModel {
  final String id;
  @JsonKey(name: 'employee_id')
  final String employeeId;
  @JsonKey(name: 'leave_type_id')
  final String leaveTypeId;
  @JsonKey(name: 'start_date')
  final String startDate;
  @JsonKey(name: 'end_date')
  final String endDate;
  @JsonKey(name: 'is_partial')
  final bool isPartial;
  @JsonKey(name: 'partial_dates')
  final List<String>? partialDates;
  final String reason;
  @JsonKey(name: 'supporting_documents')
  final List<String>? supportingDocuments;
  final String status;
  @JsonKey(name: 'approved_by')
  final String? approvedBy;
  @JsonKey(name: 'approved_at')
  final String? approvedAt;
  @JsonKey(name: 'rejection_reason')
  final String? rejectionReason;
  @JsonKey(name: 'employee_name')
  final String? employeeName;
  @JsonKey(name: 'leave_type_name')
  final String? leaveTypeName;
  @JsonKey(name: 'total_days')
  final double? totalDays;
  @JsonKey(name: 'created_at')
  final String createdAt;
  @JsonKey(name: 'updated_at')
  final String updatedAt;
  
  // Computed properties
  LeaveTypeModel? get leaveType {
    if (leaveTypeName == null) return null;
    return LeaveTypeModel(
      id: leaveTypeId,
      name: leaveTypeName!,
      maxDays: 0,
      carryForward: false,
      active: true,
    );
  }
  
  EmployeeModel? get employee {
    if (employeeName == null) return null;
    return EmployeeModel(
      id: employeeId,
      fullName: employeeName!,
      email: null,
    );
  }
  
  LeaveRequestModel({
    required this.id,
    required this.employeeId,
    required this.leaveTypeId,
    required this.startDate,
    required this.endDate,
    required this.isPartial,
    this.partialDates,
    required this.reason,
    this.supportingDocuments,
    required this.status,
    this.approvedBy,
    this.approvedAt,
    this.rejectionReason,
    this.employeeName,
    this.leaveTypeName,
    this.totalDays,
    required this.createdAt,
    required this.updatedAt,
  });
  
  factory LeaveRequestModel.fromJson(Map<String, dynamic> json) => _$LeaveRequestModelFromJson(json);
  Map<String, dynamic> toJson() => _$LeaveRequestModelToJson(this);
}

@JsonSerializable()
class LeaveBalanceModel {
  @JsonKey(name: 'leave_type_id')
  final String leaveTypeId;
  @JsonKey(name: 'leave_type_name')
  final String leaveTypeName;
  final double total;
  final double used;
  final double remaining;
  @JsonKey(name: 'pending')
  final double pending;
  
  // Computed properties
  double get totalDays => total;
  double get remainingDays => remaining;
  
  LeaveTypeModel? get leaveType {
    return LeaveTypeModel(
      id: leaveTypeId,
      name: leaveTypeName,
      maxDays: total,
      carryForward: false,
      active: true,
    );
  }
  
  LeaveBalanceModel({
    required this.leaveTypeId,
    required this.leaveTypeName,
    required this.total,
    required this.used,
    required this.remaining,
    required this.pending,
  });
  
  factory LeaveBalanceModel.fromJson(Map<String, dynamic> json) => _$LeaveBalanceModelFromJson(json);
  Map<String, dynamic> toJson() => _$LeaveBalanceModelToJson(this);
}

@JsonSerializable()
class LeaveTypeModel {
  final String id;
  final String name;
  @JsonKey(name: 'max_days')
  final double maxDays;
  @JsonKey(name: 'carry_forward')
  final bool carryForward;
  @JsonKey(name: 'max_carry_forward')
  final double? maxCarryForward;
  final bool active;
  
  LeaveTypeModel({
    required this.id,
    required this.name,
    required this.maxDays,
    required this.carryForward,
    this.maxCarryForward,
    required this.active,
  });
  
  factory LeaveTypeModel.fromJson(Map<String, dynamic> json) => _$LeaveTypeModelFromJson(json);
  Map<String, dynamic> toJson() => _$LeaveTypeModelToJson(this);
}
