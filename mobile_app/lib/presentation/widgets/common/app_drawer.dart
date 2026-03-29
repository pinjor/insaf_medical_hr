import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/avatar_widget.dart';
import '../../../core/utils/image_utils.dart';
import '../../providers/auth_provider.dart';
import '../../providers/employee_provider.dart';

class AppDrawer extends ConsumerWidget {
  const AppDrawer({super.key});
  
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final authState = ref.watch(authStateProvider);
    final currentEmployee = ref.watch(currentEmployeeProvider);
    final isAdmin = authState.user?.role == 'admin';
    final isManager = authState.user?.role == 'manager';
    final isManagerOrAdmin = isAdmin || isManager;
    
    return Drawer(
      child: Column(
        children: [
          // Enhanced Drawer Header - Fixed overflow
          Container(
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [
                  AppTheme.primaryColor,
                  AppTheme.secondaryColor,
                ],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              boxShadow: [
                BoxShadow(
                  color: AppTheme.primaryColor.withOpacity(0.3),
                  blurRadius: 20,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: SafeArea(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20.0, vertical: 16.0),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    // Avatar with border
                    Center(
                      child: AvatarWidget(
                        imageUrl: ImageUtils.getFullAvatarUrl(currentEmployee.value?.avatarUrl),
                        fallbackText: currentEmployee.value?.fullName ?? authState.user?.email ?? 'U',
                        radius: 35,
                        backgroundColor: Colors.white.withOpacity(0.2),
                        textColor: Colors.white,
                        fontSize: 24,
                      ),
                    ),
                    const SizedBox(height: 10),
                    // Name
                    Center(
                      child: Text(
                        currentEmployee.value?.fullName ?? authState.user?.email ?? 'User',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 16,
                          fontWeight: FontWeight.bold,
                          letterSpacing: 0.5,
                        ),
                        textAlign: TextAlign.center,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    const SizedBox(height: 3),
                    // Email
                    Center(
                      child: Text(
                        authState.user?.email ?? '',
                        style: TextStyle(
                          color: Colors.white.withOpacity(0.9),
                          fontSize: 11,
                          letterSpacing: 0.3,
                        ),
                        textAlign: TextAlign.center,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    const SizedBox(height: 6),
                    // Role Badge
                    Center(
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                        decoration: BoxDecoration(
                          color: Colors.white.withOpacity(0.25),
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(
                            color: Colors.white.withOpacity(0.3),
                            width: 1,
                          ),
                        ),
                        child: Text(
                          authState.user?.role?.toUpperCase() ?? 'EMPLOYEE',
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 9,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 0.8,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          
          // Menu Items
          Expanded(
            child: ListView(
              padding: const EdgeInsets.symmetric(vertical: 8),
              children: [
                _buildDrawerItem(
                  context,
                  icon: Icons.dashboard_outlined,
                  title: 'Dashboard',
                  route: '/dashboard',
                ),
                _buildDrawerItem(
                  context,
                  icon: Icons.access_time_outlined,
                  title: 'Attendance',
                  route: '/attendance',
                ),
                _buildDrawerItem(
                  context,
                  icon: Icons.schedule_outlined,
                  title: 'Shifts',
                  route: '/shifts',
                ),
                if (isManagerOrAdmin)
                  _buildDrawerItem(
                    context,
                    icon: Icons.view_module_outlined,
                    title: 'Shift Templates',
                    route: '/shifts/templates',
                  ),
                _buildDrawerItem(
                  context,
                  icon: Icons.flight_takeoff_outlined,
                  title: 'Leave',
                  route: '/leave',
                ),
                _buildDrawerItem(
                  context,
                  icon: Icons.receipt_long_outlined,
                  title: 'Expenses',
                  route: '/expenses',
                ),
                if (isManagerOrAdmin) ...[
                  _buildDrawerItem(
                    context,
                    icon: Icons.people_outlined,
                    title: 'Employees',
                    route: '/employees',
                  ),
                ],
                _buildDrawerItem(
                  context,
                  icon: Icons.analytics_outlined,
                  title: 'Reports',
                  route: '/reports',
                ),
                const Divider(height: 32),
                _buildDrawerItem(
                  context,
                  icon: Icons.person_outline,
                  title: 'Profile',
                  route: '/profile',
                ),
                _buildDrawerItem(
                  context,
                  icon: Icons.notifications_outlined,
                  title: 'Notifications',
                  route: '/notifications',
                ),
                _buildDrawerItem(
                  context,
                  icon: Icons.settings_outlined,
                  title: 'Settings',
                  route: '/settings',
                ),
                const Divider(height: 32),
                _buildDrawerItem(
                  context,
                  icon: Icons.logout_rounded,
                  title: 'Logout',
                  route: null,
                  onTap: () async {
                    await ref.read(authStateProvider.notifier).logout();
                    if (context.mounted) {
                      context.go('/login');
                    }
                  },
                  textColor: AppTheme.errorColor,
                  iconColor: AppTheme.errorColor,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
  
  Widget _buildDrawerItem(
    BuildContext context, {
    required IconData icon,
    required String title,
    String? route,
    VoidCallback? onTap,
    Color? textColor,
    Color? iconColor,
  }) {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      child: ListTile(
        leading: Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: (iconColor ?? AppTheme.primaryColor).withOpacity(0.1),
            borderRadius: BorderRadius.circular(10),
          ),
          child: Icon(
            icon,
            color: iconColor ?? AppTheme.primaryColor,
            size: 22,
          ),
        ),
        title: Text(
          title,
          style: TextStyle(
            color: textColor ?? AppTheme.textPrimary,
            fontWeight: FontWeight.w600,
            fontSize: 15,
          ),
        ),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
        ),
        onTap: onTap ?? () {
          Navigator.pop(context);
          if (route != null) {
            context.push(route);
          }
        },
      ),
    );
  }
}
