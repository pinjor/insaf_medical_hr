import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/models/notification_model.dart';
import '../../data/repositories/notification_repository.dart';

final notificationRepositoryProvider = Provider<NotificationRepository>((ref) => NotificationRepository());

final notificationsProvider = FutureProvider.family<List<NotificationModel>, int?>((ref, limit) async {
  final repository = ref.read(notificationRepositoryProvider);
  return await repository.getNotifications(limit: limit);
});

final unreadNotificationCountProvider = FutureProvider<int>((ref) async {
  final repository = ref.read(notificationRepositoryProvider);
  return await repository.getUnreadCount();
});
