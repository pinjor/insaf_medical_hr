import 'package:shared_preferences/shared_preferences.dart';
import '../constants/app_constants.dart';

class StorageService {
  static SharedPreferences? _prefs;
  
  static Future<void> init() async {
    _prefs = await SharedPreferences.getInstance();
  }
  
  // Save user data
  static Future<bool> saveUser(String userJson) async {
    return await _prefs?.setString(AppConstants.userKey, userJson) ?? false;
  }
  
  // Get user data
  static String? getUser() {
    return _prefs?.getString(AppConstants.userKey);
  }
  
  // Save remember me
  static Future<bool> saveRememberMe(bool value) async {
    return await _prefs?.setBool('remember_me', value) ?? false;
  }
  
  // Get remember me
  static bool getRememberMe() {
    return _prefs?.getBool('remember_me') ?? false;
  }
  
  // Clear all data
  static Future<bool> clearAll() async {
    return await _prefs?.clear() ?? false;
  }
}
