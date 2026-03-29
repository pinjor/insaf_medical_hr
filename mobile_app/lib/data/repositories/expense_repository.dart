import 'package:dio/dio.dart';
import '../models/expense_model.dart';
import '../services/api_service.dart';
import '../constants/api_constants.dart';

class ExpenseRepository {
  final ApiService _apiService = ApiService();
  
  // Get expenses
  Future<List<ExpenseModel>> getExpenses({String? employeeId, String? status}) async {
    try {
      final queryParams = <String, dynamic>{};
      if (employeeId != null) queryParams['employeeId'] = employeeId;
      if (status != null) queryParams['status'] = status;
      
      final response = await _apiService.get(ApiConstants.expenses, queryParameters: queryParams);
      if (response.statusCode == 200) {
        final List<dynamic> data = response.data;
        print('[ExpenseRepository] Received ${data.length} expenses from API');
        final expenses = data.map((json) {
          try {
            return ExpenseModel.fromJson(json);
          } catch (e, stackTrace) {
            print('[ExpenseRepository] Error parsing expense: $e');
            print('[ExpenseRepository] JSON: $json');
            print('[ExpenseRepository] Stack: $stackTrace');
            rethrow;
          }
        }).toList();
        print('[ExpenseRepository] Successfully parsed ${expenses.length} expenses');
        return expenses;
      }
      print('[ExpenseRepository] Failed to fetch expenses: Status ${response.statusCode}');
      return [];
    } catch (e, stackTrace) {
      print('[ExpenseRepository] Error fetching expenses: $e');
      print('[ExpenseRepository] Stack trace: $stackTrace');
      return [];
    }
  }
  
  // Get expense categories
  Future<List<ExpenseCategoryModel>> getExpenseCategories() async {
    try {
      final response = await _apiService.get(ApiConstants.expenseCategories);
      if (response.statusCode == 200) {
        final List<dynamic> data = response.data;
        return data.map((json) => ExpenseCategoryModel.fromJson(json)).toList();
      }
      print('Failed to fetch expense categories: Status ${response.statusCode}');
      return [];
    } catch (e) {
      print('Error fetching expense categories: $e');
      return [];
    }
  }
  
  // Create expense
  Future<Map<String, dynamic>> createExpense(Map<String, dynamic> data) async {
    try {
      print('Creating expense with data: $data');
      final response = await _apiService.post(ApiConstants.expenses, data: data);
      print('Expense creation response: Status ${response.statusCode}, Data: ${response.data}');
      if (response.statusCode == 201) {
        return {
          'success': true,
          'expense': ExpenseModel.fromJson(response.data),
        };
      }
      final errorMsg = response.data['error'] ?? response.data['message'] ?? 'Failed to create expense';
      print('Expense creation failed: $errorMsg');
      return {
        'success': false,
        'message': errorMsg,
      };
    } catch (e) {
      print('Error creating expense: $e');
      String errorMessage = 'Failed to create expense. Please try again.';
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
  
  // Update expense status
  Future<Map<String, dynamic>> updateExpenseStatus(
    String id,
    String status, {
    String? approverId,
    String? rejectionReason,
  }) async {
    try {
      final data = <String, dynamic>{
        'status': status,
      };
      if (approverId != null) data['approver_id'] = approverId;
      if (rejectionReason != null) data['rejection_reason'] = rejectionReason;
      
      final response = await _apiService.put(ApiConstants.updateExpenseStatus(id), data: data);
      if (response.statusCode == 200) {
        return {
          'success': true,
          'expense': ExpenseModel.fromJson(response.data),
        };
      }
      return {
        'success': false,
        'message': response.data['error'] ?? 'Failed to update expense status',
      };
    } catch (e) {
      return {
        'success': false,
        'message': e.toString(),
      };
    }
  }
  
  // Get expense by ID
  Future<ExpenseModel?> getExpenseById(String id) async {
    try {
      final response = await _apiService.get(ApiConstants.expenseById(id));
      if (response.statusCode == 200) {
        return ExpenseModel.fromJson(response.data);
      }
      return null;
    } catch (e) {
      return null;
    }
  }
}
