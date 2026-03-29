import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class AppTheme {
  // Convert HSL to Flutter Color
  // HSL(217, 91%, 35%) = Primary Blue
  static const Color primaryColor = Color(0xFF0D4A8C); // hsl(217, 91%, 35%)
  
  // HSL(180, 55%, 40%) = Secondary Teal
  static const Color secondaryColor = Color(0xFF2D9A7A); // hsl(180, 55%, 40%)
  
  // HSL(142, 71%, 45%) = Success Green
  static const Color successColor = Color(0xFF22C55E); // hsl(142, 71%, 45%)
  
  // HSL(38, 92%, 50%) = Warning Orange
  static const Color warningColor = Color(0xFFF59E0B); // hsl(38, 92%, 50%)
  
  // HSL(0, 84%, 60%) = Destructive Red
  static const Color errorColor = Color(0xFFEF4444); // hsl(0, 84%, 60%)
  
  // HSL(199, 89%, 48%) = Info Blue
  static const Color infoColor = Color(0xFF06B6D4); // hsl(199, 89%, 48%)
  
  // HSL(180, 55%, 45%) = Accent Teal
  static const Color accentColor = Color(0xFF34B5A0); // hsl(180, 55%, 45%)
  
  // Background Colors
  // HSL(210, 20%, 98%) = Background
  static const Color backgroundColor = Color(0xFFF8F9FA); // hsl(210, 20%, 98%)
  
  // HSL(0, 0%, 100%) = Card/Surface
  static const Color surfaceColor = Color(0xFFFFFFFF);
  static const Color cardColor = Color(0xFFFFFFFF);
  
  // HSL(210, 20%, 94%) = Muted
  static const Color mutedColor = Color(0xFFE8EAED); // hsl(210, 20%, 94%)
  
  // Text Colors
  // HSL(222, 47%, 11%) = Foreground/Primary Text
  static const Color textPrimary = Color(0xFF0F172A); // hsl(222, 47%, 11%)
  
  // HSL(215, 16%, 47%) = Muted Foreground/Secondary Text
  static const Color textSecondary = Color(0xFF64748B); // hsl(215, 16%, 47%)
  
  // HSL(215, 20%, 65%) = Tertiary Text (for dark mode reference)
  static const Color textTertiary = Color(0xFF94A3B8);
  
  // Border Colors
  // HSL(214, 32%, 91%) = Border
  static const Color borderColor = Color(0xFFE2E8F0); // hsl(214, 32%, 91%)
  static const Color dividerColor = Color(0xFFE2E8F0);
  
  // Input Colors
  static const Color inputColor = Color(0xFFE2E8F0);
  
  // Status Colors (matching web app)
  static const Color pendingColor = warningColor;
  static const Color approvedColor = successColor;
  static const Color rejectedColor = errorColor;
  static const Color paidColor = primaryColor;
  
  // Sidebar Colors (for reference, mobile uses bottom nav)
  static const Color sidebarBackground = Color(0xFF0F172A); // hsl(222, 47%, 11%)
  static const Color sidebarForeground = Color(0xFFE8EAED); // hsl(210, 40%, 90%)
  static const Color sidebarPrimary = Color(0xFF34B5A0); // hsl(180, 55%, 50%)
  
  // Light Theme - Matching Web App
  static ThemeData lightTheme = ThemeData(
    useMaterial3: true,
    colorScheme: const ColorScheme.light(
      primary: primaryColor,
      secondary: secondaryColor,
      tertiary: accentColor,
      error: errorColor,
      surface: surfaceColor,
      onPrimary: Color(0xFFF8F9FA), // hsl(210, 40%, 98%)
      onSecondary: Color(0xFFF8F9FA),
      onError: Color(0xFFF8F9FA),
      onSurface: textPrimary,
    ),
    scaffoldBackgroundColor: backgroundColor,
    cardTheme: CardThemeData(
      color: cardColor,
      elevation: 0,
      shadowColor: Colors.black.withOpacity(0.05),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12), // 0.75rem (rounded-lg)
        side: const BorderSide(color: borderColor, width: 1),
      ),
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
    ),
    appBarTheme: AppBarTheme(
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      backgroundColor: surfaceColor,
      foregroundColor: textPrimary,
      surfaceTintColor: Colors.transparent,
      shadowColor: Colors.transparent,
      titleTextStyle: GoogleFonts.inter(
        color: textPrimary,
        fontSize: 20,
        fontWeight: FontWeight.w600,
        letterSpacing: -0.5,
      ),
      iconTheme: const IconThemeData(
        color: textPrimary,
        size: 24,
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: surfaceColor,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: inputColor, width: 1),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: inputColor, width: 1),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: primaryColor, width: 2),
      ),
      errorBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: errorColor, width: 1),
      ),
      focusedErrorBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: errorColor, width: 2),
      ),
      labelStyle: TextStyle(
        color: textSecondary,
        fontSize: 14,
        fontWeight: FontWeight.w400,
        fontFamily: GoogleFonts.inter().fontFamily,
      ),
      hintStyle: TextStyle(
        color: textSecondary,
        fontSize: 14,
        fontFamily: GoogleFonts.inter().fontFamily,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: primaryColor,
        foregroundColor: const Color(0xFFF8F9FA),
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
        ),
        elevation: 0,
        textStyle: TextStyle(
          fontSize: 14,
          fontWeight: FontWeight.w500,
          fontFamily: GoogleFonts.inter().fontFamily,
        ),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: primaryColor,
        textStyle: TextStyle(
          fontSize: 14,
          fontWeight: FontWeight.w500,
          fontFamily: GoogleFonts.inter().fontFamily,
        ),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: primaryColor,
        side: const BorderSide(color: borderColor, width: 1),
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
        ),
        textStyle: TextStyle(
          fontSize: 14,
          fontWeight: FontWeight.w500,
          fontFamily: GoogleFonts.inter().fontFamily,
        ),
      ),
    ),
    chipTheme: ChipThemeData(
      backgroundColor: mutedColor,
      deleteIconColor: textSecondary,
      labelStyle: TextStyle(
        color: textPrimary,
        fontSize: 12,
        fontWeight: FontWeight.w500,
        fontFamily: GoogleFonts.inter().fontFamily,
      ),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(8),
      ),
    ),
    dividerTheme: const DividerThemeData(
      color: dividerColor,
      thickness: 1,
      space: 1,
    ),
    textTheme: GoogleFonts.interTextTheme().copyWith(
      displayLarge: GoogleFonts.inter(
        color: textPrimary,
        fontSize: 32,
        fontWeight: FontWeight.w700,
        letterSpacing: -0.5,
      ),
      displayMedium: GoogleFonts.inter(
        color: textPrimary,
        fontSize: 28,
        fontWeight: FontWeight.w700,
        letterSpacing: -0.5,
      ),
      displaySmall: GoogleFonts.inter(
        color: textPrimary,
        fontSize: 24,
        fontWeight: FontWeight.w600,
        letterSpacing: -0.5,
      ),
      headlineLarge: GoogleFonts.inter(
        color: textPrimary,
        fontSize: 22,
        fontWeight: FontWeight.w600,
        letterSpacing: -0.5,
      ),
      headlineMedium: GoogleFonts.inter(
        color: textPrimary,
        fontSize: 20,
        fontWeight: FontWeight.w600,
        letterSpacing: -0.5,
      ),
      headlineSmall: GoogleFonts.inter(
        color: textPrimary,
        fontSize: 18,
        fontWeight: FontWeight.w600,
        letterSpacing: -0.5,
      ),
      titleLarge: GoogleFonts.inter(
        color: textPrimary,
        fontSize: 16,
        fontWeight: FontWeight.w600,
      ),
      titleMedium: GoogleFonts.inter(
        color: textPrimary,
        fontSize: 14,
        fontWeight: FontWeight.w600,
      ),
      titleSmall: GoogleFonts.inter(
        color: textPrimary,
        fontSize: 12,
        fontWeight: FontWeight.w600,
      ),
      bodyLarge: GoogleFonts.inter(
        color: textPrimary,
        fontSize: 16,
        fontWeight: FontWeight.w400,
      ),
      bodyMedium: GoogleFonts.inter(
        color: textPrimary,
        fontSize: 14,
        fontWeight: FontWeight.w400,
      ),
      bodySmall: GoogleFonts.inter(
        color: textSecondary,
        fontSize: 12,
        fontWeight: FontWeight.w400,
      ),
      labelLarge: GoogleFonts.inter(
        color: textPrimary,
        fontSize: 14,
        fontWeight: FontWeight.w500,
      ),
      labelMedium: GoogleFonts.inter(
        color: textSecondary,
        fontSize: 12,
        fontWeight: FontWeight.w500,
      ),
      labelSmall: GoogleFonts.inter(
        color: textTertiary,
        fontSize: 10,
        fontWeight: FontWeight.w500,
      ),
    ),
    bottomNavigationBarTheme: BottomNavigationBarThemeData(
      backgroundColor: surfaceColor,
      selectedItemColor: primaryColor,
      unselectedItemColor: textSecondary,
      selectedLabelStyle: TextStyle(
        fontSize: 12,
        fontWeight: FontWeight.w500,
        fontFamily: GoogleFonts.inter().fontFamily,
      ),
      unselectedLabelStyle: TextStyle(
        fontSize: 12,
        fontWeight: FontWeight.w400,
        fontFamily: GoogleFonts.inter().fontFamily,
      ),
      type: BottomNavigationBarType.fixed,
      elevation: 8,
    ),
    tabBarTheme: TabBarThemeData(
      labelColor: primaryColor,
      unselectedLabelColor: textSecondary,
      labelStyle: TextStyle(
        fontSize: 14,
        fontWeight: FontWeight.w600,
        fontFamily: GoogleFonts.inter().fontFamily,
      ),
      unselectedLabelStyle: TextStyle(
        fontSize: 14,
        fontWeight: FontWeight.w400,
        fontFamily: GoogleFonts.inter().fontFamily,
      ),
      indicator: const UnderlineTabIndicator(
        borderSide: BorderSide(color: primaryColor, width: 2),
      ),
    ),
  );

  // Dark Theme (matching web app dark mode)
  static ThemeData darkTheme = ThemeData(
    useMaterial3: true,
    textTheme: GoogleFonts.interTextTheme(ThemeData.dark().textTheme),
    colorScheme: const ColorScheme.dark(
      primary: Color(0xFF34B5A0), // hsl(180, 55%, 50%)
      secondary: Color(0xFF3B82F6), // hsl(217, 60%, 45%)
      tertiary: Color(0xFF34B5A0), // hsl(180, 55%, 45%)
      error: Color(0xFFDC2626), // hsl(0, 63%, 31%)
      surface: Color(0xFF1E293B), // hsl(222, 47%, 9%)
      background: Color(0xFF0F172A), // hsl(222, 47%, 6%)
      onPrimary: Color(0xFF0F172A), // hsl(222, 47%, 11%)
      onSecondary: Color(0xFFF8F9FA),
      onError: Color(0xFFF8F9FA),
      onSurface: Color(0xFFF8F9FA), // hsl(210, 40%, 98%)
      onBackground: Color(0xFFF8F9FA),
    ),
    scaffoldBackgroundColor: const Color(0xFF0F172A),
    cardTheme: CardThemeData(
      color: const Color(0xFF1E293B),
      elevation: 0,
      shadowColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: Color(0xFF334155), width: 1),
      ),
    ),
    appBarTheme: const AppBarTheme(
      elevation: 0,
      backgroundColor: Color(0xFF1E293B),
      foregroundColor: Color(0xFFF8F9FA),
      titleTextStyle: TextStyle(
        color: Color(0xFFF8F9FA),
        fontSize: 20,
        fontWeight: FontWeight.w600,
      ),
    ),
  );
}
