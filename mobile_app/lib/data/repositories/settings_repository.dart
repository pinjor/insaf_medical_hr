import '../services/api_service.dart';
import '../../core/constants/api_constants.dart';

class SettingsRepository {
  final ApiService _apiService = ApiService();
  
  // Get all settings
  Future<Map<String, dynamic>> getSettings() async {
    try {
      final response = await _apiService.get(ApiConstants.settings);
      if (response.statusCode == 200) {
        return response.data as Map<String, dynamic>;
      }
      return {};
    } catch (e) {
      return {};
    }
  }
  
  // Get setting by key
  Future<Map<String, dynamic>?> getSetting(String key) async {
    try {
      final response = await _apiService.get(ApiConstants.settingByKey(key));
      if (response.statusCode == 200) {
        return response.data as Map<String, dynamic>;
      }
      return null;
    } catch (e) {
      return null;
    }
  }
  
  // Update setting
  Future<Map<String, dynamic>> updateSetting(String key, dynamic value) async {
    try {
      final response = await _apiService.put(
        ApiConstants.settingByKey(key),
        data: {'value': value},
      );
      if (response.statusCode == 200) {
        return {
          'success': true,
          'setting': response.data as Map<String, dynamic>,
        };
      }
      return {
        'success': false,
        'message': response.data['error'] ?? 'Failed to update setting',
      };
    } catch (e) {
      return {
        'success': false,
        'message': e.toString(),
      };
    }
  }
  
  // Update multiple settings
  Future<Map<String, dynamic>> updateSettings(Map<String, dynamic> settings) async {
    try {
      final response = await _apiService.put(ApiConstants.settings, data: settings);
      if (response.statusCode == 200) {
        return {
          'success': true,
          'settings': response.data as Map<String, dynamic>,
        };
      }
      return {
        'success': false,
        'message': response.data['error'] ?? 'Failed to update settings',
      };
    } catch (e) {
      return {
        'success': false,
        'message': e.toString(),
      };
    }
  }
}
