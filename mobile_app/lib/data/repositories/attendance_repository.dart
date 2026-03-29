import 'package:geolocator/geolocator.dart';
import 'package:dio/dio.dart';
import '../models/attendance_model.dart';
import '../services/api_service.dart';
import '../../core/constants/api_constants.dart';
import '../../core/utils/location_utils.dart';

class AttendanceRepository {
  final ApiService _apiService = ApiService();
  
  // Get attendance by date
  Future<List<AttendanceModel>> getAttendanceByDate(String date) async {
    try {
      final response = await _apiService.get(ApiConstants.attendanceByDate(date));
      if (response.statusCode == 200) {
        final List<dynamic> data = response.data;
        return data.map((json) => AttendanceModel.fromJson(json)).toList();
      }
      return [];
    } catch (e) {
      return [];
    }
  }
  
  // Clock in
  Future<Map<String, dynamic>> clockIn(String? shiftId, {String? employeeId, Position? position}) async {
    try {
      // Validate employeeId is provided
      if (employeeId == null || employeeId.isEmpty) {
        return {
          'success': false,
          'message': 'Employee information is required. Please try logging in again.',
        };
      }
      
      // Get current location if not provided
      final currentPosition = position ?? await LocationUtils.getCurrentPosition();
      
      final data = <String, dynamic>{
        'employeeId': employeeId, // Always include employeeId
      };
      
      if (shiftId != null && shiftId.isNotEmpty) {
        data['shift_id'] = shiftId;
      }
      if (currentPosition != null) {
        data['latitude'] = currentPosition.latitude;
        data['longitude'] = currentPosition.longitude;
      }
      
      final response = await _apiService.post(ApiConstants.clockIn, data: data);
      
      if (response.statusCode == 201) {
        return {
          'success': true,
          'attendance': AttendanceModel.fromJson(response.data),
        };
      }
      
      // Handle different error status codes
      String errorMessage = 'Unable to clock in at this time.';
      if (response.statusCode == 400) {
        final error = response.data['error'] ?? 'Invalid request';
        if (error.toString().contains('employeeId')) {
          errorMessage = 'Employee information is missing. Please try logging in again.';
        } else if (error.toString().contains('Already clocked in')) {
          errorMessage = 'You have already clocked in today. Please clock out first.';
        } else if (error.toString().contains('inactive')) {
          errorMessage = 'Your account is inactive. Please contact your administrator.';
        } else {
          errorMessage = error.toString();
        }
      } else if (response.statusCode == 403) {
        errorMessage = 'You do not have permission to perform this action.';
      } else if (response.statusCode == 404) {
        errorMessage = 'Employee record not found. Please contact support.';
      } else {
        errorMessage = response.data['error']?.toString() ?? 'Failed to clock in. Please try again.';
      }
      
      return {
        'success': false,
        'message': errorMessage,
      };
    } on DioException catch (e) {
      String errorMessage = 'Unable to connect to the server.';
      if (e.response != null) {
        final statusCode = e.response!.statusCode;
        final error = e.response!.data?['error']?.toString() ?? '';
        
        if (statusCode == 400) {
          if (error.contains('employeeId')) {
            errorMessage = 'Employee information is missing. Please try logging in again.';
          } else if (error.contains('Already clocked in')) {
            errorMessage = 'You have already clocked in today. Please clock out first.';
          } else if (error.contains('inactive')) {
            errorMessage = 'Your account is inactive. Please contact your administrator.';
          } else {
            errorMessage = error.isNotEmpty ? error : 'Invalid request. Please check your information.';
          }
        } else if (statusCode == 403) {
          errorMessage = 'You do not have permission to perform this action.';
        } else if (statusCode == 404) {
          errorMessage = 'Employee record not found. Please contact support.';
        } else if (statusCode == 500) {
          errorMessage = 'Server error. Please try again later.';
        } else {
          errorMessage = error.isNotEmpty ? error : 'An error occurred. Please try again.';
        }
      } else if (e.type == DioExceptionType.connectionTimeout ||
                 e.type == DioExceptionType.receiveTimeout) {
        errorMessage = 'Connection timeout. Please check your internet connection and try again.';
      } else if (e.type == DioExceptionType.connectionError) {
        errorMessage = 'Unable to connect to the server. Please check your internet connection.';
      }
      
      return {
        'success': false,
        'message': errorMessage,
      };
    } catch (e) {
      return {
        'success': false,
        'message': 'An unexpected error occurred. Please try again.',
      };
    }
  }
  
