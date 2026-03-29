import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/repositories/attendance_correction_repository.dart';

final attendanceCorrectionRepositoryProvider = Provider<AttendanceCorrectionRepository>((ref) => AttendanceCorrectionRepository());

final myCorrectionRequestsProvider = FutureProvider<List<dynamic>>((ref) async {
  final repository = ref.read(attendanceCorrectionRepositoryProvider);
  return await repository.getMyCorrectionRequests();
});

final pendingCorrectionRequestsProvider = FutureProvider<List<dynamic>>((ref) async {
  final repository = ref.read(attendanceCorrectionRepositoryProvider);
  return await repository.getPendingCorrectionRequests();
});
