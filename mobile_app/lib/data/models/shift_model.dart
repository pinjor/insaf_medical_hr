import 'package:json_annotation/json_annotation.dart';
import 'employee_model.dart';

part 'shift_model.g.dart';

@JsonSerializable()
class ShiftModel {
  final String id;
  @JsonKey(name: 'employee_id')
  final String employeeId;
  @JsonKey(name: 'shift_template_id')
  final String? shiftTemplateId;
  @JsonKey(name: 'shift_date')
  final String shiftDate;
  @JsonKey(name: 'start_time')
  final String startTime;
  @JsonKey(name: 'end_time')
  final String endTime;
  final String? color;
  @JsonKey(name: 'break_duration_minutes')
  final int? breakDurationMinutes;
  final String? notes;
  @JsonKey(name: 'template_name')
  final String? templateName;
  @JsonKey(name: 'employee_name')
  final String? employeeName;
  @JsonKey(name: 'created_at')
  final String? createdAt;
  @JsonKey(name: 'updated_at')
  final String? updatedAt;
  
  // Computed properties
  DateTime get date {
    try {
      return DateTime.parse(shiftDate);
    } catch (e) {
      return DateTime.now();
    }
  }
  
  bool get isAssigned => employeeId.isNotEmpty;
  
  ShiftTemplateModel? get shiftTemplate {
    if (shiftTemplateId == null) return null;
    return ShiftTemplateModel(
      id: shiftTemplateId!,
      name: templateName ?? 'Shift',
      startTime: startTime,
      endTime: endTime,
      color: color,
      breakDurationMinutes: breakDurationMinutes ?? 0,
      isActive: true,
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
  
  ShiftModel({
    required this.id,
    required this.employeeId,
    this.shiftTemplateId,
    required this.shiftDate,
    required this.startTime,
    required this.endTime,
    this.color,
    this.breakDurationMinutes,
    this.notes,
    this.templateName,
    this.employeeName,
    this.createdAt,
    this.updatedAt,
  });
  
  factory ShiftModel.fromJson(Map<String, dynamic> json) => _$ShiftModelFromJson(json);
  Map<String, dynamic> toJson() => _$ShiftModelToJson(this);
}

@JsonSerializable()
class ShiftTemplateModel {
  final String id;
  final String name;
  @JsonKey(name: 'start_time')
  final String startTime;
  @JsonKey(name: 'end_time')
  final String endTime;
  final String? color;
  @JsonKey(name: 'break_duration_minutes')
  final int breakDurationMinutes;
  @JsonKey(name: 'is_active')
  final bool isActive;
  
  ShiftTemplateModel({
    required this.id,
    required this.name,
    required this.startTime,
    required this.endTime,
    this.color,
    required this.breakDurationMinutes,
    required this.isActive,
  });
  
  factory ShiftTemplateModel.fromJson(Map<String, dynamic> json) => _$ShiftTemplateModelFromJson(json);
  Map<String, dynamic> toJson() => _$ShiftTemplateModelToJson(this);
}
