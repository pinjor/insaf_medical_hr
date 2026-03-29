// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'expense_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ExpenseModel _$ExpenseModelFromJson(Map<String, dynamic> json) => ExpenseModel(
      id: json['id'] as String,
      employeeId: json['employee_id'] as String,
      categoryId: json['category_id'] as String,
      title: json['title'] as String,
      amount: json['amount'] as String,
      expenseDate: json['expense_date'] as String,
      description: json['description'] as String?,
      receiptUrls: (json['receipt_urls'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
      status: json['status'] as String,
      approverId: json['approver_id'] as String?,
      rejectionReason: json['rejection_reason'] as String?,
      employeeName: json['employee_name'] as String?,
      employeeEmail: json['employee_email'] as String?,
      categoryName: json['category_name'] as String?,
      createdAt: json['created_at'] as String,
      updatedAt: json['updated_at'] as String,
    );

Map<String, dynamic> _$ExpenseModelToJson(ExpenseModel instance) =>
    <String, dynamic>{
      'id': instance.id,
      'employee_id': instance.employeeId,
      'category_id': instance.categoryId,
      'title': instance.title,
      'amount': instance.amount,
      'expense_date': instance.expenseDate,
      'description': instance.description,
      'receipt_urls': instance.receiptUrls,
      'status': instance.status,
      'approver_id': instance.approverId,
      'rejection_reason': instance.rejectionReason,
      'employee_name': instance.employeeName,
      'employee_email': instance.employeeEmail,
      'category_name': instance.categoryName,
      'created_at': instance.createdAt,
      'updated_at': instance.updatedAt,
    };

ExpenseCategoryModel _$ExpenseCategoryModelFromJson(
        Map<String, dynamic> json) =>
    ExpenseCategoryModel(
      id: json['id'] as String,
      name: json['name'] as String,
      budgetLimit: (json['budget_limit'] as num?)?.toDouble(),
      requiresAttachment: json['requires_attachment'] as bool,
      isActive: json['is_active'] as bool,
      createdAt: json['created_at'] as String?,
    );

Map<String, dynamic> _$ExpenseCategoryModelToJson(
        ExpenseCategoryModel instance) =>
    <String, dynamic>{
      'id': instance.id,
      'name': instance.name,
      'budget_limit': instance.budgetLimit,
      'requires_attachment': instance.requiresAttachment,
      'is_active': instance.isActive,
      'created_at': instance.createdAt,
    };
