import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/models/leave_model.dart';
import '../../data/models/attendance_model.dart';
import '../../data/models/shift_model.dart';
import '../../core/utils/date_utils.dart' as AppDateUtils;
import 'leave_provider.dart';
import 'attendance_provider.dart';
import 'shift_provider.dart';

// Leave Balance Provider for Employee
final employeeLeaveBalanceProvider = FutureProvider.family<List<LeaveBalanceModel>, String>((ref, employeeId) async {
  final repository = ref.read(leaveRepositoryProvider);
  final year = DateTime.now().year;
  return await repository.getLeaveBalanceByEmployee(employeeId, year: year);
});

// Attendance History Provider for Employee
final employeeAttendanceHistoryProvider = FutureProvider.family<List<AttendanceModel>, String>((ref, employeeId) async {
  final repository = ref.read(attendanceRepositoryProvider);
  final endDate = AppDateUtils.DateUtils.formatDate(DateTime.now());
  final startDate = AppDateUtils.DateUtils.formatDate(
    DateTime.now().subtract(const Duration(days: 14)),
  );
  return await repository.getAttendanceByEmployee(employeeId, startDate: startDate, endDate: endDate);
});

// Assigned Shifts Provider for Employee
final employeeAssignedShiftsProvider = FutureProvider.family<List<ShiftModel>, String>((ref, employeeId) async {
  final repository = ref.read(shiftRepositoryProvider);
  final startDate = AppDateUtils.DateUtils.formatDate(DateTime.now());
  final endDate = AppDateUtils.DateUtils.formatDate(
    DateTime.now().add(const Duration(days: 30)),
  );
  return await repository.getShiftsByEmployee(employeeId, startDate: startDate, endDate: endDate);
});
