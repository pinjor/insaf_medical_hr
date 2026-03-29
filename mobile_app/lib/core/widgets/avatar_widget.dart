import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

class AvatarWidget extends StatefulWidget {
  final String? imageUrl;
  final String? fallbackText;
  final double radius;
  final Color? backgroundColor;
  final Color? textColor;
  final double? fontSize;
  
  const AvatarWidget({
    super.key,
    this.imageUrl,
    this.fallbackText,
    this.radius = 25,
    this.backgroundColor,
    this.textColor,
    this.fontSize,
  });
  
  @override
  State<AvatarWidget> createState() => _AvatarWidgetState();
}

class _AvatarWidgetState extends State<AvatarWidget> {
  bool _imageError = false;
  
  @override
  void didUpdateWidget(AvatarWidget oldWidget) {
    super.didUpdateWidget(oldWidget);
    // Reset error state if image URL changes
    if (oldWidget.imageUrl != widget.imageUrl) {
      _imageError = false;
    }
  }
  
  @override
  Widget build(BuildContext context) {
    final bgColor = widget.backgroundColor ?? AppTheme.primaryColor.withOpacity(0.1);
    final txtColor = widget.textColor ?? AppTheme.primaryColor;
    final fSize = widget.fontSize ?? widget.radius * 0.6;
    
    final hasValidImage = widget.imageUrl != null && 
                          widget.imageUrl!.isNotEmpty && 
                          _isValidUrl(widget.imageUrl!) &&
                          !_imageError;
    
    if (!hasValidImage) {
      return CircleAvatar(
        radius: widget.radius,
        backgroundColor: bgColor,
        child: Text(
          _getInitials(widget.fallbackText ?? 'U'),
          style: TextStyle(
            fontSize: fSize,
            color: txtColor,
            fontWeight: FontWeight.bold,
          ),
        ),
      );
    }
    
    return CircleAvatar(
      radius: widget.radius,
      backgroundColor: bgColor,
      backgroundImage: NetworkImage(widget.imageUrl!),
      onBackgroundImageError: (exception, stackTrace) {
        if (mounted) {
          setState(() {
            _imageError = true;
          });
        }
      },
      child: _imageError
          ? Text(
              _getInitials(widget.fallbackText ?? 'U'),
              style: TextStyle(
                fontSize: fSize,
                color: txtColor,
                fontWeight: FontWeight.bold,
              ),
            )
          : null,
    );
  }
  
  String _getInitials(String text) {
    if (text.isEmpty) return 'U';
    final parts = text.trim().split(' ');
    if (parts.length >= 2) {
      return '${parts[0][0]}${parts[1][0]}'.toUpperCase();
    }
    return text.substring(0, 1).toUpperCase();
  }
  
  bool _isValidUrl(String url) {
    try {
      final uri = Uri.parse(url);
      // Allow both http and https, and also allow file:// for local files
      return uri.hasScheme && (uri.scheme == 'http' || uri.scheme == 'https' || uri.scheme == 'file');
    } catch (e) {
      return false;
    }
  }
}
