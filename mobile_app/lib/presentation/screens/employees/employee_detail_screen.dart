import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/date_utils.dart' as AppDateUtils;
import '../../../core/widgets/avatar_widget.dart';
import '../../../core/utils/image_utils.dart';
import '../../providers/employee_provider.dart';

class EmployeeDetailScreen extends ConsumerWidget {
  final String employeeId;
  
  const EmployeeDetailScreen({super.key, required this.employeeId});
  
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final employee = ref.watch(employeeByIdProvider(employeeId));
    
    return Scaffold(
      appBar: AppBar(
        title: const Text('Employee Details'),
      ),
      body: employee.when(
        data: (emp) {
          if (emp == null) {
            return const Center(child: Text('Employee not found'));
          }
          
          return SingleChildScrollView(
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                // Profile Header
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(24.0),
                    child: Column(
                      children: [
                        AvatarWidget(
                          imageUrl: ImageUtils.getFullAvatarUrl(emp.avatarUrl),
                          fallbackText: emp.fullName,
                          radius: 50,
                          backgroundColor: AppTheme.primaryColor.withOpacity(0.1),
                          textColor: AppTheme.primaryColor,
                          fontSize: 32,
                        ),
                        const SizedBox(height: 16),
                        Text(
                          emp.fullName,
                          style: Theme.of(context).textTheme.headlineMedium,
                        ),
                        const SizedBox(height: 8),
                        Text(
                          emp.email ?? '',
                          style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                            color: AppTheme.textSecondary,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 24),
                
                // Details
                Card(
                  child: Column(
                    children: [
                      if (emp.employeeCode != null)
                        ListTile(
                          leading: const Icon(Icons.badge_outlined),
                          title: const Text('Employee Code'),
                          subtitle: Text(emp.employeeCode!),
                        ),
                      if (emp.employeeCode != null) const Divider(),
                      if (emp.department != null)
                        ListTile(
                          leading: const Icon(Icons.business_outlined),
                          title: const Text('Department'),
                          subtitle: Text(emp.department!),
                        ),
                      if (emp.department != null) const Divider(),
                      if (emp.designation != null)
                        ListTile(
                          leading: const Icon(Icons.work_outlined),
                          title: const Text('Designation'),
                          subtitle: Text(emp.designation!),
                        ),
                      if (emp.designation != null) const Divider(),
                      if (emp.phone != null)
                        ListTile(
                          leading: const Icon(Icons.phone_outlined),
                          title: const Text('Phone'),
                          subtitle: Text(emp.phone!),
                        ),
                      if (emp.phone != null) const Divider(),
                      if (emp.dateOfJoining != null)
                        ListTile(
                          leading: const Icon(Icons.calendar_today_outlined),
                          title: const Text('Date of Joining'),
                          subtitle: Text(
                            AppDateUtils.DateUtils.formatDisplayDate(
                              AppDateUtils.DateUtils.parseDate(emp.dateOfJoining!) ?? DateTime.now(),
                            ),
                          ),
                        ),
                      if (emp.status != null)
                        ListTile(
                          leading: const Icon(Icons.info_outlined),
                          title: const Text('Status'),
                          subtitle: Chip(
                            label: Text(emp.status!),
                            backgroundColor: _getStatusColor(emp.status!).withOpacity(0.1),
                            labelStyle: TextStyle(color: _getStatusColor(emp.status!)),
                          ),
                        ),
                    ],
                  ),
                ),
              ],
            ),
          );
        },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, stack) => Center(child: Text('Error: $error')),
      ),
    );
  }
  
  Color _getStatusColor(String status) {
    switch (status.toLowerCase()) {
      case 'active':
        return AppTheme.successColor;
      case 'inactive':
        return AppTheme.errorColor;
      default:
        return AppTheme.textSecondary;
    }
  }
}
