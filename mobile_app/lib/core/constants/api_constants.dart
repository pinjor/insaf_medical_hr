class ApiConstants {
  // Base URL - IMPORTANT: Update this based on your setup!
  //
  // For Android Emulator: http://10.0.2.2:3001/api
  // For iOS Simulator: http://localhost:3001/api
  // For Physical Device: http://YOUR_COMPUTER_IP:3001/api
  //   - Find your computer's IP: Windows: ipconfig | findstr IPv4
  //   - Example: http://192.168.1.100:3001/api
  //   - Make sure your phone and computer are on the same WiFi network
  //   - Make sure your backend server is running and accessible
  //
  // TODO: Replace with your actual backend URL
  // Your computer's IP: 10.10.0.185 (update if changed)
  // For Physical Device: Use http://10.10.0.185:3001/api
  // For Android Emulator: Use http://10.0.2.2:3001/api
  static const String baseUrl = 'http://10.10.0.185:3001/api';

  // Auth endpoints
  static const String login = '/auth/login';
  static const String register = '/auth/register';
  static const String changePassword = '/auth/change-password';

  // Employee endpoints
  static const String employees = '/employees';
  static String employeeById(String id) => '/employees/$id';
  static String employeeByUserId(String userId) => '/employees/user/$userId';

  // Attendance endpoints
  static const String attendance = '/attendance';
  static const String clockIn = '/attendance/clock-in';
  static const String clockOut = '/attendance/clock-out';
  static String attendanceByDate(String date) => '/attendance/date/$date';
  static String attendanceByEmployee(String employeeId) =>
      '/attendance/employee/$employeeId';

  // Attendance Corrections
  static const String attendanceCorrections = '/attendance-corrections';
  static const String myCorrectionRequests =
      '/attendance-corrections/my-requests';
  static const String pendingCorrections = '/attendance-corrections/pending';
  static String approveCorrection(String id) =>
      '/attendance-corrections/$id/approve';
  static String rejectCorrection(String id) =>
      '/attendance-corrections/$id/reject';
  static String cancelCorrection(String id) =>
      '/attendance-corrections/$id/cancel';

  // Shift endpoints
  static const String shifts = '/shifts';
  static String shiftsByEmployee(String id) => '/shifts/employee/$id';
  static const String shiftTemplates = '/shifts/templates';
  static String shiftTemplateById(String id) => '/shifts/templates/$id';
  static const String bulkAssignShifts = '/shifts/bulk';
  static String shiftById(String id) => '/shifts/$id';

  // Leave endpoints
  static const String leave = '/leave';
  static const String leaveRequests = '/leave/requests';
  static const String leaveBalance = '/leave/balance';
  static String leaveBalanceByEmployee(String employeeId) =>
      '/leave/balance/$employeeId';
  static String leaveRequestById(String id) => '/leave/requests/$id';
  static String approveLeave(String id) => '/leave/requests/$id/approve';
  static String rejectLeave(String id) => '/leave/requests/$id/reject';

  // Expense endpoints
  static const String expenses = '/expenses';
  static const String expenseCategories = '/expenses/categories';
  static String expenseById(String id) => '/expenses/$id';
  static String updateExpenseStatus(String id) => '/expenses/$id/status';

  // Reports endpoints
  static const String reports = '/reports';
  static const String attendanceReport = '/reports/attendance';
  static const String expenseReport = '/reports/expenses';
  static const String leaveReport = '/reports/leave';
  static const String overviewReport = '/reports/overview';
  static const String departmentDistribution =
      '/reports/department-distribution';

  // Dashboard endpoints
  static const String dashboard = '/dashboard';

  // Notifications endpoints
  static const String notifications = '/notifications';
  static const String unreadCount = '/notifications/unread-count';
  static String markAsRead(String id) => '/notifications/$id/read';
  static const String markAllAsRead = '/notifications/read-all';
  static String deleteNotification(String id) => '/notifications/$id';

  // Settings endpoints
  static const String settings = '/settings';
  static String settingByKey(String key) => '/settings/$key';

  // Attendance edit endpoints
  static String attendanceById(String id) => '/attendance/$id';
}
