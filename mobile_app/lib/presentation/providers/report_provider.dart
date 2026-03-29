import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/models/report_model.dart';
import '../../data/repositories/report_repository.dart';

final reportRepositoryProvider = Provider<ReportRepository>((ref) => ReportRepository());

// Attendance Report Provider
final attendanceReportProvider = FutureProvider.family<List<AttendanceReportModel>, Map<String, String>>((ref, params) async {
  final repository = ref.read(reportRepositoryProvider);
  return await repository.getAttendanceReport(params['startDate']!, params['endDate']!);
});

// Expense Report Provider
final expenseReportProvider = FutureProvider.family<List<ExpenseReportModel>, Map<String, String>>((ref, params) async {
  final repository = ref.read(reportRepositoryProvider);
  return await repository.getExpenseReport(params['startDate']!, params['endDate']!);
});

// Leave Report Provider
final leaveReportProvider = FutureProvider.family<List<LeaveReportModel>, Map<String, String>>((ref, params) async {
  final repository = ref.read(reportRepositoryProvider);
  return await repository.getLeaveReport(params['startDate']!, params['endDate']!);
});

// Overview Report Provider
final overviewReportProvider = FutureProvider.family<OverviewReportModel?, Map<String, String>>((ref, params) async {
  final repository = ref.read(reportRepositoryProvider);
  return await repository.getOverviewReport(params['startDate']!, params['endDate']!);
});

// Department Distribution Provider
final departmentDistributionProvider = FutureProvider<List<Map<String, dynamic>>>((ref) async {
  final repository = ref.read(reportRepositoryProvider);
  return await repository.getDepartmentDistribution();
});
