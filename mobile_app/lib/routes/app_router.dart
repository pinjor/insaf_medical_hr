import 'package:go_router/go_router.dart';
import '../presentation/screens/auth/login_screen.dart';
import '../presentation/screens/auth/signup_screen.dart';
import '../presentation/screens/dashboard/dashboard_screen.dart';
import '../presentation/screens/attendance/attendance_screen.dart';
import '../presentation/screens/attendance/punch_clock_screen.dart';
import '../presentation/screens/attendance/correction_request_form_screen.dart';
import '../presentation/screens/shifts/shifts_screen.dart';
import '../presentation/screens/leave/leave_screen.dart';
import '../presentation/screens/leave/create_leave_request_screen.dart';
import '../presentation/screens/expenses/expenses_screen.dart';
import '../presentation/screens/expenses/create_expense_screen.dart';
import '../presentation/screens/employees/employees_screen.dart';
import '../presentation/screens/employees/employee_detail_screen.dart';
import '../presentation/screens/employees/create_employee_screen.dart';
import '../presentation/screens/reports/reports_screen.dart';
import '../presentation/screens/reports/attendance_report_screen.dart';
import '../presentation/screens/reports/expense_report_screen.dart';
import '../presentation/screens/reports/leave_report_screen.dart';
import '../presentation/screens/reports/overview_report_screen.dart';
import '../presentation/screens/profile/profile_screen.dart';
import '../presentation/screens/profile/edit_profile_screen.dart';
import '../presentation/screens/profile/change_password_screen.dart';
import '../presentation/screens/settings/settings_screen.dart';
import '../presentation/screens/notifications/notifications_screen.dart';
import '../presentation/screens/shifts/shift_templates_screen.dart';
import '../presentation/providers/auth_provider.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

final routerProvider = Provider<GoRouter>((ref) {
  final authState = ref.watch(authStateProvider);
  final isAuthenticated = authState.user != null;

  return GoRouter(
    initialLocation: isAuthenticated ? '/dashboard' : '/login',
    redirect: (context, state) {
      final isLoggedIn = isAuthenticated;
      final isLoggingIn = state.matchedLocation == '/login' ||
          state.matchedLocation == '/signup';

      if (!isLoggedIn && !isLoggingIn) {
        return '/login';
      }
      if (isLoggedIn && isLoggingIn) {
        return '/dashboard';
      }
      return null;
    },
    routes: [
      GoRoute(
        path: '/login',
        builder: (context, state) => const LoginScreen(),
      ),
      GoRoute(
        path: '/signup',
        builder: (context, state) => const SignupScreen(),
      ),
      GoRoute(
        path: '/dashboard',
        builder: (context, state) => const DashboardScreen(),
      ),
      GoRoute(
        path: '/attendance',
        builder: (context, state) => const AttendanceScreen(),
      ),
      GoRoute(
        path: '/shifts',
        builder: (context, state) => const ShiftsScreen(),
      ),
      GoRoute(
        path: '/shifts/templates',
        builder: (context, state) => const ShiftTemplatesScreen(),
      ),
      GoRoute(
        path: '/leave',
        builder: (context, state) => const LeaveScreen(),
      ),
      GoRoute(
        path: '/expenses',
        builder: (context, state) => const ExpensesScreen(),
      ),
      GoRoute(
        path: '/employees',
        builder: (context, state) => const EmployeesScreen(),
      ),
      GoRoute(
        path: '/reports',
        builder: (context, state) => const ReportsScreen(),
      ),
      GoRoute(
        path: '/reports/attendance',
        builder: (context, state) => const AttendanceReportScreen(),
      ),
      GoRoute(
        path: '/reports/expense',
        builder: (context, state) => const ExpenseReportScreen(),
      ),
      GoRoute(
        path: '/reports/leave',
        builder: (context, state) => const LeaveReportScreen(),
      ),
      GoRoute(
        path: '/reports/overview',
        builder: (context, state) => const OverviewReportScreen(),
      ),
      GoRoute(
        path: '/profile',
        builder: (context, state) => const ProfileScreen(),
      ),
      GoRoute(
        path: '/settings',
        builder: (context, state) => const SettingsScreen(),
      ),
      // Attendance routes
      GoRoute(
        path: '/attendance/punch-clock',
        builder: (context, state) => const PunchClockScreen(),
      ),
      GoRoute(
        path: '/attendance/correction-request',
        builder: (context, state) => const CorrectionRequestFormScreen(),
      ),
      // Leave routes
      GoRoute(
        path: '/leave/new',
        builder: (context, state) => const CreateLeaveRequestScreen(),
      ),
      // Expense routes
      GoRoute(
        path: '/expenses/new',
        builder: (context, state) => const CreateExpenseScreen(),
      ),
      // Employee routes
      GoRoute(
        path: '/employees/new',
        builder: (context, state) => const CreateEmployeeScreen(),
      ),
      GoRoute(
        path: '/employees/:id',
        builder: (context, state) {
          final id = state.pathParameters['id']!;
          return EmployeeDetailScreen(employeeId: id);
        },
      ),
      // Profile routes
      GoRoute(
        path: '/profile/edit',
        builder: (context, state) => const EditProfileScreen(),
      ),
      GoRoute(
        path: '/profile/change-password',
        builder: (context, state) => const ChangePasswordScreen(),
      ),
      // Notifications
      GoRoute(
        path: '/notifications',
        builder: (context, state) => const NotificationsScreen(),
      ),
    ],
  );
});
