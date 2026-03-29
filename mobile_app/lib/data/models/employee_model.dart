import 'package:json_annotation/json_annotation.dart';

part 'employee_model.g.dart';

@JsonSerializable()
class EmployeeModel {
  final String id;
  @JsonKey(name: 'user_id')
  final String? userId;
  @JsonKey(name: 'full_name')
  final String fullName;
  final String? email;
  final String? phone;
  final String? department;
  final String? designation;
  final String? position;
  @JsonKey(name: 'employee_code')
  final String? employeeCode;
  @JsonKey(name: 'date_of_joining')
  final String? dateOfJoining;
  @JsonKey(name: 'manager_id')
  final String? managerId;
  final String? status;
  @JsonKey(name: 'avatar_url')
  final String? avatarUrl;
  @JsonKey(name: 'created_at')
  final String? createdAt;
  @JsonKey(name: 'updated_at')
  final String? updatedAt;
  
  EmployeeModel({
    required this.id,
    this.userId,
    required this.fullName,
    this.email,
    this.phone,
    this.department,
    this.designation,
    this.position,
    this.employeeCode,
    this.dateOfJoining,
    this.managerId,
    this.status,
    this.avatarUrl,
    this.createdAt,
    this.updatedAt,
  });
  
  factory EmployeeModel.fromJson(Map<String, dynamic> json) => _$EmployeeModelFromJson(json);
  Map<String, dynamic> toJson() => _$EmployeeModelToJson(this);
}
