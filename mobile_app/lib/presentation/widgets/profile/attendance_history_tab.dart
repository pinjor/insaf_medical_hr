import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/date_utils.dart' as AppDateUtils;
import '../../providers/profile_provider.dart';
import '../../../data/models/attendance_model.dart';
import '../../../core/widgets/loading_widget.dart';
import '../../../core/widgets/empty_state_widget.dart';

class AttendanceHistoryTab extends ConsumerWidget {
  final String employeeId;
  
  const AttendanceHistoryTab({super.key, required this.employeeId});
  
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final attendanceHistory = ref.watch(employeeAttendanceHistoryProvider(employeeId));
    
    return attendanceHistory.when(
      data: (records) {
        if (records.isEmpty) {
          return const EmptyStateWidget(
            icon: Icons.access_time_outlined,
            message: 'No attendance records found',
          );
        }
        
        // Calculate summary
        final summary = {
          'present': records.where((r) => r.status == 'present').length,
          'late': records.where((r) => r.status == 'late').length,
          'absent': records.where((r) => r.status == 'absent').length,
          'leave': records.where((r) => r.status == 'leave').length,
        };
        
        return ListView(
          padding: const EdgeInsets.all(16),
          children: [
            // Summary Cards
            GridView.count(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              crossAxisCount: 2,
              crossAxisSpacing: 12,
              mainAxisSpacing: 12,
              childAspectRatio: 1.5,
              children: [
                _buildSummaryCard(context, 'Present', summary['present']!, Icons.check_circle, AppTheme.successColor),
                _buildSummaryCard(context, 'Late', summary['late']!, Icons.schedule, AppTheme.warningColor),
                _buildSummaryCard(context, 'Absent', summary['absent']!, Icons.cancel, AppTheme.errorColor),
                _buildSummaryCard(context, 'On Leave', summary['leave']!, Icons.flight_takeoff, AppTheme.infoColor),
              ],
            ),
            const SizedBox(height: 24),
            
            // Attendance Records
            Card(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: const EdgeInsets.all(16.0),
                    child: Text(
                      'Recent Attendance (Last 14 Days)',
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                  ),
                  const Divider(height: 1),
                  ListView.builder(
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    itemCount: records.length,
                    itemBuilder: (context, index) {
                      final record = records[index];
                      return _buildAttendanceRecord(context, record);
                    },
                  ),
                ],
              ),
            ),
          ],
        );
      },
      loading: () => const LoadingWidget(),
      error: (error, stack) => Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.error_outline, size: 64, color: AppTheme.errorColor),
            const SizedBox(height: 16),
            Text(
              'Error loading attendance history',
              style: Theme.of(context).textTheme.bodyLarge,
            ),
            const SizedBox(height: 8),
            Text(
              error.toString(),
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: AppTheme.textSecondary,
              ),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }
  
  Widget _buildSummaryCard(BuildContext context, String label, int value, IconData icon, Color color) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, color: color, size: 32),
            const SizedBox(height: 8),
            Text(
              '$value',
              style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                fontWeight: FontWeight.bold,
                color: color,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              label,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: AppTheme.textSecondary,
              ),
            ),
          ],
        ),
      ),
    );
  }
  
  Widget _buildAttendanceRecord(BuildContext context, AttendanceModel record) {
    final date = AppDateUtils.DateUtils.parseDate(record.date);
    final clockIn = record.clockIn != null 
        ? AppDateUtils.DateUtils.formatDisplayTime(
            AppDateUtils.DateUtils.parseDateTime(record.clockIn!) ?? DateTime.now(),
          )
        : '-';
    final clockOut = record.clockOut != null
        ? AppDateUtils.DateUtils.formatDisplayTime(
            AppDateUtils.DateUtils.parseDateTime(record.clockOut!) ?? DateTime.now(),
          )
        : '-';
    
    Color statusColor;
    IconData statusIcon;
    switch (record.status) {
      case 'present':
        statusColor = AppTheme.successColor;
        statusIcon = Icons.check_circle;
        break;
      case 'late':
        statusColor = AppTheme.warningColor;
        statusIcon = Icons.schedule;
        break;
      case 'absent':
        statusColor = AppTheme.errorColor;
        statusIcon = Icons.cancel;
        break;
      case 'leave':
        statusColor = AppTheme.infoColor;
        statusIcon = Icons.flight_takeoff;
        break;
      default:
        statusColor = AppTheme.textSecondary;
        statusIcon = Icons.help_outline;
    }
    
    return ListTile(
      leading: CircleAvatar(
        backgroundColor: statusColor.withOpacity(0.1),
        child: Icon(statusIcon, color: statusColor, size: 20),
      ),
      title: Text(
        date != null ? AppDateUtils.DateUtils.formatDisplayDate(date) : record.date,
        style: Theme.of(context).textTheme.bodyLarge,
      ),
      subtitle: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const SizedBox(height: 4),
          Wrap(
            spacing: 16,
            runSpacing: 4,
            children: [
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.login, size: 14, color: AppTheme.textSecondary),
                  const SizedBox(width: 4),
                  Text('In: $clockIn', style: Theme.of(context).textTheme.bodySmall),
                ],
              ),
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.logout, size: 14, color: AppTheme.textSecondary),
                  const SizedBox(width: 4),
                  Text('Out: $clockOut', style: Theme.of(context).textTheme.bodySmall),
                ],
              ),
            ],
          ),
          if (record.hoursWorked != null) ...[
            const SizedBox(height: 4),
            Text(
              'Hours: ${record.hoursWorked!.toStringAsFixed(1)}h',
              style: Theme.of(context).textTheme.bodySmall,
            ),
          ],
        ],
      ),
      trailing: Chip(
        label: Text(record.status.toUpperCase()),
        backgroundColor: statusColor.withOpacity(0.1),
        labelStyle: TextStyle(
          color: statusColor,
          fontSize: 11,
          fontWeight: FontWeight.bold,
        ),
      ),
    );
  }
}
