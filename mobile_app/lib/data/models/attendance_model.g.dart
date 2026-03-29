// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'attendance_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AttendanceModel _$AttendanceModelFromJson(Map<String, dynamic> json) =>
    AttendanceModel(
      id: json['id'] as String,
      employeeId: json['employee_id'] as String,
      shiftId: json['shift_id'] as String?,
      date: json['date'] as String,
      clockIn: json['clock_in'] as String?,
      clockOut: json['clock_out'] as String?,
      locationLatitude: (json['location_latitude'] as num?)?.toDouble(),
      locationLongitude: (json['location_longitude'] as num?)?.toDouble(),
      status: json['status'] as String,
      hoursWorked: (json['hours_worked'] as num?)?.toDouble(),
      notes: json['notes'] as String?,
      isAdjusted: json['is_adjusted'] as bool?,
      adjustedBy: json['adjusted_by'] as String?,
      adjustedAt: json['adjusted_at'] as String?,
      correctionRequestId: json['correction_request_id'] as String?,
      employeeName: json['employee_name'] as String?,
      employeeCode: json['employee_code'] as String?,
      department: json['department'] as String?,
      employeeEmail: json['employee_email'] as String?,
      shiftStartTime: json['shift_start_time'] as String?,
      shiftEndTime: json['shift_end_time'] as String?,
      createdAt: json['created_at'] as String,
      updatedAt: json['updated_at'] as String,
    );

Map<String, dynamic> _$AttendanceModelToJson(AttendanceModel instance) =>
    <String, dynamic>{
      'id': instance.id,
      'employee_id': instance.employeeId,
      'shift_id': instance.shiftId,
      'date': instance.date,
      'clock_in': instance.clockIn,
      'clock_out': instance.clockOut,
      'location_latitude': instance.locationLatitude,
      'location_longitude': instance.locationLongitude,
      'status': instance.status,
      'hours_worked': instance.hoursWorked,
      'notes': instance.notes,
      'is_adjusted': instance.isAdjusted,
      'adjusted_by': instance.adjustedBy,
      'adjusted_at': instance.adjustedAt,
      'correction_request_id': instance.correctionRequestId,
      'employee_name': instance.employeeName,
      'employee_code': instance.employeeCode,
      'department': instance.department,
      'employee_email': instance.employeeEmail,
      'shift_start_time': instance.shiftStartTime,
      'shift_end_time': instance.shiftEndTime,
      'created_at': instance.createdAt,
      'updated_at': instance.updatedAt,
    };
