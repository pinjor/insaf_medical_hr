import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/models/expense_model.dart';
import '../../data/repositories/expense_repository.dart';
import 'employee_provider.dart';

final expenseRepositoryProvider = Provider<ExpenseRepository>((ref) => ExpenseRepository());

final expensesProvider = FutureProvider.family<List<ExpenseModel>, Map<String, String?>>((ref, params) async {
  final repository = ref.read(expenseRepositoryProvider);
  return await repository.getExpenses(
    employeeId: params['employeeId'],
    status: params['status'],
  );
});

final expenseCategoriesProvider = FutureProvider<List<ExpenseCategoryModel>>((ref) async {
  final repository = ref.read(expenseRepositoryProvider);
  return await repository.getExpenseCategories();
});

final myExpensesProvider = FutureProvider<List<ExpenseModel>>((ref) async {
  final repository = ref.read(expenseRepositoryProvider);
  final currentEmployee = await ref.read(currentEmployeeProvider.future);
  if (currentEmployee != null) {
    return await repository.getExpenses(employeeId: currentEmployee.id);
  }
  return [];
});
