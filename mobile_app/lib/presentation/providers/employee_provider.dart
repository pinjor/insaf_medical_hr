import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/models/employee_model.dart';
import '../../data/repositories/employee_repository.dart';
import 'auth_provider.dart';

final employeeRepositoryProvider = Provider<EmployeeRepository>((ref) => EmployeeRepository());

final employeesProvider = FutureProvider<List<EmployeeModel>>((ref) async {
  final repository = ref.read(employeeRepositoryProvider);
  return await repository.getEmployees();
});

final currentEmployeeProvider = FutureProvider<EmployeeModel?>((ref) async {
  final repository = ref.read(employeeRepositoryProvider);
  final authState = ref.watch(authStateProvider);
  if (authState.user?.id != null) {
    return await repository.getEmployeeByUserId(authState.user!.id);
  }
  return null;
});

final employeeByIdProvider = FutureProvider.family<EmployeeModel?, String>((ref, id) async {
  final repository = ref.read(employeeRepositoryProvider);
  return await repository.getEmployeeById(id);
});
