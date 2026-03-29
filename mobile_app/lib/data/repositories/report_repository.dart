import '../models/report_model.dart';
import '../services/api_service.dart';
import '../../core/constants/api_constants.dart';

class ReportRepository {
  final ApiService _apiService = ApiService();
  
  // Get attendance report
  Future<List<AttendanceReportModel>> getAttendanceReport(String startDate, String endDate) async {
    try {
      final response = await _apiService.get(
        ApiConstants.attendanceReport,
        queryParameters: {
          'startDate': startDate,
          'endDate': endDate,
        },
      );
      if (response.statusCode == 200) {
        final List<dynamic> data = response.data;
        return data.map((json) => AttendanceReportModel.fromJson(json)).toList();
      }
      return [];
    } catch (e) {
      return [];
    }
  }
  
  // Get expense report
  Future<List<ExpenseReportModel>> getExpenseReport(String startDate, String endDate) async {
    try {
      final response = await _apiService.get(
        ApiConstants.expenseReport,
        queryParameters: {
          'startDate': startDate,
          'endDate': endDate,
        },
      );
      if (response.statusCode == 200) {
        final List<dynamic> data = response.data;
        return data.map((json) => ExpenseReportModel.fromJson(json)).toList();
      }
      return [];
    } catch (e) {
      return [];
    }
  }
  
  // Get leave report
  Future<List<LeaveReportModel>> getLeaveReport(String startDate, String endDate) async {
    try {
      final response = await _apiService.get(
        ApiConstants.leaveReport,
        queryParameters: {
          'startDate': startDate,
          'endDate': endDate,
        },
      );
      if (response.statusCode == 200) {
        final List<dynamic> data = response.data;
        return data.map((json) => LeaveReportModel.fromJson(json)).toList();
      }
      return [];
    } catch (e) {
      return [];
    }
  }
  
  // Get overview report
  Future<OverviewReportModel?> getOverviewReport(String startDate, String endDate) async {
    try {
      final response = await _apiService.get(
        ApiConstants.overviewReport,
        queryParameters: {
          'startDate': startDate,
          'endDate': endDate,
        },
      );
      if (response.statusCode == 200) {
        return OverviewReportModel.fromJson(response.data);
      }
      return null;
    } catch (e) {
      return null;
    }
  }
  
  // Get department distribution
  Future<List<Map<String, dynamic>>> getDepartmentDistribution() async {
    try {
      final response = await _apiService.get(ApiConstants.departmentDistribution);
      if (response.statusCode == 200) {
        final List<dynamic> data = response.data;
        return data.cast<Map<String, dynamic>>();
      }
      return [];
    } catch (e) {
      return [];
    }
  }
}
