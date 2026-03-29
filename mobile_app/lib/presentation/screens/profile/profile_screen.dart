import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/avatar_widget.dart';
import '../../../core/utils/image_utils.dart';
import '../../providers/auth_provider.dart';
import '../../providers/employee_provider.dart';
import '../../widgets/common/bottom_nav_bar.dart';
import '../../widgets/common/app_drawer.dart';
import 'package:go_router/go_router.dart';

class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({super.key});
  
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final authState = ref.watch(authStateProvider);
    final currentEmployee = ref.watch(currentEmployeeProvider);
    
    return Scaffold(
      drawer: const AppDrawer(),
      appBar: AppBar(
        title: const Text('Profile'),
        actions: [
          IconButton(
            icon: const Icon(Icons.edit_outlined),
            onPressed: () => context.push('/profile/edit'),
          ),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            // Profile Header
            Card(
              elevation: 0,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(20),
                side: const BorderSide(
                  color: AppTheme.borderColor,
                  width: 1,
                ),
              ),
              child: Padding(
                padding: const EdgeInsets.all(24.0),
                child: Column(
                  children: [
                    AvatarWidget(
                      imageUrl: ImageUtils.getFullAvatarUrl(currentEmployee.value?.avatarUrl),
                      fallbackText: currentEmployee.value?.fullName ?? authState.user?.email ?? 'U',
                      radius: 50,
                      backgroundColor: AppTheme.primaryColor.withOpacity(0.1),
                      textColor: AppTheme.primaryColor,
                      fontSize: 32,
                    ),
                    const SizedBox(height: 16),
                    Text(
                      currentEmployee.value?.fullName ?? authState.user?.email ?? 'User',
                      style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      authState.user?.email ?? '',
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                        color: AppTheme.textSecondary,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Chip(
                      label: Text(authState.user?.role ?? 'employee'),
                      backgroundColor: _getRoleColor(authState.user?.role).withOpacity(0.1),
                      labelStyle: TextStyle(color: _getRoleColor(authState.user?.role)),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 24),
            
            // Profile Details
            Card(
              elevation: 0,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(16),
                side: const BorderSide(
                  color: AppTheme.borderColor,
                  width: 1,
                ),
              ),
              child: Column(
                children: [
                  ListTile(
                    leading: const Icon(Icons.person_outlined),
                    title: const Text('Full Name'),
                    subtitle: Text(currentEmployee.value?.fullName ?? 'N/A'),
                  ),
                  const Divider(height: 1),
                  ListTile(
                    leading: const Icon(Icons.email_outlined),
                    title: const Text('Email'),
                    subtitle: Text(authState.user?.email ?? 'N/A'),
                  ),
                  if (currentEmployee.value?.employeeCode != null) ...[
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(Icons.badge_outlined),
                      title: const Text('Employee Code'),
                      subtitle: Text(currentEmployee.value!.employeeCode!),
                    ),
                  ],
                  if (currentEmployee.value?.department != null) ...[
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(Icons.business_outlined),
                      title: const Text('Department'),
                      subtitle: Text(currentEmployee.value!.department!),
                    ),
                  ],
                  if (currentEmployee.value?.designation != null) ...[
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(Icons.work_outlined),
                      title: const Text('Designation'),
                      subtitle: Text(currentEmployee.value!.designation!),
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 24),
            
            // Quick Actions
            Card(
              elevation: 0,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(16),
                side: const BorderSide(
                  color: AppTheme.borderColor,
                  width: 1,
                ),
              ),
              child: Column(
                children: [
                  ListTile(
                    leading: const Icon(Icons.flight_takeoff_outlined),
                    title: const Text('Leave Balance'),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => context.push('/leave'),
                  ),
                  const Divider(height: 1),
                  ListTile(
                    leading: const Icon(Icons.access_time_outlined),
                    title: const Text('Attendance History'),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => context.push('/attendance'),
                  ),
                  const Divider(height: 1),
                  ListTile(
                    leading: const Icon(Icons.schedule_outlined),
                    title: const Text('Assigned Shifts'),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => context.push('/shifts'),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 24),
            
            // Settings Actions
            Card(
              elevation: 0,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(16),
                side: const BorderSide(
                  color: AppTheme.borderColor,
                  width: 1,
                ),
              ),
              child: Column(
                children: [
                  ListTile(
                    leading: const Icon(Icons.lock_outlined),
                    title: const Text('Change Password'),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => context.push('/profile/change-password'),
                  ),
                  const Divider(height: 1),
                  ListTile(
                    leading: const Icon(Icons.settings_outlined),
                    title: const Text('Settings'),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => context.push('/settings'),
                  ),
                  const Divider(height: 1),
                  ListTile(
                    leading: const Icon(Icons.logout, color: AppTheme.errorColor),
                    title: const Text('Logout', style: TextStyle(color: AppTheme.errorColor)),
                    onTap: () async {
                      await ref.read(authStateProvider.notifier).logout();
                      if (context.mounted) {
                        context.go('/login');
                      }
                    },
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
      bottomNavigationBar: const BottomNavBar(currentIndex: 4),
    );
  }
  
  Color _getRoleColor(String? role) {
    switch (role) {
      case 'admin':
        return AppTheme.errorColor;
      case 'manager':
        return AppTheme.warningColor;
      default:
        return AppTheme.primaryColor;
    }
  }
}
