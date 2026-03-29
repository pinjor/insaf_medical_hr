class ApiConstants {
  // Base URL - Update this to match your backend URL
  // For Android Emulator: use 'http://10.0.2.2:3001/api'
  // For iOS Simulator: use 'http://localhost:3001/api'
  // For Physical Device: use 'http://YOUR_COMPUTER_IP:3001/api'
  static const String baseUrl = 'http://10.0.2.2:3001/api';
  
  // Auth endpoints
  static const String login = '/auth/login';
  static const String register = '/auth/register';
  static const String logout = '/auth/logout';
  static const String changePassword = '/auth/change-password';
  static const String currentUser = '/auth/me';
  
  // Employee endpoints
  static const String employees = '/employees';
  static String employeeById(String id) => '$employees/$id';
  static String employeeByUserId(String userId) => '$employees/user/$userId';
  static const String subordinates = '/employees/subordinates';
  
  // Attendance endpoints
  static const String attendance = '/attendance';
  static String attendanceByDate(String date) => '$attendance/date/$date';
  static const String clockIn = '$attendance/clock-in';
  static const String clockOut = '$attendance/clock-out';
  static String myAttendance(String? startDate, String? endDate) {
    if (startDate != null && endDate != null) {
      return '$attendance/my?startDate=$startDate&endDate=$endDate';
    }
    return '$attendance/my';
  }
  
  // Attendance Corrections
  static const String attendanceCorrections = '/attendance-corrections';
  static const String myCorrectionRequests = '$attendanceCorrections/my-requests';
  static const String pendingCorrections = '$attendanceCorrections/pending';
  static String approveCorrection(String id) => '$attendanceCorrections/$id/approve';
  static String rejectCorrection(String id) => '$attendanceCorrections/$id/reject';
  static String cancelCorrection(String id) => '$attendanceCorrections/$id/cancel';
  
  // Shift endpoints
  static const String shifts = '/shifts';
  static String shiftsByEmployee(String employeeId, {String? startDate, String? endDate}) {
    String url = '$shifts/employee/$employeeId';
    if (startDate != null && endDate != null) {
      url += '?startDate=$startDate&endDate=$endDate';
    }
    return url;
  }
  static String myShifts(String? startDate, String? endDate) {
    if (startDate != null && endDate != null) {
      return '$shifts/my?startDate=$startDate&endDate=$endDate';
    }
    return '$shifts/my';
  }
  static String allShifts({String? startDate, String? endDate}) {
    if (startDate != null && endDate != null) {
      return '$shifts?startDate=$startDate&endDate=$endDate';
    }
    return shifts;
  }
  
  // Leave endpoints
  static const String leave = '/leave';
  static const String leaveBalance = '$leave/balance';
  static const String leaveRequests = '$leave/requests';
  static String leaveRequestById(String id) => '$leaveRequests/$id';
  static String approveLeave(String id) => '$leaveRequests/$id/approve';
  static String rejectLeave(String id) => '$leaveRequests/$id/reject';
  
  // Expense endpoints
  static const String expenses = '/expenses';
  static String expenseById(String id) => '$expenses/$id';
  static String updateExpenseStatus(String id) => '$expenses/$id/status';
  static const String expenseCategories = '/expenses/categories';
  
  // Notification endpoints
  static const String notifications = '/notifications';
  static const String unreadCount = '$notifications/unread-count';
  static String markAsRead(String id) => '$notifications/$id/read';
  static const String markAllAsRead = '$notifications/read-all';
  static String deleteNotification(String id) => '$notifications/$id';
  
  // Report endpoints
  static const String attendanceReport = '/reports/attendance';
  static const String expenseReport = '/reports/expenses';
  static const String leaveReport = '/reports/leave';
  static const String overviewReport = '/reports/overview';
  static const String departmentDistribution = '/reports/department-distribution';
  
  // Dashboard
  static const String dashboard = '/dashboard';
}
