// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'leave_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LeaveRequestModel _$LeaveRequestModelFromJson(Map<String, dynamic> json) =>
    LeaveRequestModel(
      id: json['id'] as String,
      employeeId: json['employee_id'] as String,
      leaveTypeId: json['leave_type_id'] as String,
      startDate: json['start_date'] as String,
      endDate: json['end_date'] as String,
      isPartial: json['is_partial'] as bool,
      partialDates: (json['partial_dates'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
      reason: json['reason'] as String,
      supportingDocuments: (json['supporting_documents'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
      status: json['status'] as String,
      approvedBy: json['approved_by'] as String?,
      approvedAt: json['approved_at'] as String?,
      rejectionReason: json['rejection_reason'] as String?,
      employeeName: json['employee_name'] as String?,
      leaveTypeName: json['leave_type_name'] as String?,
      totalDays: (json['total_days'] as num?)?.toDouble(),
      createdAt: json['created_at'] as String,
      updatedAt: json['updated_at'] as String,
    );

Map<String, dynamic> _$LeaveRequestModelToJson(LeaveRequestModel instance) =>
    <String, dynamic>{
      'id': instance.id,
      'employee_id': instance.employeeId,
      'leave_type_id': instance.leaveTypeId,
      'start_date': instance.startDate,
      'end_date': instance.endDate,
      'is_partial': instance.isPartial,
      'partial_dates': instance.partialDates,
      'reason': instance.reason,
      'supporting_documents': instance.supportingDocuments,
      'status': instance.status,
      'approved_by': instance.approvedBy,
      'approved_at': instance.approvedAt,
      'rejection_reason': instance.rejectionReason,
      'employee_name': instance.employeeName,
      'leave_type_name': instance.leaveTypeName,
      'total_days': instance.totalDays,
      'created_at': instance.createdAt,
      'updated_at': instance.updatedAt,
    };

LeaveBalanceModel _$LeaveBalanceModelFromJson(Map<String, dynamic> json) =>
    LeaveBalanceModel(
      leaveTypeId: json['leave_type_id'] as String,
      leaveTypeName: json['leave_type_name'] as String,
      total: (json['total'] as num).toDouble(),
      used: (json['used'] as num).toDouble(),
      remaining: (json['remaining'] as num).toDouble(),
      pending: (json['pending'] as num).toDouble(),
    );

Map<String, dynamic> _$LeaveBalanceModelToJson(LeaveBalanceModel instance) =>
    <String, dynamic>{
      'leave_type_id': instance.leaveTypeId,
      'leave_type_name': instance.leaveTypeName,
      'total': instance.total,
      'used': instance.used,
      'remaining': instance.remaining,
      'pending': instance.pending,
    };

LeaveTypeModel _$LeaveTypeModelFromJson(Map<String, dynamic> json) =>
    LeaveTypeModel(
      id: json['id'] as String,
      name: json['name'] as String,
      maxDays: (json['max_days'] as num).toDouble(),
      carryForward: json['carry_forward'] as bool,
      maxCarryForward: (json['max_carry_forward'] as num?)?.toDouble(),
      active: json['active'] as bool,
    );

Map<String, dynamic> _$LeaveTypeModelToJson(LeaveTypeModel instance) =>
    <String, dynamic>{
      'id': instance.id,
      'name': instance.name,
      'max_days': instance.maxDays,
      'carry_forward': instance.carryForward,
      'max_carry_forward': instance.maxCarryForward,
      'active': instance.active,
    };
