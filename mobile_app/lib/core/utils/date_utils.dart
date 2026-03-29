import 'package:intl/intl.dart';
// Note: timezone package removed as it's not needed for basic date operations

class DateUtils {
  static final DateFormat _dateFormat = DateFormat('yyyy-MM-dd');
  static final DateFormat _dateTimeFormat = DateFormat('yyyy-MM-dd HH:mm:ss');
  static final DateFormat _displayDateFormat = DateFormat('MMM dd, yyyy');
  static final DateFormat _displayTimeFormat = DateFormat('hh:mm a');
  static final DateFormat _displayDateTimeFormat =
      DateFormat('MMM dd, yyyy hh:mm a');

  // Format date to API format (yyyy-MM-dd)
  static String formatDate(DateTime date) {
    return _dateFormat.format(date);
  }

  // Format datetime to API format
  static String formatDateTime(DateTime dateTime) {
    return _dateTimeFormat.format(dateTime);
  }

  // Format date for display
  static String formatDisplayDate(DateTime date) {
    return _displayDateFormat.format(date);
  }

  // Format time for display
  static String formatDisplayTime(DateTime dateTime) {
    return _displayTimeFormat.format(dateTime);
  }

  // Format datetime for display
  static String formatDisplayDateTime(DateTime dateTime) {
    return _displayDateTimeFormat.format(dateTime);
  }

  // Parse date from API format
  static DateTime? parseDate(String dateString) {
    try {
      return _dateFormat.parse(dateString);
    } catch (e) {
      return null;
    }
  }

  // Parse datetime from API format
  static DateTime? parseDateTime(String dateTimeString) {
    try {
      return _dateTimeFormat.parse(dateTimeString);
    } catch (e) {
      return null;
    }
  }

  // Get today's date
  static DateTime today() {
    return DateTime.now();
  }

  // Get start of day
  static DateTime startOfDay(DateTime date) {
    return DateTime(date.year, date.month, date.day);
  }

  // Get end of day
  static DateTime endOfDay(DateTime date) {
    return DateTime(date.year, date.month, date.day, 23, 59, 59);
  }

  // Check if date is today
  static bool isToday(DateTime date) {
    final today = startOfDay(DateTime.now());
    final checkDate = startOfDay(date);
    return today.isAtSameMomentAs(checkDate);
  }

  // Check if date is in the past
  static bool isPast(DateTime date) {
    return date.isBefore(DateTime.now());
  }

  // Check if date is in the future
  static bool isFuture(DateTime date) {
    return date.isAfter(DateTime.now());
  }

  // Get days difference
  static int daysDifference(DateTime date1, DateTime date2) {
    return date2.difference(date1).inDays;
  }

  // Get month name
  static String getMonthName(DateTime date) {
    return DateFormat('MMMM').format(date);
  }

  // Get week day name
  static String getWeekDayName(DateTime date) {
    return DateFormat('EEEE').format(date);
  }
}
