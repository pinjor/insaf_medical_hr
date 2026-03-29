import 'package:dio/dio.dart';
import 'dart:async';
import '../models/user_model.dart';
import '../services/api_service.dart';
import '../services/storage_service.dart';
import '../../core/constants/api_constants.dart';
import 'dart:convert';

class AuthRepository {
  final ApiService _apiService = ApiService();
  
  // Login
  Future<Map<String, dynamic>> login(String email, String password) async {
    try {
      print('[AuthRepository] Attempting login to: ${ApiConstants.baseUrl}${ApiConstants.login}');
      print('[AuthRepository] Email: $email');
      print('[AuthRepository] Starting POST request...');
      
      Response response;
      try {
        response = await _apiService.post(
          ApiConstants.login,
          data: {
            'email': email,
            'password': password,
          },
        );
      } on TimeoutException catch (e) {
        print('[AuthRepository] Request timeout: $e');
        return {
          'success': false,
          'message': 'Request timeout: Server did not respond in time. Please check if the server is running.',
        };
      } catch (e) {
        // Re-throw to be caught by outer catch block
        rethrow;
      }
      
      print('[AuthRepository] Response received!');
      print('[AuthRepository] Response status: ${response.statusCode}');
      print('[AuthRepository] Response data type: ${response.data.runtimeType}');
      print('[AuthRepository] Response data: ${response.data}');
      
      if (response.statusCode == 200) {
        final token = response.data['token'] as String?;
        final userData = response.data['user'];
        
        if (token == null) {
          print('[AuthRepository] ERROR: Token is null in response');
          return {
            'success': false,
            'message': 'Server did not return authentication token',
          };
        }
        
        if (userData == null) {
          print('[AuthRepository] ERROR: User data is null in response');
          return {
            'success': false,
            'message': 'Server did not return user data',
          };
        }
        
        final user = UserModel.fromJson(userData);
        print('[AuthRepository] User parsed: ${user.email}, role: ${user.role}');
        
        // Save token
        await _apiService.saveToken(token);
        print('[AuthRepository] Token saved successfully');
        
        // Save user
        await StorageService.saveUser(jsonEncode(user.toJson()));
        print('[AuthRepository] User saved successfully');
        
        return {
          'success': true,
          'token': token,
          'user': user,
        };
      }
      
      print('[AuthRepository] Login failed with status: ${response.statusCode}');
      final errorMessage = response.data is Map 
          ? (response.data['error'] ?? response.data['message'] ?? 'Login failed')
          : 'Login failed with status ${response.statusCode}';
      return {
        'success': false,
        'message': errorMessage,
      };
    } catch (e, stackTrace) {
      print('[AuthRepository] Exception during login: $e');
      print('[AuthRepository] Stack trace: $stackTrace');
      String errorMessage = 'Login failed';
      if (e is DioException) {
        print('[AuthRepository] DioException type: ${e.type}');
        print('[AuthRepository] DioException response: ${e.response?.statusCode}');
        print('[AuthRepository] DioException message: ${e.message}');
        print('[AuthRepository] DioException error: ${e.error}');
        
        if (e.type == DioExceptionType.connectionTimeout) {
          errorMessage = 'Connection timeout. The server took too long to respond.\n\n'
              'Please check:\n'
              '1. Backend server is running on port 3001\n'
              '2. Correct IP address: ${ApiConstants.baseUrl}\n'
              '3. Phone and computer on same WiFi network\n'
              '4. Firewall is not blocking the connection';
        } else if (e.type == DioExceptionType.receiveTimeout) {
          errorMessage = 'Receive timeout. The server did not send data in time.';
        } else if (e.type == DioExceptionType.connectionError) {
          errorMessage = 'Cannot connect to server.\n\n'
              'Please check:\n'
              '1. Backend server is running: http://10.10.0.185:3001\n'
              '2. Correct IP address in api_constants.dart\n'
              '3. Phone and computer on same WiFi network\n'
              '4. Firewall is not blocking port 3001\n'
              '5. Try accessing http://10.10.0.185:3001/api/auth/login from your phone browser';
        } else if (e.response != null) {
          final statusCode = e.response?.statusCode;
          final responseData = e.response?.data;
          print('[AuthRepository] Response error: $statusCode - $responseData');
          
          if (statusCode == 401) {
            errorMessage = 'Invalid email or password';
          } else if (statusCode == 403) {
            errorMessage = responseData?['error'] ?? 'Account is locked or access denied';
          } else if (statusCode == 404) {
            errorMessage = 'Login endpoint not found. Check API URL: ${ApiConstants.baseUrl}${ApiConstants.login}';
          } else if (statusCode == 500) {
            errorMessage = 'Server error. Please try again later.';
          } else {
            errorMessage = responseData?['error'] ?? responseData?['message'] ?? 'Login failed (Status: $statusCode)';
          }
        } else {
          errorMessage = 'Network error: ${e.message ?? e.toString()}';
        }
      } else if (e is TimeoutException || e.toString().contains('timeout')) {
        errorMessage = 'Request timeout. The server did not respond in time.\n\n'
            'Please check if the backend server is running on ${ApiConstants.baseUrl}';
      } else if (e.toString().contains('SocketException') || e.toString().contains('Failed host lookup')) {
        errorMessage = 'Cannot connect to server.\n\n'
            'Please check:\n'
            '1. Backend server is running: http://10.10.0.185:3001\n'
            '2. Phone and computer are on the same WiFi network\n'
            '3. Firewall is not blocking port 3001\n'
            '4. Try accessing http://10.10.0.185:3001/api/auth/login from your phone browser';
      } else {
        errorMessage = 'Unexpected error: ${e.toString()}';
      }
      print('[AuthRepository] Returning error: $errorMessage');
      return {
        'success': false,
        'message': errorMessage,
      };
    }
  }
  
