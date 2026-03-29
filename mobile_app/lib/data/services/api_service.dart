import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../../core/constants/api_constants.dart';
import '../constants/app_constants.dart';

class ApiService {
  late Dio _dio;
  final FlutterSecureStorage _storage = const FlutterSecureStorage();
  
  ApiService() {
    _dio = Dio(BaseOptions(
      baseUrl: ApiConstants.baseUrl,
      connectTimeout: const Duration(seconds: 60),
      receiveTimeout: const Duration(seconds: 60),
      sendTimeout: const Duration(seconds: 60),
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      validateStatus: (status) {
        return status! < 500; // Accept status codes < 500 as valid
      },
    ));
    
    // Add interceptors
    _dio.interceptors.add(InterceptorsWrapper(
      onRequest: (options, handler) async {
        // Don't add token for auth endpoints (login, register, etc.)
        final isAuthEndpoint = options.path.contains('/auth/login') || 
                              options.path.contains('/auth/register') ||
                              options.path.contains('/auth/forgot-password') ||
                              options.path.contains('/auth/reset-password');
        
        // Add token to requests (except auth endpoints)
        if (!isAuthEndpoint) {
          final token = await _storage.read(key: AppConstants.tokenKey);
          if (token != null) {
            options.headers['Authorization'] = 'Bearer $token';
          }
        }
        print('[ApiService] Request: ${options.method} ${options.uri}');
        print('[ApiService] Headers: ${options.headers}');
        print('[ApiService] Data: ${options.data}');
        return handler.next(options);
      },
      onResponse: (response, handler) {
        print('[ApiService] Response: ${response.statusCode} ${response.statusMessage}');
        print('[ApiService] Response data: ${response.data}');
        return handler.next(response);
      },
      onError: (error, handler) async {
        print('[ApiService] Error: ${error.type}');
        print('[ApiService] Error message: ${error.message}');
        if (error.response != null) {
          print('[ApiService] Error response status: ${error.response?.statusCode}');
          print('[ApiService] Error response data: ${error.response?.data}');
        }
        // Handle 401 - Unauthorized
        if (error.response?.statusCode == 401) {
          // Clear token and redirect to login
          await _storage.delete(key: AppConstants.tokenKey);
          await _storage.delete(key: AppConstants.userKey);
        }
        return handler.next(error);
      },
    ));
  }
  
  // GET request
  Future<Response> get(String path, {Map<String, dynamic>? queryParameters}) async {
    try {
      return await _dio.get(path, queryParameters: queryParameters);
    } catch (e) {
      rethrow;
    }
  }
  
  // POST request
  Future<Response> post(String path, {dynamic data}) async {
    try {
      return await _dio.post(path, data: data);
    } catch (e) {
      rethrow;
    }
  }
  
  // PUT request
  Future<Response> put(String path, {dynamic data}) async {
    try {
      return await _dio.put(path, data: data);
    } catch (e) {
      rethrow;
    }
  }
  
  // DELETE request
  Future<Response> delete(String path) async {
    try {
      return await _dio.delete(path);
    } catch (e) {
      rethrow;
    }
  }
  
  // PATCH request
  Future<Response> patch(String path, {dynamic data}) async {
    try {
      return await _dio.patch(path, data: data);
    } catch (e) {
      rethrow;
    }
  }
  
  // Save token
  Future<void> saveToken(String token) async {
    await _storage.write(key: AppConstants.tokenKey, value: token);
  }
  
  // Get token
  Future<String?> getToken() async {
    return await _storage.read(key: AppConstants.tokenKey);
  }
  
  // Clear token
  Future<void> clearToken() async {
    await _storage.delete(key: AppConstants.tokenKey);
    await _storage.delete(key: AppConstants.userKey);
  }
}
