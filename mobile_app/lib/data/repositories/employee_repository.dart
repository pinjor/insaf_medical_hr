import '../models/employee_model.dart';
import '../services/api_service.dart';
import '../constants/api_constants.dart';

class EmployeeRepository {
  final ApiService _apiService = ApiService();
  
  // Get all employees
  Future<List<EmployeeModel>> getEmployees() async {
    try {
      final response = await _apiService.get(ApiConstants.employees);
      if (response.statusCode == 200) {
        final List<dynamic> data = response.data;
        return data.map((json) => EmployeeModel.fromJson(json)).toList();
      }
      return [];
    } catch (e) {
      return [];
    }
  }
  
  // Get employee by ID
  Future<EmployeeModel?> getEmployeeById(String id) async {
    try {
      final response = await _apiService.get(ApiConstants.employeeById(id));
      if (response.statusCode == 200) {
        return EmployeeModel.fromJson(response.data);
      }
      return null;
    } catch (e) {
      return null;
    }
  }
  
  // Get employee by user ID
  Future<EmployeeModel?> getEmployeeByUserId(String userId) async {
    try {
      final response = await _apiService.get(ApiConstants.employeeByUserId(userId));
      if (response.statusCode == 200) {
        return EmployeeModel.fromJson(response.data);
      }
      return null;
    } catch (e) {
      return null;
    }
  }
  
  // Create employee
  Future<Map<String, dynamic>> createEmployee(Map<String, dynamic> data) async {
    try {
      final response = await _apiService.post(ApiConstants.employees, data: data);
      if (response.statusCode == 201) {
        return {
          'success': true,
          'employee': EmployeeModel.fromJson(response.data),
        };
      }
      return {
        'success': false,
        'message': response.data['error'] ?? 'Failed to create employee',
      };
    } catch (e) {
      return {
        'success': false,
        'message': e.toString(),
      };
    }
  }
  
  // Update employee
  Future<Map<String, dynamic>> updateEmployee(String id, Map<String, dynamic> data) async {
    try {
      final response = await _apiService.put(ApiConstants.employeeById(id), data: data);
      if (response.statusCode == 200) {
        return {
          'success': true,
          'employee': EmployeeModel.fromJson(response.data),
        };
      }
      return {
        'success': false,
        'message': response.data['error'] ?? 'Failed to update employee',
      };
    } catch (e) {
      return {
        'success': false,
        'message': e.toString(),
      };
    }
  }
  
  // Delete employee
  Future<bool> deleteEmployee(String id) async {
    try {
      final response = await _apiService.delete(ApiConstants.employeeById(id));
      return response.statusCode == 200;
    } catch (e) {
      return false;
    }
  }
}
