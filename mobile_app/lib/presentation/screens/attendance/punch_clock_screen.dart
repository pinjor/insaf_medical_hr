import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:geolocator/geolocator.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/date_utils.dart' as AppDateUtils;
import '../../../core/utils/location_utils.dart';
import '../../../core/widgets/error_dialog.dart';
import '../../providers/attendance_provider.dart';
import '../../providers/employee_provider.dart';
import '../../../data/repositories/attendance_repository.dart';
import 'package:go_router/go_router.dart';

class PunchClockScreen extends ConsumerStatefulWidget {
  const PunchClockScreen({super.key});
  
  @override
  ConsumerState<PunchClockScreen> createState() => _PunchClockScreenState();
}

class _PunchClockScreenState extends ConsumerState<PunchClockScreen> {
  bool _isLoading = false;
  bool _locationLoading = false;
  String? _currentLocation;
  String? _locationError;
  Position? _currentPosition;
  
  @override
  void initState() {
    super.initState();
    _requestLocationPermissionAndGetLocation();
  }
  
  Future<void> _requestLocationPermissionAndGetLocation() async {
    setState(() {
      _locationLoading = true;
      _locationError = null;
    });
    
    try {
      // Request location permission
      final permissionStatus = await Permission.location.request();
      
      if (permissionStatus.isDenied) {
        setState(() {
          _locationError = 'Location permission is required for clock in/out';
          _locationLoading = false;
        });
        return;
      }
      
      if (permissionStatus.isPermanentlyDenied) {
        setState(() {
          _locationError = 'Please enable location permission in settings';
          _locationLoading = false;
        });
        if (mounted) {
          _showLocationPermissionDialog();
        }
        return;
      }
      
      // Get current location
      final position = await LocationUtils.getCurrentPosition();
      if (position != null) {
        setState(() {
          _currentPosition = position;
          _locationLoading = false;
        });
        
        // Get address
        final address = await LocationUtils.getAddressFromCoordinates(
          position.latitude,
          position.longitude,
        );
        setState(() {
          _currentLocation = address ?? '${position.latitude.toStringAsFixed(6)}, ${position.longitude.toStringAsFixed(6)}';
        });
      } else {
        setState(() {
          _locationError = 'Unable to get location. Please try again.';
          _locationLoading = false;
        });
      }
    } catch (e) {
      setState(() {
        _locationError = 'Error getting location: $e';
        _locationLoading = false;
      });
    }
  }
  
