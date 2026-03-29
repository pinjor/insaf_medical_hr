// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'shift_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ShiftModel _$ShiftModelFromJson(Map<String, dynamic> json) => ShiftModel(
      id: json['id'] as String,
      employeeId: json['employee_id'] as String,
      shiftTemplateId: json['shift_template_id'] as String?,
      shiftDate: json['shift_date'] as String,
      startTime: json['start_time'] as String,
      endTime: json['end_time'] as String,
      color: json['color'] as String?,
      breakDurationMinutes: (json['break_duration_minutes'] as num?)?.toInt(),
      notes: json['notes'] as String?,
      templateName: json['template_name'] as String?,
      employeeName: json['employee_name'] as String?,
      createdAt: json['created_at'] as String?,
      updatedAt: json['updated_at'] as String?,
    );

Map<String, dynamic> _$ShiftModelToJson(ShiftModel instance) =>
    <String, dynamic>{
      'id': instance.id,
      'employee_id': instance.employeeId,
      'shift_template_id': instance.shiftTemplateId,
      'shift_date': instance.shiftDate,
      'start_time': instance.startTime,
      'end_time': instance.endTime,
      'color': instance.color,
      'break_duration_minutes': instance.breakDurationMinutes,
      'notes': instance.notes,
      'template_name': instance.templateName,
      'employee_name': instance.employeeName,
      'created_at': instance.createdAt,
      'updated_at': instance.updatedAt,
    };

ShiftTemplateModel _$ShiftTemplateModelFromJson(Map<String, dynamic> json) =>
    ShiftTemplateModel(
      id: json['id'] as String,
      name: json['name'] as String,
      startTime: json['start_time'] as String,
      endTime: json['end_time'] as String,
      color: json['color'] as String?,
      breakDurationMinutes: (json['break_duration_minutes'] as num).toInt(),
      isActive: json['is_active'] as bool,
    );

Map<String, dynamic> _$ShiftTemplateModelToJson(ShiftTemplateModel instance) =>
    <String, dynamic>{
      'id': instance.id,
      'name': instance.name,
      'start_time': instance.startTime,
      'end_time': instance.endTime,
      'color': instance.color,
      'break_duration_minutes': instance.breakDurationMinutes,
      'is_active': instance.isActive,
    };
