import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/models/shift_model.dart';
import '../../data/repositories/shift_repository.dart';

final shiftRepositoryProvider = Provider<ShiftRepository>((ref) => ShiftRepository());

final myShiftsProvider = FutureProvider.family<List<ShiftModel>, Map<String, String?>>((ref, params) async {
  final repository = ref.read(shiftRepositoryProvider);
  return await repository.getMyShifts(params['startDate'], params['endDate']);
});

final allShiftsProvider = FutureProvider.family<List<ShiftModel>, Map<String, String?>>((ref, params) async {
  final repository = ref.read(shiftRepositoryProvider);
  return await repository.getAllShifts(
    startDate: params['startDate'],
    endDate: params['endDate'],
  );
});

final shiftsByEmployeeProvider = FutureProvider.family<List<ShiftModel>, Map<String, dynamic>>((ref, params) async {
  final repository = ref.read(shiftRepositoryProvider);
  return await repository.getShiftsByEmployee(
    params['employeeId'] as String,
    startDate: params['startDate'] as String?,
    endDate: params['endDate'] as String?,
  );
});
