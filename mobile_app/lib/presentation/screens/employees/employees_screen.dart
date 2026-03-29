import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/theme/app_theme.dart';
import '../../providers/employee_provider.dart';
import '../../providers/auth_provider.dart';
import 'package:go_router/go_router.dart';

class EmployeesScreen extends ConsumerWidget {
  const EmployeesScreen({super.key});
  
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final authState = ref.watch(authStateProvider);
    final employees = ref.watch(employeesProvider);
    
    if (authState.user?.role != 'admin' && authState.user?.role != 'manager') {
      return Scaffold(
        appBar: AppBar(title: const Text('Employees')),
        body: const Center(
          child: Text('You do not have permission to view this page'),
        ),
      );
    }
    
    return Scaffold(
      appBar: AppBar(
        title: const Text('Employees'),
        actions: [
          IconButton(
            icon: const Icon(Icons.add),
            onPressed: () => context.push('/employees/new'),
          ),
        ],
      ),
      body: employees.when(
        data: (employeeList) {
          if (employeeList.isEmpty) {
            return Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(Icons.people_outlined, size: 64, color: AppTheme.textSecondary),
                  const SizedBox(height: 16),
                  Text(
                    'No employees',
                    style: Theme.of(context).textTheme.bodyLarge,
                  ),
                ],
              ),
            );
          }
          
          return ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: employeeList.length,
            itemBuilder: (context, index) {
              final employee = employeeList[index];
              return Card(
                margin: const EdgeInsets.only(bottom: 12),
                child: ListTile(
                  leading: CircleAvatar(
                    backgroundColor: AppTheme.primaryColor.withOpacity(0.1),
                    child: employee.avatarUrl != null
                        ? ClipOval(
                            child: Image.network(
                              employee.avatarUrl!,
                              fit: BoxFit.cover,
                            ),
                          )
                        : Text(
                            employee.fullName.substring(0, 1).toUpperCase(),
                            style: const TextStyle(color: AppTheme.primaryColor),
                          ),
                  ),
                  title: Text(employee.fullName),
                  subtitle: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(employee.email ?? ''),
                      if (employee.department != null) Text(employee.department!),
                    ],
                  ),
                  trailing: Chip(
                    label: const Text('Employee'),
                    backgroundColor: AppTheme.primaryColor.withOpacity(0.1),
                    labelStyle: const TextStyle(color: AppTheme.primaryColor),
                  ),
                  onTap: () => context.push('/employees/${employee.id}'),
                ),
              );
            },
          );
        },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, stack) => Center(child: Text('Error: $error')),
      ),
    );
  }
  
}
