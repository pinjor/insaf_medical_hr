import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/date_utils.dart' as AppDateUtils;
import '../../providers/notification_provider.dart';
import 'package:go_router/go_router.dart';

class NotificationsScreen extends ConsumerWidget {
  const NotificationsScreen({super.key});
  
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final notifications = ref.watch(notificationsProvider(50));
    final unreadCount = ref.watch(unreadNotificationCountProvider);
    
    return Scaffold(
      appBar: AppBar(
        title: const Text('Notifications'),
        actions: [
          unreadCount.when(
            data: (count) {
              if (count > 0) {
                return TextButton.icon(
                  onPressed: () async {
                    final repository = ref.read(notificationRepositoryProvider);
                    await repository.markAllAsRead();
                    ref.invalidate(notificationsProvider);
                    ref.invalidate(unreadNotificationCountProvider);
                  },
                  icon: const Icon(Icons.done_all),
                  label: Text('Mark all read ($count)'),
                );
              }
              return const SizedBox.shrink();
            },
            loading: () => const SizedBox.shrink(),
            error: (_, __) => const SizedBox.shrink(),
          ),
        ],
      ),
      body: notifications.when(
        data: (notificationsList) {
          if (notificationsList.isEmpty) {
            return Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(Icons.notifications_off_outlined, size: 64, color: AppTheme.textSecondary),
                  const SizedBox(height: 16),
                  Text(
                    'No notifications',
                    style: Theme.of(context).textTheme.bodyLarge,
                  ),
                ],
              ),
            );
          }
          
          return ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: notificationsList.length,
            itemBuilder: (context, index) {
              final notification = notificationsList[index];
              return Card(
                margin: const EdgeInsets.only(bottom: 12),
                color: notification.isRead ? null : AppTheme.primaryColor.withOpacity(0.05),
                child: ListTile(
                  leading: CircleAvatar(
                    backgroundColor: _getNotificationTypeColor(notification.type).withOpacity(0.1),
                    child: Icon(
                      _getNotificationTypeIcon(notification.type),
                      color: _getNotificationTypeColor(notification.type),
                    ),
                  ),
                  title: Text(notification.title),
                  subtitle: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(notification.message),
                      const SizedBox(height: 4),
                      Text(
                        AppDateUtils.DateUtils.formatDisplayDateTime(
                          AppDateUtils.DateUtils.parseDateTime(notification.createdAt) ?? DateTime.now(),
                        ),
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                    ],
                  ),
                  trailing: notification.isRead
                      ? null
                      : Container(
                          width: 8,
                          height: 8,
                          decoration: const BoxDecoration(
                            color: AppTheme.primaryColor,
                            shape: BoxShape.circle,
                          ),
                        ),
                  onTap: () async {
                    if (!notification.isRead) {
                      final repository = ref.read(notificationRepositoryProvider);
                      await repository.markAsRead(notification.id);
                      ref.invalidate(notificationsProvider);
                      ref.invalidate(unreadNotificationCountProvider);
                    }
                    // Navigate to related screen if entity_type and entity_id exist
                    if (notification.entityType != null && notification.entityId != null) {
                      _navigateToEntity(context, notification.entityType!, notification.entityId!);
                    }
                  },
                ),
              );
            },
          );
        },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, stack) => Center(child: Text('Error: $error')),
      ),
    );
  }
  
  void _navigateToEntity(BuildContext context, String entityType, String entityId) {
    switch (entityType.toLowerCase()) {
      case 'expense':
        context.push('/expenses');
        break;
      case 'leave':
        context.push('/leave');
        break;
      case 'attendance':
        context.push('/attendance');
        break;
      case 'employee':
        context.push('/employees/$entityId');
        break;
      default:
        break;
    }
  }
  
  Color _getNotificationTypeColor(String type) {
    switch (type.toLowerCase()) {
      case 'expense':
        return AppTheme.warningColor;
      case 'leave':
        return AppTheme.infoColor;
      case 'attendance':
        return AppTheme.successColor;
      case 'system':
        return AppTheme.primaryColor;
      default:
        return AppTheme.textSecondary;
    }
  }
  
  IconData _getNotificationTypeIcon(String type) {
    switch (type.toLowerCase()) {
      case 'expense':
        return Icons.receipt;
      case 'leave':
        return Icons.flight;
      case 'attendance':
        return Icons.access_time;
      case 'system':
        return Icons.info;
      default:
        return Icons.notifications;
    }
  }
}
