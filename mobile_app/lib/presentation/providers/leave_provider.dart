import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/models/leave_model.dart';
import '../../data/repositories/leave_repository.dart';
import 'employee_provider.dart';

final leaveRepositoryProvider = Provider<LeaveRepository>((ref) => LeaveRepository());

final leaveBalanceProvider = FutureProvider<List<LeaveBalanceModel>>((ref) async {
  final repository = ref.read(leaveRepositoryProvider);
  
  // Watch current employee
  final currentEmployeeAsync = ref.watch(currentEmployeeProvider);
  
  // Wait for employee to load
  if (currentEmployeeAsync.isLoading) {
    return <LeaveBalanceModel>[];
  }
  
  // Try to get employee-specific balance first
  if (currentEmployeeAsync.hasValue) {
    final employee = currentEmployeeAsync.value;
    if (employee?.id != null) {
      try {
        final balance = await repository.getLeaveBalanceByEmployee(employee!.id);
        if (balance.isNotEmpty) {
          return balance;
        }
      } catch (e) {
        print('Error fetching leave balance by employee: $e');
        // Fall through to general endpoint
      }
    }
  }
  
  // Fallback to general endpoint
  try {
    return await repository.getLeaveBalance();
  } catch (e) {
    print('Error fetching general leave balance: $e');
    return <LeaveBalanceModel>[];
  }
});

final leaveRequestsProvider = FutureProvider.family<List<LeaveRequestModel>, String?>((ref, status) async {
  final repository = ref.read(leaveRepositoryProvider);
  return await repository.getLeaveRequests(status: status);
});

final leaveTypesProvider = FutureProvider<List<LeaveTypeModel>>((ref) async {
  final repository = ref.read(leaveRepositoryProvider);
  return await repository.getLeaveTypes();
});
