import 'package:dio/dio.dart';
import '../models/leave_model.dart';
import '../services/api_service.dart';
import '../../core/constants/api_constants.dart';

class LeaveRepository {
  final ApiService _apiService = ApiService();
  
  // Get leave balance (current user)
  Future<List<LeaveBalanceModel>> getLeaveBalance() async {
    try {
      final response = await _apiService.get(ApiConstants.leaveBalance);
      if (response.statusCode == 200) {
        final List<dynamic> data = response.data;
        return data.map((json) => LeaveBalanceModel.fromJson(json)).toList();
      }
      return [];
    } catch (e) {
      return [];
    }
  }
  
  // Get leave balance for specific employee
  Future<List<LeaveBalanceModel>> getLeaveBalanceByEmployee(String employeeId, {int? year}) async {
    try {
      final queryParams = <String, dynamic>{};
      if (year != null) queryParams['year'] = year;
      
      final response = await _apiService.get(
        ApiConstants.leaveBalanceByEmployee(employeeId),
        queryParameters: queryParams,
      );
      if (response.statusCode == 200) {
        final List<dynamic> data = response.data;
        return data.map((json) => LeaveBalanceModel.fromJson(json)).toList();
      }
      return [];
    } catch (e) {
      return [];
    }
  }
  
  // Get leave requests
  Future<List<LeaveRequestModel>> getLeaveRequests({String? status}) async {
    try {
      final queryParams = <String, dynamic>{};
      if (status != null) queryParams['status'] = status;
      
      final response = await _apiService.get(ApiConstants.leaveRequests, queryParameters: queryParams);
      if (response.statusCode == 200) {
        final List<dynamic> data = response.data;
        return data.map((json) => LeaveRequestModel.fromJson(json)).toList();
      }
      return [];
    } catch (e) {
      return [];
    }
  }
  
  // Get leave types
  Future<List<LeaveTypeModel>> getLeaveTypes() async {
    try {
      final response = await _apiService.get('${ApiConstants.leave}/types');
      if (response.statusCode == 200) {
        final List<dynamic> data = response.data;
        return data.map((json) => LeaveTypeModel.fromJson(json)).toList();
      }
      print('Failed to fetch leave types: Status ${response.statusCode}');
      return [];
    } catch (e) {
      print('Error fetching leave types: $e');
      return [];
    }
  }
  
  // Create leave request
  Future<Map<String, dynamic>> createLeaveRequest(Map<String, dynamic> data) async {
    try {
      print('Creating leave request with data: $data');
      final response = await _apiService.post(ApiConstants.leaveRequests, data: data);
      print('Leave request creation response: Status ${response.statusCode}, Data: ${response.data}');
      if (response.statusCode == 201) {
        return {
          'success': true,
          'leaveRequest': LeaveRequestModel.fromJson(response.data),
        };
      }
      final errorMsg = response.data['error'] ?? response.data['message'] ?? 'Failed to create leave request';
      print('Leave request creation failed: $errorMsg');
      return {
        'success': false,
        'message': errorMsg,
      };
    } catch (e) {
      print('Error creating leave request: $e');
      String errorMessage = 'Failed to create leave request. Please try again.';
      if (e is DioException) {
        if (e.response != null) {
          errorMessage = e.response!.data['error'] ?? e.response!.data['message'] ?? errorMessage;
        } else if (e.type == DioExceptionType.connectionTimeout || 
                   e.type == DioExceptionType.receiveTimeout) {
          errorMessage = 'Connection timeout. Please check your internet connection.';
        } else if (e.type == DioExceptionType.connectionError) {
          errorMessage = 'Unable to connect to server. Please check your internet connection.';
        }
      }
      return {
        'success': false,
        'message': errorMessage,
      };
    }
  }
  
  // Approve leave request
  Future<Map<String, dynamic>> approveLeaveRequest(String id, {String? notes}) async {
    try {
      final data = <String, dynamic>{};
      if (notes != null) data['notes'] = notes;
      
      final response = await _apiService.put(ApiConstants.approveLeave(id), data: data);
      if (response.statusCode == 200) {
        return {
          'success': true,
          'leaveRequest': LeaveRequestModel.fromJson(response.data),
        };
      }
      return {
        'success': false,
        'message': response.data['error'] ?? 'Failed to approve leave request',
      };
    } catch (e) {
      return {
        'success': false,
        'message': e.toString(),
      };
    }
  }
  
  // Reject leave request
  Future<Map<String, dynamic>> rejectLeaveRequest(String id, String reason) async {
    try {
      final response = await _apiService.put(
        ApiConstants.rejectLeave(id),
        data: {'reason': reason},
      );
      if (response.statusCode == 200) {
        return {
          'success': true,
          'leaveRequest': LeaveRequestModel.fromJson(response.data),
        };
      }
      return {
        'success': false,
        'message': response.data['error'] ?? 'Failed to reject leave request',
      };
    } catch (e) {
      return {
        'success': false,
        'message': e.toString(),
      };
    }
  }
  
  // Cancel leave request
  Future<bool> cancelLeaveRequest(String id) async {
    try {
      final response = await _apiService.put('${ApiConstants.leaveRequestById(id)}/cancel');
      return response.statusCode == 200;
    } catch (e) {
      return false;
    }
  }
}
