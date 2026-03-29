class AppConstants {
  // App Info
  static const String appName = 'Workforce Management';
  static const String appVersion = '1.0.0';
  
  // Storage Keys
  static const String tokenKey = 'auth_token';
  static const String userKey = 'user_data';
  static const String rememberMeKey = 'remember_me';
  
  // Date Formats
  static const String dateFormat = 'yyyy-MM-dd';
  static const String dateTimeFormat = 'yyyy-MM-dd HH:mm:ss';
  static const String displayDateFormat = 'MMM dd, yyyy';
  static const String displayTimeFormat = 'hh:mm a';
  
  // Pagination
  static const int defaultPageSize = 20;
  static const int maxPageSize = 100;
  
  // Location
  static const double defaultLatitude = 23.8103; // Dhaka
  static const double defaultLongitude = 90.4125;
  static const double locationAccuracy = 50.0; // meters
  
  // Currency
  static const String currencySymbol = '৳';
  static const String currencyCode = 'BDT';
  
  // Roles
  static const String roleAdmin = 'admin';
  static const String roleManager = 'manager';
  static const String roleEmployee = 'employee';
  
  // Status
  static const String statusPending = 'pending';
  static const String statusApproved = 'approved';
  static const String statusRejected = 'rejected';
  static const String statusPaid = 'paid';
  
  // Attendance Status
  static const String attendancePresent = 'present';
  static const String attendanceAbsent = 'absent';
  static const String attendanceLate = 'late';
  static const String attendanceLeave = 'leave';
  static const String attendanceHalfDay = 'half-day';
  static const String attendanceEarlyLeave = 'early-leave';
  static const String attendanceHoliday = 'holiday';
  static const String attendanceWeeklyOff = 'weekly-off';
}