  void _showLocationPermissionDialog() {
    showDialog(
      context: context,
      builder: (context) => Dialog(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
        ),
        child: Padding(
          padding: const EdgeInsets.all(24.0),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: AppTheme.infoColor.withOpacity(0.1),
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.location_on_rounded,
                  color: AppTheme.infoColor,
                  size: 48,
                ),
              ),
              const SizedBox(height: 20),
              Text(
                'Location Permission Required',
                style: Theme.of(context).textTheme.titleLarge?.copyWith(
                  fontWeight: FontWeight.bold,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 12),
              Text(
                'Location permission is required for clock in/out. Please enable it in app settings.',
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                  color: AppTheme.textSecondary,
                  height: 1.5,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 24),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => Navigator.pop(context),
                      style: OutlinedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      child: const Text('Cancel'),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: ElevatedButton(
                      onPressed: () {
                        Navigator.pop(context);
                        openAppSettings();
                      },
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppTheme.primaryColor,
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      child: const Text('Open Settings'),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
  
  Future<void> _handleClockIn() async {
    if (_currentPosition == null) {
      await InfoDialog.show(
        context: context,
        title: 'Location Required',
        message: 'Please wait for your location to be detected before clocking in.',
        actionLabel: 'OK',
      );
      await _requestLocationPermissionAndGetLocation();
      return;
    }
    
    setState(() => _isLoading = true);
    try {
      // Wait for employee to be loaded
      final currentEmployee = await ref.read(currentEmployeeProvider.future);
      if (currentEmployee?.id == null) {
        if (mounted) {
          await ErrorDialog.show(
            context: context,
            title: 'Employee Information Missing',
            message: 'Unable to retrieve your employee information. Please try logging out and logging back in.',
            actionLabel: 'OK',
          );
        }
        return;
      }
      
      final repository = AttendanceRepository();
      final result = await repository.clockIn(
        null,
        employeeId: currentEmployee!.id,
        position: _currentPosition,
      );
      
      if (result['success'] == true && mounted) {
        ref.invalidate(attendanceByDateProvider(AppDateUtils.DateUtils.formatDate(DateTime.now())));
        
        await SuccessDialog.show(
          context: context,
          title: 'Clocked In Successfully!',
          message: 'Your attendance has been recorded. Have a great day!',
          actionLabel: 'OK',
          onAction: () {
            context.pop();
          },
        );
      } else if (mounted) {
        await ErrorDialog.show(
          context: context,
          title: 'Clock In Failed',
          message: result['message'] ?? 'Unable to clock in at this time. Please try again.',
          actionLabel: 'OK',
        );
      }
    } catch (e) {
      if (mounted) {
        await ErrorDialog.show(
          context: context,
          title: 'Error',
          message: 'An unexpected error occurred. Please try again later.',
          actionLabel: 'OK',
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }
  
  Future<void> _handleClockOut(String attendanceId) async {
    if (_currentPosition == null) {
      await InfoDialog.show(
        context: context,
        title: 'Location Required',
        message: 'Please wait for your location to be detected before clocking out.',
        actionLabel: 'OK',
      );
      await _requestLocationPermissionAndGetLocation();
      return;
    }
    
    setState(() => _isLoading = true);
    try {
      // Wait for employee to be loaded
      final currentEmployee = await ref.read(currentEmployeeProvider.future);
      if (currentEmployee?.id == null) {
        if (mounted) {
          await ErrorDialog.show(
            context: context,
            title: 'Employee Information Missing',
            message: 'Unable to retrieve your employee information. Please try logging out and logging back in.',
            actionLabel: 'OK',
          );
        }
        return;
      }
      
      final repository = AttendanceRepository();
      final result = await repository.clockOut(
        attendanceId,
        employeeId: currentEmployee!.id,
        position: _currentPosition,
      );
      
      if (result['success'] == true && mounted) {
        ref.invalidate(attendanceByDateProvider(AppDateUtils.DateUtils.formatDate(DateTime.now())));
        
        await SuccessDialog.show(
          context: context,
          title: 'Clocked Out Successfully!',
          message: 'Your attendance has been recorded. Have a great evening!',
          actionLabel: 'OK',
          onAction: () {
            context.pop();
          },
        );
      } else if (mounted) {
        await ErrorDialog.show(
          context: context,
          title: 'Clock Out Failed',
          message: result['message'] ?? 'Unable to clock out at this time. Please try again.',
          actionLabel: 'OK',
        );
      }
    } catch (e) {
      if (mounted) {
        await ErrorDialog.show(
          context: context,
          title: 'Error',
          message: 'An unexpected error occurred. Please try again later.',
          actionLabel: 'OK',
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }
  
  @override
  Widget build(BuildContext context) {
    final today = AppDateUtils.DateUtils.formatDate(DateTime.now());
    final todayAttendance = ref.watch(attendanceByDateProvider(today));
    final currentEmployee = ref.watch(currentEmployeeProvider);
    
    return Scaffold(
      appBar: AppBar(
        title: const Text('Punch Clock'),
        elevation: 0,
      ),
      body: todayAttendance.when(
        data: (attendanceList) {
          final myAttendance = attendanceList.where((a) {
            return currentEmployee.value?.id == a.employeeId;
          }).toList();
          
          final hasClockIn = myAttendance.any((a) => a.clockIn != null);
          final hasClockOut = myAttendance.any((a) => a.clockOut != null);
          final attendanceId = myAttendance.isNotEmpty ? myAttendance.first.id : null;
          
          return SingleChildScrollView(
            padding: const EdgeInsets.all(24.0),
            child: Column(
              children: [
                // Current time
                Container(
                  padding: const EdgeInsets.all(24),
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [
                        AppTheme.primaryColor.withOpacity(0.1),
                        AppTheme.secondaryColor.withOpacity(0.05),
                      ],
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                    ),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: AppTheme.primaryColor.withOpacity(0.2),
                      width: 1,
                    ),
                  ),
                  child: Column(
                    children: [
                      Text(
                        AppDateUtils.DateUtils.formatDisplayTime(DateTime.now()),
                        style: Theme.of(context).textTheme.displayLarge?.copyWith(
                          fontWeight: FontWeight.bold,
                          color: AppTheme.primaryColor,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        AppDateUtils.DateUtils.formatDisplayDate(DateTime.now()),
                        style: Theme.of(context).textTheme.titleLarge?.copyWith(
                          color: AppTheme.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 32),
                
                // Location Card
                Card(
                  elevation: 0,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(16),
                    side: const BorderSide(
                      color: AppTheme.borderColor,
                      width: 1,
                    ),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.all(16.0),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Icon(
                              Icons.location_on_rounded,
                              color: _currentLocation != null
                                  ? AppTheme.successColor
                                  : AppTheme.warningColor,
                              size: 24,
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Text(
                                'Current Location',
                                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                            if (_locationLoading)
                              const SizedBox(
                                width: 20,
                                height: 20,
                                child: CircularProgressIndicator(strokeWidth: 2),
                              )
                            else
                              IconButton(
                                icon: const Icon(Icons.refresh_rounded),
                                onPressed: _requestLocationPermissionAndGetLocation,
                                tooltip: 'Refresh Location',
                              ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        if (_currentLocation != null) ...[
                          Text(
                            _currentLocation!,
                            style: Theme.of(context).textTheme.bodyMedium,
                          ),
                          if (_currentPosition != null) ...[
                            const SizedBox(height: 8),
                            Text(
                              'Coordinates: ${_currentPosition!.latitude.toStringAsFixed(6)}, ${_currentPosition!.longitude.toStringAsFixed(6)}',
                              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                                color: AppTheme.textSecondary,
                              ),
                            ),
                          ],
                        ] else if (_locationError != null) ...[
                          Text(
                            _locationError!,
                            style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                              color: AppTheme.errorColor,
                            ),
                          ),
                          const SizedBox(height: 8),
                          ElevatedButton.icon(
                            onPressed: _requestLocationPermissionAndGetLocation,
                            icon: const Icon(Icons.location_on_rounded),
                            label: const Text('Enable Location'),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppTheme.primaryColor,
                              foregroundColor: Colors.white,
                            ),
                          ),
                        ] else ...[
                          const Text('Getting location...'),
                        ],
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 32),
                
                // Clock In button
                if (!hasClockIn)
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      onPressed: (_isLoading || _locationLoading || _currentPosition == null)
                          ? null
                          : _handleClockIn,
                      icon: _isLoading
                          ? const SizedBox(
                              width: 20,
                              height: 20,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                              ),
                            )
                          : const Icon(Icons.login_rounded),
                      label: Text(_isLoading ? 'Processing...' : 'Clock In'),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppTheme.successColor,
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(vertical: 16),
                        textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                    ),
                  ),
                
                // Clock Out button
                if (hasClockIn && !hasClockOut && attendanceId != null) ...[
                  const SizedBox(height: 16),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      onPressed: (_isLoading || _locationLoading || _currentPosition == null)
                          ? null
                          : () => _handleClockOut(attendanceId),
                      icon: _isLoading
                          ? const SizedBox(
                              width: 20,
                              height: 20,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                              ),
                            )
                          : const Icon(Icons.logout_rounded),
                      label: Text(_isLoading ? 'Processing...' : 'Clock Out'),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppTheme.warningColor,
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(vertical: 16),
                        textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                    ),
                  ),
                ],
                
                // Already clocked
                if (hasClockIn && hasClockOut) ...[
                  Card(
                    color: AppTheme.infoColor.withOpacity(0.1),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: const Padding(
                      padding: EdgeInsets.all(16.0),
                      child: Row(
                        children: [
                          Icon(Icons.check_circle_rounded, color: AppTheme.infoColor),
                          SizedBox(width: 12),
                          Expanded(
                            child: Text(
                              'You have already clocked in and out today',
                              style: TextStyle(
                                color: AppTheme.infoColor,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ],
            ),
          );
        },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, stack) => Center(
          child: Padding(
            padding: const EdgeInsets.all(24.0),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.error_outline_rounded, size: 64, color: AppTheme.errorColor),
                const SizedBox(height: 16),
                Text(
                  'Error loading attendance',
                  style: Theme.of(context).textTheme.titleLarge,
                ),
                const SizedBox(height: 8),
                Text(
                  error.toString(),
                  style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    color: AppTheme.textSecondary,
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 24),
                ElevatedButton.icon(
                  onPressed: () {
                    ref.invalidate(attendanceByDateProvider(AppDateUtils.DateUtils.formatDate(DateTime.now())));
                  },
                  icon: const Icon(Icons.refresh_rounded),
                  label: const Text('Retry'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
