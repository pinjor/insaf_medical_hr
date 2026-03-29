import 'package:json_annotation/json_annotation.dart';

part 'expense_model.g.dart';

@JsonSerializable()
class ExpenseModel {
  final String id;
  @JsonKey(name: 'employee_id')
  final String employeeId;
  @JsonKey(name: 'category_id')
  final String categoryId;
  final String title;
  final String amount;
  
  // Get amount as double
  double get amountValue {
    try {
      return double.parse(amount);
    } catch (e) {
      return 0.0;
    }
  }
  
  // For compatibility with screens
  double get amountDouble => amountValue;
  @JsonKey(name: 'expense_date')
  final String expenseDate;
  final String? description;
  @JsonKey(name: 'receipt_urls')
  final List<String>? receiptUrls;
  final String status;
  @JsonKey(name: 'approver_id')
  final String? approverId;
  @JsonKey(name: 'rejection_reason')
  final String? rejectionReason;
  @JsonKey(name: 'employee_name')
  final String? employeeName;
  @JsonKey(name: 'employee_email')
  final String? employeeEmail;
  @JsonKey(name: 'category_name')
  final String? categoryName;
  @JsonKey(name: 'created_at')
  final String createdAt;
  @JsonKey(name: 'updated_at')
  final String updatedAt;
  
  // Computed property for category
  ExpenseCategoryModel? get category {
    if (categoryName == null) return null;
    return ExpenseCategoryModel(
      id: categoryId,
      name: categoryName!,
      requiresAttachment: false,
      isActive: true,
    );
  }
  
  ExpenseModel({
    required this.id,
    required this.employeeId,
    required this.categoryId,
    required this.title,
    required this.amount,
    required this.expenseDate,
    this.description,
    this.receiptUrls,
    required this.status,
    this.approverId,
    this.rejectionReason,
    this.employeeName,
    this.employeeEmail,
    this.categoryName,
    required this.createdAt,
    required this.updatedAt,
  });
  
  factory ExpenseModel.fromJson(Map<String, dynamic> json) => _$ExpenseModelFromJson(json);
  Map<String, dynamic> toJson() => _$ExpenseModelToJson(this);
}

@JsonSerializable()
class ExpenseCategoryModel {
  final String id;
  final String name;
  @JsonKey(name: 'budget_limit')
  final double? budgetLimit;
  @JsonKey(name: 'requires_attachment')
  final bool requiresAttachment;
  @JsonKey(name: 'is_active')
  final bool isActive;
  @JsonKey(name: 'created_at')
  final String? createdAt;
  
  ExpenseCategoryModel({
    required this.id,
    required this.name,
    this.budgetLimit,
    required this.requiresAttachment,
    required this.isActive,
    this.createdAt,
  });
  
  factory ExpenseCategoryModel.fromJson(Map<String, dynamic> json) => _$ExpenseCategoryModelFromJson(json);
  Map<String, dynamic> toJson() => _$ExpenseCategoryModelToJson(this);
}
