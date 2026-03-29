import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/format_utils.dart';
import '../../../core/utils/date_utils.dart' as AppDateUtils;
import '../../providers/auth_provider.dart';
import '../../providers/dashboard_provider.dart';
import '../../providers/employee_provider.dart';
import '../../providers/notification_provider.dart';
import '../../providers/shift_provider.dart';
import '../../providers/leave_provider.dart';
import '../../widgets/common/bottom_nav_bar.dart';
import '../../widgets/common/app_drawer.dart';
import 'package:go_router/go_router.dart';

class DashboardScreen extends ConsumerWidget {
  const DashboardScreen({super.key});
  
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final authState = ref.watch(authStateProvider);
    final dashboardStats = ref.watch(dashboardStatsProvider);
    final currentEmployee = ref.watch(currentEmployeeProvider);
    
    final isAdmin = authState.user?.role == 'admin';
    final isManager = authState.user?.role == 'manager';
    final isManagerOrAdmin = isAdmin || isManager;
    
    return Scaffold(
      drawer: const AppDrawer(),
      backgroundColor: AppTheme.backgroundColor,
      appBar: AppBar(
        elevation: 0,
        backgroundColor: AppTheme.primaryColor,
        foregroundColor: Colors.white,
        title: const Text(
          'Dashboard',
          style: TextStyle(
            fontWeight: FontWeight.bold,
            letterSpacing: 0.5,
          ),
        ),
        actions: [
          Consumer(
            builder: (context, ref, child) {
              final unreadCount = ref.watch(unreadNotificationCountProvider);
              return Stack(
                children: [
                  IconButton(
                    icon: const Icon(Icons.notifications_outlined),
                    onPressed: () => context.push('/notifications'),
                  ),
                  unreadCount.when(
                    data: (count) {
                      if (count > 0) {
                        return Positioned(
                          right: 8,
                          top: 8,
                          child: Container(
                            padding: const EdgeInsets.all(4),
                            decoration: BoxDecoration(
                              color: AppTheme.errorColor,
                              shape: BoxShape.circle,
                              border: Border.all(
                                color: Colors.white,
                                width: 2,
                              ),
                            ),
                            constraints: const BoxConstraints(
                              minWidth: 18,
                              minHeight: 18,
                            ),
                            child: Text(
                              count > 99 ? '99+' : '$count',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 10,
                                fontWeight: FontWeight.bold,
                              ),
                              textAlign: TextAlign.center,
                            ),
                          ),
                        );
                      }
                      return const SizedBox.shrink();
                    },
                    loading: () => const SizedBox.shrink(),
                    error: (_, __) => const SizedBox.shrink(),
                  ),
                ],
              );
            },
          ),
          IconButton(
            icon: const Icon(Icons.settings_outlined),
            onPressed: () => context.push('/settings'),
          ),
          const SizedBox(width: 8),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(dashboardStatsProvider);
          ref.invalidate(currentEmployeeProvider);
        },
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Enhanced Welcome Section
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(24),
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
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                _getWelcomeMessage(authState.user, currentEmployee.value),
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 28,
                                  fontWeight: FontWeight.bold,
                                  letterSpacing: 0.5,
                                ),
                              ),
                              const SizedBox(height: 8),
                              Text(
                                _getWelcomeSubtitle(isAdmin, isManagerOrAdmin),
                                style: TextStyle(
                                  color: Colors.white.withOpacity(0.9),
                                  fontSize: 14,
                                  letterSpacing: 0.3,
                                ),
                              ),
                            ],
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: Colors.white.withOpacity(0.2),
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(
                              color: Colors.white.withOpacity(0.3),
                              width: 1,
                            ),
                          ),
                          child: Icon(
                            isAdmin 
                                ? Icons.admin_panel_settings
                                : isManager
                                    ? Icons.groups
                                    : Icons.person,
                            color: Colors.white,
                            size: 32,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              
              // Stats Grid with enhanced design
              Padding(
                padding: const EdgeInsets.all(20.0),
                child: dashboardStats.when(
                  data: (stats) {
                    if (stats == null) {
                      return const SizedBox.shrink();
                    }
                    
                    if (isManagerOrAdmin) {
                      return _buildAdminStats(context, stats);
                    } else {
                      return _buildEmployeeStats(context, stats);
                    }
                  },
                  loading: () => const Center(
                    child: Padding(
                      padding: EdgeInsets.all(32.0),
                      child: CircularProgressIndicator(),
                    ),
                  ),
                  error: (error, stack) => const SizedBox.shrink(),
                ),
              ),
              
              // Quick Actions Section - Enhanced
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20.0),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          width: 4,
                          height: 24,
                          decoration: BoxDecoration(
                            color: AppTheme.primaryColor,
                            borderRadius: BorderRadius.circular(2),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Text(
                          'Quick Actions',
                          style: Theme.of(context).textTheme.titleLarge?.copyWith(
                            fontWeight: FontWeight.bold,
                            color: AppTheme.textPrimary,
                            letterSpacing: 0.3,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    _buildQuickActions(context, isAdmin, isManagerOrAdmin),
                    const SizedBox(height: 24),
                  ],
                ),
              ),
              
              // Attendance Chart Section
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20.0),
                child: _buildAttendanceChart(context, ref, isAdmin, isManagerOrAdmin),
              ),
              const SizedBox(height: 24),
              
              // Upcoming Shifts Section
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20.0),
                child: _buildUpcomingShifts(context, ref, isAdmin, isManagerOrAdmin),
              ),
              const SizedBox(height: 24),
              
              // Leave Overview Section
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20.0),
                child: _buildLeaveOverview(context, ref, isAdmin, isManagerOrAdmin),
              ),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
      bottomNavigationBar: const BottomNavBar(currentIndex: 0),
    );
  }
  
  String _getWelcomeMessage(user, currentEmployee) {
    final name = currentEmployee?.fullName ?? user?.email?.split('@')[0] ?? 'User';
    if (user?.role == 'admin') {
      return 'Welcome back, Admin!';
    } else if (user?.role == 'manager') {
      return 'Welcome back,\n$name!';
    } else {
      return 'Welcome back,\n$name!';
    }
  }
  
  String _getWelcomeSubtitle(bool isAdmin, bool isManagerOrAdmin) {
    if (isAdmin) {
      return "Here's an overview of your organization today.";
    } else if (isManagerOrAdmin) {
      return "Here's your team overview.";
    } else {
      return "Here's your dashboard.";
    }
  }
  
  Widget _buildAdminStats(BuildContext context, Map<String, dynamic> stats) {
    return GridView.count(
      crossAxisCount: 2,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      crossAxisSpacing: 16,
      mainAxisSpacing: 16,
      childAspectRatio: 1.3,
      children: [
        _buildPremiumStatCard(
          context,
          'Total Employees',
          '${stats['totalEmployees'] ?? 0}',
          '${stats['activeEmployees'] ?? 0} active',
          Icons.people_rounded,
          AppTheme.primaryColor,
          [AppTheme.primaryColor, AppTheme.secondaryColor],
        ),
        _buildPremiumStatCard(
          context,
          'Present Today',
          '${stats['presentToday'] ?? 0}',
          '${stats['attendanceRate'] ?? 0}% attendance',
          Icons.check_circle_rounded,
          AppTheme.successColor,
          [AppTheme.successColor, const Color(0xFF16A34A)],
        ),
        _buildPremiumStatCard(
          context,
          'On Leave',
          '${stats['onLeaveToday'] ?? 0}',
          '${stats['pendingLeaveCount'] ?? 0} pending',
          Icons.flight_takeoff_rounded,
          AppTheme.infoColor,
          [AppTheme.infoColor, const Color(0xFF0891B2)],
        ),
        _buildPremiumStatCard(
          context,
          'Pending Expenses',
          FormatUtils.formatCurrency((stats['pendingExpenseAmount'] ?? 0).toDouble()),
          '${stats['pendingExpenseCount'] ?? 0} claims',
          Icons.receipt_long_rounded,
          AppTheme.warningColor,
          [AppTheme.warningColor, const Color(0xFFD97706)],
        ),
      ],
    );
  }
  
  Widget _buildEmployeeStats(BuildContext context, Map<String, dynamic> stats) {
    return GridView.count(
      crossAxisCount: 2,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      crossAxisSpacing: 16,
      mainAxisSpacing: 16,
      childAspectRatio: 1.3,
      children: [
        _buildPremiumStatCard(
          context,
          'My Status',
          stats['presentToday'] == true ? 'Present' : 'Not Present',
          '${stats['attendanceRate'] ?? 0}% attendance',
          Icons.person_rounded,
          stats['presentToday'] == true ? AppTheme.successColor : AppTheme.textSecondary,
          stats['presentToday'] == true 
              ? [AppTheme.successColor, const Color(0xFF16A34A)]
              : [AppTheme.textSecondary, AppTheme.textSecondary],
        ),
        _buildPremiumStatCard(
          context,
          'On Leave',
          stats['onLeaveToday'] == true ? 'Yes' : 'No',
          '${stats['pendingLeaveCount'] ?? 0} pending',
          Icons.flight_takeoff_rounded,
          AppTheme.infoColor,
          [AppTheme.infoColor, const Color(0xFF0891B2)],
        ),
        _buildPremiumStatCard(
          context,
          'Pending Expenses',
          FormatUtils.formatCurrency((stats['pendingExpenseAmount'] ?? 0).toDouble()),
          '${stats['pendingExpenseCount'] ?? 0} claims',
          Icons.receipt_long_rounded,
          AppTheme.warningColor,
          [AppTheme.warningColor, const Color(0xFFD97706)],
        ),
        _buildPremiumStatCard(
          context,
          'This Month',
          'View Details',
          'Attendance & Leave',
          Icons.calendar_today_rounded,
          AppTheme.primaryColor,
          [AppTheme.primaryColor, AppTheme.secondaryColor],
        ),
      ],
    );
  }
  
  Widget _buildPremiumStatCard(
    BuildContext context,
    String title,
    String value,
    String subtitle,
    IconData icon,
    Color color,
    List<Color> gradientColors,
  ) {
    return Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [
            gradientColors[0].withOpacity(0.12),
            gradientColors[1].withOpacity(0.06),
          ],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: color.withOpacity(0.25),
          width: 1.5,
        ),
        boxShadow: [
          BoxShadow(
            color: color.withOpacity(0.15),
            blurRadius: 20,
            offset: const Offset(0, 6),
            spreadRadius: 0,
          ),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.all(20.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Text(
                    title,
                    style: Theme.of(context).textTheme.titleSmall?.copyWith(
                      color: AppTheme.textSecondary,
                      fontWeight: FontWeight.w600,
                      fontSize: 13,
                      letterSpacing: 0.2,
                    ),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
                const SizedBox(width: 8),
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [
                        color.withOpacity(0.25),
                        color.withOpacity(0.15),
                      ],
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                    ),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: color.withOpacity(0.3),
                      width: 1.5,
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: color.withOpacity(0.2),
                        blurRadius: 8,
                        offset: const Offset(0, 2),
                      ),
                    ],
                  ),
                  child: Icon(icon, color: color, size: 28),
                ),
              ],
            ),
            const SizedBox(height: 16),
            Text(
              value,
              style: Theme.of(context).textTheme.headlineLarge?.copyWith(
                fontWeight: FontWeight.bold,
                color: color,
                fontSize: 28,
                letterSpacing: -0.5,
              ),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
            const SizedBox(height: 8),
            Text(
              subtitle,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: AppTheme.textSecondary,
                fontSize: 12,
                letterSpacing: 0.2,
              ),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
          ],
        ),
      ),
    );
  }
  
  Widget _buildQuickActions(BuildContext context, bool isAdmin, bool isManagerOrAdmin) {
    final actions = <Map<String, dynamic>>[];
    
    if (isManagerOrAdmin) {
      actions.addAll([
        {
          'title': 'Add Employee',
          'description': 'Create new profile',
          'icon': Icons.person_add_rounded,
          'route': '/employees',
          'color': AppTheme.primaryColor,
        },
        {
          'title': 'Create Shift',
          'description': 'Set up template',
          'icon': Icons.schedule_rounded,
          'route': '/shifts/templates',
          'color': AppTheme.secondaryColor,
        },
        {
          'title': 'Log Attendance',
          'description': 'Manual entry',
          'icon': Icons.access_time_rounded,
          'route': '/attendance',
          'color': AppTheme.successColor,
        },
        {
          'title': 'View Reports',
          'description': 'Analytics & insights',
          'icon': Icons.analytics_rounded,
          'route': '/reports',
          'color': AppTheme.infoColor,
        },
      ]);
    } else {
      actions.addAll([
        {
          'title': 'New Expense',
          'description': 'Submit claim',
          'icon': Icons.receipt_rounded,
          'route': '/expenses/new',
          'color': AppTheme.primaryColor,
        },
        {
          'title': 'Request Leave',
          'description': 'Apply for leave',
          'icon': Icons.flight_takeoff_rounded,
          'route': '/leave/new',
          'color': AppTheme.infoColor,
        },
        {
          'title': 'View Schedule',
          'description': 'Check shifts',
          'icon': Icons.calendar_today_rounded,
          'route': '/shifts',
          'color': AppTheme.successColor,
        },
        {
          'title': 'My Reports',
          'description': 'View reports',
          'icon': Icons.assessment_rounded,
          'route': '/reports',
          'color': AppTheme.secondaryColor,
        },
      ]);
    }
    
    return GridView.count(
      crossAxisCount: 2,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      crossAxisSpacing: 16,
      mainAxisSpacing: 16,
      childAspectRatio: 1.2,
      children: actions.map((action) {
        return Container(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              colors: [
                (action['color'] as Color).withOpacity(0.1),
                (action['color'] as Color).withOpacity(0.05),
              ],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
            borderRadius: BorderRadius.circular(20),
            border: Border.all(
              color: (action['color'] as Color).withOpacity(0.25),
              width: 1.5,
            ),
            boxShadow: [
              BoxShadow(
                color: (action['color'] as Color).withOpacity(0.1),
                blurRadius: 12,
                offset: const Offset(0, 4),
                spreadRadius: 0,
              ),
            ],
          ),
          child: Material(
            color: Colors.transparent,
            child: InkWell(
              onTap: () => context.push(action['route'] as String),
              borderRadius: BorderRadius.circular(20),
              child: Padding(
                padding: const EdgeInsets.all(14.0),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          colors: [
                            (action['color'] as Color).withOpacity(0.2),
                            (action['color'] as Color).withOpacity(0.1),
                          ],
                        ),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: (action['color'] as Color).withOpacity(0.3),
                          width: 1.5,
                        ),
                        boxShadow: [
                          BoxShadow(
                            color: (action['color'] as Color).withOpacity(0.15),
                            blurRadius: 8,
                            offset: const Offset(0, 2),
                          ),
                        ],
                      ),
                      child: Icon(
                        action['icon'] as IconData,
                        color: action['color'] as Color,
                        size: 22,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Text(
                            action['title'] as String,
                            style: Theme.of(context).textTheme.titleMedium?.copyWith(
                              fontWeight: FontWeight.bold,
                              fontSize: 14,
                              color: AppTheme.textPrimary,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          const SizedBox(height: 2),
                          Text(
                            action['description'] as String,
                            style: Theme.of(context).textTheme.bodySmall?.copyWith(
                              color: AppTheme.textSecondary,
                              fontSize: 10,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        );
      }).toList(),
    );
  }
  
  Widget _buildAttendanceChart(BuildContext context, WidgetRef ref, bool isAdmin, bool isManagerOrAdmin) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: AppTheme.cardColor,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: AppTheme.borderColor.withOpacity(0.5),
          width: 1.5,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.05),
            blurRadius: 20,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Attendance Overview',
                style: Theme.of(context).textTheme.titleLarge?.copyWith(
                  fontWeight: FontWeight.bold,
                  color: AppTheme.textPrimary,
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                decoration: BoxDecoration(
                  color: AppTheme.primaryColor.withOpacity(0.1),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Text(
                  'This Week',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: AppTheme.primaryColor,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 24),
          const SizedBox(
            height: 200,
            child: Center(
              child: Text(
                'Chart visualization coming soon',
                style: TextStyle(
                  color: AppTheme.textSecondary,
                  fontSize: 14,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
  
  Widget _buildUpcomingShifts(BuildContext context, WidgetRef ref, bool isAdmin, bool isManagerOrAdmin) {
    final today = DateTime.now();
    final todayStr = AppDateUtils.DateUtils.formatDate(today);
    final params = {'startDate': todayStr, 'endDate': todayStr};
    
    final myShifts = ref.watch(myShiftsProvider(params));
    final allShifts = ref.watch(allShiftsProvider(params));
    
    final shifts = isAdmin || isManagerOrAdmin ? allShifts : myShifts;
    
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: AppTheme.cardColor,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: AppTheme.borderColor.withOpacity(0.5),
          width: 1.5,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.05),
            blurRadius: 20,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                isAdmin || isManagerOrAdmin ? "Today's Shifts" : 'My Shifts Today',
                style: Theme.of(context).textTheme.titleLarge?.copyWith(
                  fontWeight: FontWeight.bold,
                  color: AppTheme.textPrimary,
                ),
              ),
              TextButton(
                onPressed: () => context.push('/shifts'),
                child: const Text('View All'),
              ),
            ],
          ),
          const SizedBox(height: 16),
          shifts.when(
            data: (shiftsList) {
              if (shiftsList.isEmpty) {
                return const Padding(
                  padding: EdgeInsets.symmetric(vertical: 24),
                  child: Center(
                    child: Text(
                      'No shifts scheduled for today',
                      style: TextStyle(
                        color: AppTheme.textSecondary,
                        fontSize: 14,
                      ),
                    ),
                  ),
                );
              }
              
              final todayShifts = shiftsList.take(3).toList();
              
              return Column(
                children: todayShifts.map((shift) {
                  return Container(
                    margin: const EdgeInsets.only(bottom: 12),
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: AppTheme.backgroundColor,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(
                        color: AppTheme.borderColor.withOpacity(0.3),
                        width: 1,
                      ),
                    ),
                    child: Row(
                      children: [
                        Container(
                          width: 4,
                          height: 48,
                          decoration: BoxDecoration(
                            color: AppTheme.primaryColor,
                            borderRadius: BorderRadius.circular(2),
                          ),
                        ),
                        const SizedBox(width: 16),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                shift.templateName ?? 'Shift',
                                style: const TextStyle(
                                  fontWeight: FontWeight.bold,
                                  fontSize: 16,
                                  color: AppTheme.textPrimary,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                '${shift.startTime} - ${shift.endTime}',
                                style: const TextStyle(
                                  color: AppTheme.textSecondary,
                                  fontSize: 14,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const Icon(
                          Icons.access_time_rounded,
                          color: AppTheme.primaryColor,
                          size: 24,
                        ),
                      ],
                    ),
                  );
                }).toList(),
              );
            },
            loading: () => const Center(
              child: Padding(
                padding: EdgeInsets.all(24),
                child: CircularProgressIndicator(),
              ),
            ),
            error: (error, stack) => const Center(
              child: Padding(
                padding: EdgeInsets.all(24),
                child: Text(
                  'Failed to load shifts',
                  style: TextStyle(
                    color: AppTheme.errorColor,
                    fontSize: 14,
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
  
  Widget _buildLeaveOverview(BuildContext context, WidgetRef ref, bool isAdmin, bool isManagerOrAdmin) {
    if (isAdmin || isManagerOrAdmin) {
      final pendingLeaves = ref.watch(leaveRequestsProvider('pending'));
      
      return Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: AppTheme.cardColor,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: AppTheme.borderColor.withOpacity(0.5),
            width: 1.5,
          ),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.05),
              blurRadius: 20,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Pending Leave Requests',
                  style: Theme.of(context).textTheme.titleLarge?.copyWith(
                    fontWeight: FontWeight.bold,
                    color: AppTheme.textPrimary,
                  ),
                ),
                TextButton(
                  onPressed: () => context.push('/leave'),
                  child: const Text('View All'),
                ),
              ],
            ),
            const SizedBox(height: 16),
            pendingLeaves.when(
              data: (leaves) {
                if (leaves.isEmpty) {
                  return const Padding(
                    padding: EdgeInsets.symmetric(vertical: 24),
                    child: Center(
                      child: Text(
                        'No pending leave requests',
                        style: TextStyle(
                          color: AppTheme.textSecondary,
                          fontSize: 14,
                        ),
                      ),
                    ),
                  );
                }
                
                final recentLeaves = leaves.take(3).toList();
                
                return Column(
                  children: recentLeaves.map((leave) {
                    return Container(
                      margin: const EdgeInsets.only(bottom: 12),
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: AppTheme.backgroundColor,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(
                          color: AppTheme.borderColor.withOpacity(0.3),
                          width: 1,
                        ),
                      ),
                      child: Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: AppTheme.warningColor.withOpacity(0.1),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: const Icon(
                              Icons.flight_takeoff_rounded,
                              color: AppTheme.warningColor,
                              size: 24,
                            ),
                          ),
                          const SizedBox(width: 16),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  leave.employee?.fullName ?? 'Employee',
                                  style: const TextStyle(
                                    fontWeight: FontWeight.bold,
                                    fontSize: 16,
                                    color: AppTheme.textPrimary,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  () {
                                    final start = AppDateUtils.DateUtils.parseDate(leave.startDate);
                                    final end = AppDateUtils.DateUtils.parseDate(leave.endDate);
                                    if (start != null && end != null) {
                                      return '${AppDateUtils.DateUtils.formatDisplayDate(start)} - ${AppDateUtils.DateUtils.formatDisplayDate(end)}';
                                    }
                                    return '${leave.startDate} - ${leave.endDate}';
                                  }(),
                                  style: const TextStyle(
                                    color: AppTheme.textSecondary,
                                    fontSize: 14,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                            decoration: BoxDecoration(
                              color: AppTheme.warningColor.withOpacity(0.1),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: const Text(
                              'Pending',
                              style: TextStyle(
                                color: AppTheme.warningColor,
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                        ],
                      ),
                    );
                  }).toList(),
                );
              },
              loading: () => const Center(
                child: Padding(
                  padding: EdgeInsets.all(24),
                  child: CircularProgressIndicator(),
                ),
              ),
              error: (error, stack) => const Center(
                child: Padding(
                  padding: EdgeInsets.all(24),
                  child: Text(
                    'Failed to load leave requests',
                    style: TextStyle(
                      color: AppTheme.errorColor,
                      fontSize: 14,
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      );
    } else {
      final leaveBalance = ref.watch(leaveBalanceProvider);
      
      return Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: AppTheme.cardColor,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: AppTheme.borderColor.withOpacity(0.5),
            width: 1.5,
          ),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.05),
              blurRadius: 20,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Leave Balance',
                  style: Theme.of(context).textTheme.titleLarge?.copyWith(
                    fontWeight: FontWeight.bold,
                    color: AppTheme.textPrimary,
                  ),
                ),
                TextButton(
                  onPressed: () => context.push('/leave'),
                  child: const Text('View All'),
                ),
              ],
            ),
            const SizedBox(height: 16),
            leaveBalance.when(
              data: (balance) {
                if (balance.isEmpty) {
                  return const Padding(
                    padding: EdgeInsets.symmetric(vertical: 24),
                    child: Center(
                      child: Text(
                        'No leave balance available',
                        style: TextStyle(
                          color: AppTheme.textSecondary,
                          fontSize: 14,
                        ),
                      ),
                    ),
                  );
                }
                
                return Column(
                  children: balance.take(3).map((item) {
                    final used = item.used;
                    final total = item.total;
                    final remaining = item.remaining; // Use the remaining field from API
                    final percentage = total > 0 ? (used / total) : 0.0;
                    
                    return Container(
                      margin: const EdgeInsets.only(bottom: 12),
                      padding: const EdgeInsets.all(18),
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          colors: [
                            AppTheme.infoColor.withOpacity(0.08),
                            AppTheme.infoColor.withOpacity(0.03),
                          ],
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                        ),
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(
                          color: AppTheme.infoColor.withOpacity(0.2),
                          width: 1.5,
                        ),
                        boxShadow: [
                          BoxShadow(
                            color: AppTheme.infoColor.withOpacity(0.1),
                            blurRadius: 8,
                            offset: const Offset(0, 2),
                          ),
                        ],
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Container(
                                padding: const EdgeInsets.all(10),
                                decoration: BoxDecoration(
                                  color: AppTheme.infoColor.withOpacity(0.15),
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                child: const Icon(
                                  Icons.flight_takeoff_rounded,
                                  color: AppTheme.infoColor,
                                  size: 20,
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      item.leaveTypeName,
                                      style: const TextStyle(
                                        fontWeight: FontWeight.bold,
                                        fontSize: 16,
                                        color: AppTheme.textPrimary,
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    const Text(
                                      'Leave Balance',
                                      style: TextStyle(
                                        color: AppTheme.textSecondary,
                                        fontSize: 12,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 20),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    '${remaining.toInt()}',
                                    style: Theme.of(context).textTheme.displaySmall?.copyWith(
                                      fontWeight: FontWeight.bold,
                                      color: AppTheme.infoColor,
                                      fontSize: 32,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  const Text(
                                    'days remaining',
                                    style: TextStyle(
                                      color: AppTheme.textSecondary,
                                      fontSize: 12,
                                    ),
                                  ),
                                ],
                              ),
                              Column(
                                crossAxisAlignment: CrossAxisAlignment.end,
                                children: [
                                  Text(
                                    '${used.toInt()} / ${total.toInt()}',
                                    style: Theme.of(context).textTheme.titleLarge?.copyWith(
                                      fontWeight: FontWeight.bold,
                                      color: AppTheme.textPrimary,
                                      fontSize: 18,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  const Text(
                                    'used / total',
                                    style: TextStyle(
                                      color: AppTheme.textSecondary,
                                      fontSize: 12,
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                          const SizedBox(height: 16),
                          ClipRRect(
                            borderRadius: BorderRadius.circular(8),
                            child: LinearProgressIndicator(
                              value: percentage,
                              minHeight: 10,
                              backgroundColor: AppTheme.borderColor.withOpacity(0.2),
                              valueColor: AlwaysStoppedAnimation<Color>(
                                percentage > 0.8 
                                    ? AppTheme.errorColor
                                    : percentage > 0.5
                                        ? AppTheme.warningColor
                                        : AppTheme.successColor,
                              ),
                            ),
                          ),
                        ],
                      ),
                    );
                  }).toList(),
                );
              },
              loading: () => const Center(
                child: Padding(
                  padding: EdgeInsets.all(24),
                  child: CircularProgressIndicator(),
                ),
              ),
              error: (error, stack) => const Center(
                child: Padding(
                  padding: EdgeInsets.all(24),
                  child: Text(
                    'Failed to load leave balance',
                    style: TextStyle(
                      color: AppTheme.errorColor,
                      fontSize: 14,
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      );
    }
  }
}
