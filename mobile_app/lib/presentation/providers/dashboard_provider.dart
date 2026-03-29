import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/repositories/dashboard_repository.dart';

final dashboardRepositoryProvider = Provider<DashboardRepository>((ref) => DashboardRepository());

final dashboardStatsProvider = FutureProvider<Map<String, dynamic>?>((ref) async {
  final repository = ref.read(dashboardRepositoryProvider);
  return await repository.getDashboardStats();
});
