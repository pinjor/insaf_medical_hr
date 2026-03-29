import '../models/shift_model.dart';
import '../services/api_service.dart';
import '../../core/constants/api_constants.dart';

class ShiftRepository {
  final ApiService _apiService = ApiService();
  
  // Get my shifts
  Future<List<ShiftModel>> getMyShifts(String? startDate, String? endDate) async {
    try {
      final queryParams = <String, dynamic>{};
      if (startDate != null) queryParams['startDate'] = startDate;
      if (endDate != null) queryParams['endDate'] = endDate;
      
      final response = await _apiService.get(ApiConstants.shifts, queryParameters: queryParams);
      if (response.statusCode == 200) {
        final List<dynamic> data = response.data;
        return data.map((json) => ShiftModel.fromJson(json)).toList();
      }
      return [];
    } catch (e) {
      return [];
    }
  }
  
  // Get shifts by employee
  Future<List<ShiftModel>> getShiftsByEmployee(String employeeId, {String? startDate, String? endDate}) async {
    try {
      final queryParams = <String, dynamic>{};
      if (startDate != null) queryParams['startDate'] = startDate;
      if (endDate != null) queryParams['endDate'] = endDate;
      
      final response = await _apiService.get(
        ApiConstants.shiftsByEmployee(employeeId),
        queryParameters: queryParams,
      );
      if (response.statusCode == 200) {
        final List<dynamic> data = response.data;
        return data.map((json) => ShiftModel.fromJson(json)).toList();
      }
      return [];
    } catch (e) {
      return [];
    }
  }
  
  // Get all shifts (Admin/Manager)
  Future<List<ShiftModel>> getAllShifts({String? startDate, String? endDate}) async {
    try {
      final queryParams = <String, dynamic>{};
      if (startDate != null) queryParams['startDate'] = startDate;
      if (endDate != null) queryParams['endDate'] = endDate;
      
      final response = await _apiService.get(ApiConstants.shifts, queryParameters: queryParams);
      if (response.statusCode == 200) {
        final List<dynamic> data = response.data;
        return data.map((json) => ShiftModel.fromJson(json)).toList();
      }
      return [];
    } catch (e) {
      return [];
    }
  }
  
  // Get shift templates
  Future<List<ShiftTemplateModel>> getShiftTemplates() async {
    try {
      final response = await _apiService.get(ApiConstants.shiftTemplates);
      if (response.statusCode == 200) {
        final List<dynamic> data = response.data;
        return data.map((json) => ShiftTemplateModel.fromJson(json)).toList();
      }
      return [];
    } catch (e) {
      return [];
    }
  }
  
  // Create shift template
  Future<Map<String, dynamic>> createShiftTemplate(Map<String, dynamic> data) async {
    try {
      final response = await _apiService.post(ApiConstants.shiftTemplates, data: data);
      if (response.statusCode == 201) {
        return {
          'success': true,
          'template': ShiftTemplateModel.fromJson(response.data),
        };
      }
      return {
        'success': false,
        'message': response.data['error'] ?? 'Failed to create shift template',
      };
    } catch (e) {
      return {
        'success': false,
        'message': e.toString(),
      };
    }
  }
  
  // Update shift template
  Future<Map<String, dynamic>> updateShiftTemplate(String id, Map<String, dynamic> data) async {
    try {
      final response = await _apiService.put(ApiConstants.shiftTemplateById(id), data: data);
      if (response.statusCode == 200) {
        return {
          'success': true,
          'template': ShiftTemplateModel.fromJson(response.data),
        };
      }
      return {
        'success': false,
        'message': response.data['error'] ?? 'Failed to update shift template',
      };
    } catch (e) {
      return {
        'success': false,
        'message': e.toString(),
      };
    }
  }
  
  // Delete shift template
  Future<bool> deleteShiftTemplate(String id) async {
    try {
      final response = await _apiService.delete(ApiConstants.shiftTemplateById(id));
      return response.statusCode == 200;
    } catch (e) {
      return false;
    }
  }
  
  // Bulk assign shifts
  Future<Map<String, dynamic>> bulkAssignShifts(Map<String, dynamic> data) async {
    try {
      final response = await _apiService.post(ApiConstants.bulkAssignShifts, data: data);
      if (response.statusCode == 201) {
        return {
          'success': true,
          'message': response.data['message'] ?? 'Shifts assigned successfully',
          'shifts': response.data['shifts'] ?? [],
        };
      }
      return {
        'success': false,
        'message': response.data['error'] ?? 'Failed to assign shifts',
      };
    } catch (e) {
      return {
        'success': false,
        'message': e.toString(),
      };
    }
  }
  
  // Update shift
  Future<Map<String, dynamic>> updateShift(String id, Map<String, dynamic> data) async {
    try {
      final response = await _apiService.put(ApiConstants.shiftById(id), data: data);
      if (response.statusCode == 200) {
        return {
          'success': true,
          'shift': ShiftModel.fromJson(response.data),
        };
      }
      return {
        'success': false,
        'message': response.data['error'] ?? 'Failed to update shift',
      };
    } catch (e) {
      return {
        'success': false,
        'message': e.toString(),
      };
    }
  }
  
  // Delete shift
  Future<bool> deleteShift(String id) async {
    try {
      final response = await _apiService.delete(ApiConstants.shiftById(id));
      return response.statusCode == 200;
    } catch (e) {
      return false;
    }
  }
}
