import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/date_utils.dart' as AppDateUtils;
import '../../providers/profile_provider.dart';
import '../../../data/models/shift_model.dart';
import '../../../core/widgets/loading_widget.dart';
import '../../../core/widgets/empty_state_widget.dart';

class AssignedShiftsTab extends ConsumerWidget {
  final String employeeId;
  
  const AssignedShiftsTab({super.key, required this.employeeId});
  
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final assignedShifts = ref.watch(employeeAssignedShiftsProvider(employeeId));
    
    return assignedShifts.when(
      data: (shifts) {
        if (shifts.isEmpty) {
          return const EmptyStateWidget(
            icon: Icons.schedule_outlined,
            message: 'No shifts assigned',
          );
        }
        
        // Group shifts by week
        final now = DateTime.now();
        final upcomingShifts = shifts.where((shift) {
          final shiftDate = shift.date;
          return shiftDate.isAfter(now) || shiftDate.isAtSameMomentAs(now);
        }).toList()
          ..sort((a, b) => a.date.compareTo(b.date));
        
        return ListView(
          padding: const EdgeInsets.all(16),
          children: [
            // Stats Cards
            Row(
              children: [
                Expanded(
                  child: Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16.0),
                      child: Column(
                        children: [
                          const Icon(Icons.calendar_today, color: AppTheme.primaryColor),
                          const SizedBox(height: 8),
                          Text(
                            '${upcomingShifts.length}',
                            style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          Text(
                            'Upcoming Shifts',
                            style: Theme.of(context).textTheme.bodySmall?.copyWith(
                              color: AppTheme.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16.0),
                      child: Column(
                        children: [
                          const Icon(Icons.access_time, color: AppTheme.infoColor),
                          const SizedBox(height: 8),
                          Text(
                            '${shifts.length}',
                            style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          Text(
                            'Total Shifts',
                            style: Theme.of(context).textTheme.bodySmall?.copyWith(
                              color: AppTheme.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 24),
            
            // Upcoming Shifts List
            Card(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: const EdgeInsets.all(16.0),
                    child: Text(
                      'Upcoming Shifts',
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                  ),
                  const Divider(height: 1),
                  ListView.builder(
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    itemCount: upcomingShifts.length > 10 ? 10 : upcomingShifts.length,
                    itemBuilder: (context, index) {
                      final shift = upcomingShifts[index];
                      return _buildShiftCard(context, shift);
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
              'Error loading shifts',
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
  
  Widget _buildShiftCard(BuildContext context, ShiftModel shift) {
    final date = shift.date;
    final isToday = AppDateUtils.DateUtils.isToday(date);
    final isPast = AppDateUtils.DateUtils.isPast(date);
    
    return ListTile(
      leading: CircleAvatar(
        backgroundColor: isToday 
            ? AppTheme.primaryColor.withOpacity(0.1)
            : isPast
                ? AppTheme.textSecondary.withOpacity(0.1)
                : AppTheme.successColor.withOpacity(0.1),
        child: Icon(
          isToday ? Icons.today : Icons.calendar_today,
          color: isToday 
              ? AppTheme.primaryColor
              : isPast
                  ? AppTheme.textSecondary
                  : AppTheme.successColor,
          size: 20,
        ),
      ),
      title: Text(
        shift.templateName ?? 'Shift',
        style: Theme.of(context).textTheme.bodyLarge,
      ),
      subtitle: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const SizedBox(height: 4),
          Row(
            children: [
              const Icon(Icons.access_time, size: 14, color: AppTheme.textSecondary),
              const SizedBox(width: 4),
              Flexible(
                child: Text(
                  '${shift.startTime} - ${shift.endTime}',
                  style: Theme.of(context).textTheme.bodySmall,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            AppDateUtils.DateUtils.formatDisplayDate(date),
            style: Theme.of(context).textTheme.bodySmall?.copyWith(
              color: AppTheme.textSecondary,
            ),
          ),
        ],
      ),
      trailing: isToday
          ? Chip(
              label: const Text('TODAY'),
              backgroundColor: AppTheme.primaryColor.withOpacity(0.1),
              labelStyle: const TextStyle(
                color: AppTheme.primaryColor,
                fontSize: 11,
                fontWeight: FontWeight.bold,
              ),
            )
          : null,
    );
  }
}
