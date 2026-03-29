import 'package:json_annotation/json_annotation.dart';

part 'attendance_model.g.dart';

@JsonSerializable()
class AttendanceModel {
  final String id;
  @JsonKey(name: 'employee_id')
  final String employeeId;
  @JsonKey(name: 'shift_id')
  final String? shiftId;
  final String date;
  @JsonKey(name: 'clock_in')
  final String? clockIn;
  @JsonKey(name: 'clock_out')
  final String? clockOut;
  @JsonKey(name: 'location_latitude')
  final double? locationLatitude;
  @JsonKey(name: 'location_longitude')
  final double? locationLongitude;
  final String status;
  @JsonKey(name: 'hours_worked')
  final double? hoursWorked;
  final String? notes;
  @JsonKey(name: 'is_adjusted')
  final bool? isAdjusted;
  @JsonKey(name: 'adjusted_by')
  final String? adjustedBy;
  @JsonKey(name: 'adjusted_at')
  final String? adjustedAt;
  @JsonKey(name: 'correction_request_id')
  final String? correctionRequestId;
  @JsonKey(name: 'employee_name')
  final String? employeeName;
  @JsonKey(name: 'employee_code')
  final String? employeeCode;
  @JsonKey(name: 'department')
  final String? department;
  @JsonKey(name: 'employee_email')
  final String? employeeEmail;
  @JsonKey(name: 'shift_start_time')
  final String? shiftStartTime;
  @JsonKey(name: 'shift_end_time')
  final String? shiftEndTime;
  @JsonKey(name: 'created_at')
  final String createdAt;
  @JsonKey(name: 'updated_at')
  final String updatedAt;
  
  AttendanceModel({
    required this.id,
    required this.employeeId,
    this.shiftId,
    required this.date,
    this.clockIn,
    this.clockOut,
    this.locationLatitude,
    this.locationLongitude,
    required this.status,
    this.hoursWorked,
    this.notes,
    this.isAdjusted,
    this.adjustedBy,
    this.adjustedAt,
    this.correctionRequestId,
    this.employeeName,
    this.employeeCode,
    this.department,
    this.employeeEmail,
    this.shiftStartTime,
    this.shiftEndTime,
    required this.createdAt,
    required this.updatedAt,
  });
  
  factory AttendanceModel.fromJson(Map<String, dynamic> json) => _$AttendanceModelFromJson(json);
  Map<String, dynamic> toJson() => _$AttendanceModelToJson(this);
}
