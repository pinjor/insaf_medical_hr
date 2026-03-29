import '../../core/constants/api_constants.dart';

class ImageUtils {
  /// Converts a relative avatar URL to a full URL
  /// If the URL is already a full URL, returns it as is
  /// If it's a relative path, prepends the base URL
  static String? getFullAvatarUrl(String? avatarUrl) {
    if (avatarUrl == null || avatarUrl.isEmpty) {
      return null;
    }
    
    // If already a full URL, return as is
    if (avatarUrl.startsWith('http://') || avatarUrl.startsWith('https://')) {
      return avatarUrl;
    }
    
    // If it's a data URI (base64 image), return as is
    if (avatarUrl.startsWith('data:image')) {
      return avatarUrl;
    }
    
    // If relative path, prepend base URL
    // Remove /api from baseUrl to get the server root
    final baseUrl = ApiConstants.baseUrl.replaceAll('/api', '');
    
    // Handle different path formats
    if (avatarUrl.startsWith('/')) {
      // Already has leading slash, just prepend base URL
      return '$baseUrl$avatarUrl';
    } else if (avatarUrl.startsWith('uploads/') || avatarUrl.startsWith('avatars/')) {
      // Path without leading slash
      return '$baseUrl/$avatarUrl';
    } else {
      // Assume it's in uploads/avatars directory
      return '$baseUrl/uploads/avatars/$avatarUrl';
    }
  }
}
