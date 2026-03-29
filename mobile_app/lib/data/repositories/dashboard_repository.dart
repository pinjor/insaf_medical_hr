import '../services/api_service.dart';
import '../constants/api_constants.dart';

class DashboardRepository {
  final ApiService _apiService = ApiService();
  
  // Get dashboard stats
  Future<Map<String, dynamic>?> getDashboardStats() async {
    try {
      final response = await _apiService.get(ApiConstants.dashboard);
      if (response.statusCode == 200) {
        return response.data as Map<String, dynamic>;
      }
      return null;
    } catch (e) {
      return null;
    }
  }
}