  // Clock out
  Future<Map<String, dynamic>> clockOut(String attendanceId, {String? employeeId, Position? position}) async {
    try {
      if (attendanceId.isEmpty) {
        return {
          'success': false,
          'message': 'Attendance record is required. Please clock in first.',
        };
      }
      
      // Get current location if not provided
      final currentPosition = position ?? await LocationUtils.getCurrentPosition();
      
      final data = <String, dynamic>{};
      if (currentPosition != null) {
        data['latitude'] = currentPosition.latitude;
        data['longitude'] = currentPosition.longitude;
      }
      
      final response = await _apiService.post(
        '${ApiConstants.clockOut}/$attendanceId',
        data: data,
      );
      
      if (response.statusCode == 200) {
        return {
          'success': true,
          'attendance': AttendanceModel.fromJson(response.data),
        };
      }
      
      // Handle different error status codes
      String errorMessage = 'Unable to clock out at this time.';
      if (response.statusCode == 400) {
        final error = response.data['error'] ?? 'Invalid request';
        if (error.toString().contains('already clocked out')) {
          errorMessage = 'You have already clocked out today.';
        } else if (error.toString().contains('not clocked in')) {
          errorMessage = 'You need to clock in first before clocking out.';
        } else {
          errorMessage = error.toString();
        }
      } else if (response.statusCode == 404) {
        errorMessage = 'Attendance record not found. Please contact support.';
      } else {
        errorMessage = response.data['error']?.toString() ?? 'Failed to clock out. Please try again.';
      }
      
      return {
        'success': false,
        'message': errorMessage,
      };
    } on DioException catch (e) {
      String errorMessage = 'Unable to connect to the server.';
      if (e.response != null) {
        final statusCode = e.response!.statusCode;
        final error = e.response!.data?['error']?.toString() ?? '';
        
        if (statusCode == 400) {
          if (error.contains('already clocked out')) {
            errorMessage = 'You have already clocked out today.';
          } else if (error.contains('not clocked in')) {
            errorMessage = 'You need to clock in first before clocking out.';
          } else {
            errorMessage = error.isNotEmpty ? error : 'Invalid request. Please check your information.';
          }
        } else if (statusCode == 404) {
          errorMessage = 'Attendance record not found. Please contact support.';
        } else if (statusCode == 500) {
          errorMessage = 'Server error. Please try again later.';
        } else {
          errorMessage = error.isNotEmpty ? error : 'An error occurred. Please try again.';
        }
      } else if (e.type == DioExceptionType.connectionTimeout ||
                 e.type == DioExceptionType.receiveTimeout) {
        errorMessage = 'Connection timeout. Please check your internet connection and try again.';
      } else if (e.type == DioExceptionType.connectionError) {
        errorMessage = 'Unable to connect to the server. Please check your internet connection.';
      }
      
      return {
        'success': false,
        'message': errorMessage,
      };
    } catch (e) {
      return {
        'success': false,
        'message': 'An unexpected error occurred. Please try again.',
      };
    }
  }
  
  // Get my attendance
  Future<List<AttendanceModel>> getMyAttendance(String? startDate, String? endDate) async {
    try {
      final queryParams = <String, dynamic>{};
      if (startDate != null) queryParams['startDate'] = startDate;
      if (endDate != null) queryParams['endDate'] = endDate;
      
      final response = await _apiService.get(ApiConstants.attendance, queryParameters: queryParams);
      if (response.statusCode == 200) {
        final List<dynamic> data = response.data;
        return data.map((json) => AttendanceModel.fromJson(json)).toList();
      }
      return [];
    } catch (e) {
      return [];
    }
  }
  
  // Get attendance by employee
  Future<List<AttendanceModel>> getAttendanceByEmployee(String employeeId, {String? startDate, String? endDate}) async {
    try {
      final queryParams = <String, dynamic>{};
      if (startDate != null) queryParams['startDate'] = startDate;
      if (endDate != null) queryParams['endDate'] = endDate;
      
      final response = await _apiService.get(
        ApiConstants.attendanceByEmployee(employeeId),
        queryParameters: queryParams,
      );
      if (response.statusCode == 200) {
        final List<dynamic> data = response.data;
        return data.map((json) => AttendanceModel.fromJson(json)).toList();
      }
      return [];
    } catch (e) {
      return [];
    }
  }
  
  // Update attendance (Admin/Manager only)
  Future<Map<String, dynamic>> updateAttendance(String id, Map<String, dynamic> data) async {
    try {
      final response = await _apiService.put(ApiConstants.attendanceById(id), data: data);
      if (response.statusCode == 200) {
        return {
          'success': true,
          'attendance': AttendanceModel.fromJson(response.data),
        };
      }
      return {
        'success': false,
        'message': response.data['error'] ?? 'Failed to update attendance',
      };
    } catch (e) {
      return {
        'success': false,
        'message': e.toString(),
      };
    }
  }
}
