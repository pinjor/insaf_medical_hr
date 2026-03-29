import '../services/api_service.dart';
import '../constants/api_constants.dart';

class AttendanceCorrectionRepository {
  final ApiService _apiService = ApiService();
  
  // Create correction request
  Future<Map<String, dynamic>> createCorrectionRequest(Map<String, dynamic> data) async {
    try {
      final response = await _apiService.post(ApiConstants.attendanceCorrections, data: data);
      if (response.statusCode == 201) {
        return {
          'success': true,
          'request': response.data,
        };
      }
      return {
        'success': false,
        'message': response.data['error'] ?? 'Failed to create correction request',
      };
    } catch (e) {
      return {
        'success': false,
        'message': e.toString(),
      };
    }
  }
  
  // Get my correction requests
  Future<List<dynamic>> getMyCorrectionRequests() async {
    try {
      final response = await _apiService.get(ApiConstants.myCorrectionRequests);
      if (response.statusCode == 200) {
        final List<dynamic> data = response.data;
        return data;
      }
      return [];
    } catch (e) {
      return [];
    }
  }
  
  // Get pending correction requests (Manager/Admin)
  Future<List<dynamic>> getPendingCorrectionRequests() async {
    try {
      final response = await _apiService.get(ApiConstants.pendingCorrections);
      if (response.statusCode == 200) {
        final List<dynamic> data = response.data;
        return data;
      }
      return [];
    } catch (e) {
      return [];
    }
  }
  
  // Approve correction request
  Future<Map<String, dynamic>> approveCorrectionRequest(String id, {String? reviewNotes}) async {
    try {
      final data = <String, dynamic>{};
      if (reviewNotes != null) data['review_notes'] = reviewNotes;
      
      final response = await _apiService.put(ApiConstants.approveCorrection(id), data: data);
      if (response.statusCode == 200) {
        return {
          'success': true,
          'request': response.data,
        };
      }
      return {
        'success': false,
        'message': response.data['error'] ?? 'Failed to approve correction request',
      };
    } catch (e) {
      return {
        'success': false,
        'message': e.toString(),
      };
    }
  }
  
  // Reject correction request
  Future<Map<String, dynamic>> rejectCorrectionRequest(String id, String reviewNotes) async {
    try {
      final response = await _apiService.put(
        ApiConstants.rejectCorrection(id),
        data: {'review_notes': reviewNotes},
      );
      if (response.statusCode == 200) {
        return {
          'success': true,
          'request': response.data,
        };
      }
      return {
        'success': false,
        'message': response.data['error'] ?? 'Failed to reject correction request',
      };
    } catch (e) {
      return {
        'success': false,
        'message': e.toString(),
      };
    }
  }
  
  // Cancel correction request
  Future<bool> cancelCorrectionRequest(String id) async {
    try {
      final response = await _apiService.put(ApiConstants.cancelCorrection(id));
      return response.statusCode == 200;
    } catch (e) {
      return false;
    }
  }
}
