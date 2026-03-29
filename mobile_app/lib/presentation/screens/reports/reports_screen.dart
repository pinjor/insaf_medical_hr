import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/theme/app_theme.dart';
import 'package:go_router/go_router.dart';

class ReportsScreen extends ConsumerWidget {
  const ReportsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Reports'),
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _buildReportCard(
            context,
            'Attendance Report',
            'View attendance statistics and trends',
            Icons.access_time,
            AppTheme.primaryColor,
            () => context.push('/reports/attendance'),
          ),
          const SizedBox(height: 16),
          _buildReportCard(
            context,
            'Expense Report',
            'View expense summaries and analytics',
            Icons.receipt,
            AppTheme.successColor,
            () => context.push('/reports/expense'),
          ),
          const SizedBox(height: 16),
          _buildReportCard(
            context,
            'Leave Report',
            'View leave usage and balance reports',
            Icons.flight,
            AppTheme.infoColor,
            () => context.push('/reports/leave'),
          ),
          const SizedBox(height: 16),
          _buildReportCard(
            context,
            'Overview Report',
            'View comprehensive overview dashboard',
            Icons.dashboard,
            AppTheme.warningColor,
            () => context.push('/reports/overview'),
          ),
        ],
      ),
    );
  }

  Widget _buildReportCard(
    BuildContext context,
    String title,
    String description,
    IconData icon,
    Color color,
    VoidCallback onTap,
  ) {
    return Card(
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(16.0),
          child: Row(
            children: [
              CircleAvatar(
                backgroundColor: color.withOpacity(0.1),
                child: Icon(icon, color: color),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                    const SizedBox(height: 4),
                    Text(
                      description,
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                            color: AppTheme.textSecondary,
                          ),
                    ),
                  ],
                ),
              ),
              const Icon(Icons.chevron_right, color: AppTheme.textSecondary),
            ],
          ),
        ),
      ),
    );
  }
}
