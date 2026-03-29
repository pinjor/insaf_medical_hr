import '../models/notification_model.dart';
import '../services/api_service.dart';
import '../constants/api_constants.dart';

class NotificationRepository {
  final ApiService _apiService = ApiService();
  
  // Get notifications
  Future<List<NotificationModel>> getNotifications({int? limit}) async {
    try {
      final queryParams = <String, dynamic>{};
      if (limit != null) queryParams['limit'] = limit;
      
      final response = await _apiService.get(ApiConstants.notifications, queryParameters: queryParams);
      if (response.statusCode == 200) {
        final List<dynamic> data = response.data;
        return data.map((json) => NotificationModel.fromJson(json)).toList();
      }
      return [];
    } catch (e) {
      return [];
    }
  }
  
  // Get unread count
  Future<int> getUnreadCount() async {
    try {
      final response = await _apiService.get(ApiConstants.unreadCount);
      if (response.statusCode == 200) {
        return response.data['count'] ?? 0;
      }
      return 0;
    } catch (e) {
      return 0;
    }
  }
  
  // Mark notification as read
  Future<bool> markAsRead(String id) async {
    try {
      final response = await _apiService.put(ApiConstants.markAsRead(id));
      return response.statusCode == 200;
    } catch (e) {
      return false;
    }
  }
  
  // Mark all as read
  Future<bool> markAllAsRead() async {
    try {
      final response = await _apiService.put(ApiConstants.markAllAsRead);
      return response.statusCode == 200;
    } catch (e) {
      return false;
    }
  }
  
  // Delete notification
  Future<bool> deleteNotification(String id) async {
    try {
      final response = await _apiService.delete(ApiConstants.deleteNotification(id));
      return response.statusCode == 200;
    } catch (e) {
      return false;
    }
  }
}