  // Register
  Future<Map<String, dynamic>> register(String email, String password, String fullName) async {
    try {
      final response = await _apiService.post(
        ApiConstants.register,
        data: {
          'email': email,
          'password': password,
          'fullName': fullName,
        },
      );
      
      if (response.statusCode == 201) {
        final token = response.data['token'] as String;
        final user = UserModel.fromJson(response.data['user']);
        
        // Save token
        await _apiService.saveToken(token);
        
        // Save user
        await StorageService.saveUser(jsonEncode(user.toJson()));
        
        return {
          'success': true,
          'token': token,
          'user': user,
        };
      }
      
      return {
        'success': false,
        'message': response.data['error'] ?? 'Registration failed',
      };
    } catch (e) {
      return {
        'success': false,
        'message': e.toString(),
      };
    }
  }
  
  // Change password
  Future<Map<String, dynamic>> changePassword(
    String currentPassword,
    String newPassword,
  ) async {
    try {
      final response = await _apiService.post(
        ApiConstants.changePassword,
        data: {
          'currentPassword': currentPassword,
          'newPassword': newPassword,
        },
      );
      
      if (response.statusCode == 200) {
        return {
          'success': true,
          'message': 'Password changed successfully',
        };
      }
      
      return {
        'success': false,
        'message': response.data['error'] ?? 'Failed to change password',
      };
    } catch (e) {
      return {
        'success': false,
        'message': e.toString(),
      };
    }
  }
  
  // Logout
  Future<void> logout() async {
    await _apiService.clearToken();
    await StorageService.clearAll();
  }
  
  // Get current user
  Future<UserModel?> getCurrentUser() async {
    final userJson = StorageService.getUser();
    if (userJson != null) {
      return UserModel.fromJson(jsonDecode(userJson));
    }
    return null;
  }
  
  // Check if user is logged in
  Future<bool> isLoggedIn() async {
    final token = await _apiService.getToken();
    return token != null;
  }
}
