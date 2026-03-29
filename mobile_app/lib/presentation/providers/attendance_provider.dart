import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/models/attendance_model.dart';
import '../../data/repositories/attendance_repository.dart';
import '../../core/utils/date_utils.dart' as AppDateUtils;

final attendanceRepositoryProvider = Provider<AttendanceRepository>((ref) => AttendanceRepository());

final attendanceByDateProvider = FutureProvider.family<List<AttendanceModel>, String>((ref, date) async {
  final repository = ref.read(attendanceRepositoryProvider);
  return await repository.getAttendanceByDate(date);
});

final myAttendanceProvider = FutureProvider.family<List<AttendanceModel>, Map<String, String?>>((ref, params) async {
  final repository = ref.read(attendanceRepositoryProvider);
  return await repository.getMyAttendance(params['startDate'], params['endDate']);
});

final todayAttendanceProvider = FutureProvider<List<AttendanceModel>>((ref) async {
  final repository = ref.read(attendanceRepositoryProvider);
  final today = AppDateUtils.DateUtils.formatDate(DateTime.now());
  return await repository.getAttendanceByDate(today);
});
