import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/date_utils.dart' as AppDateUtils;
import '../../providers/shift_provider.dart';
import '../../providers/auth_provider.dart';
import '../../providers/employee_provider.dart';
import '../../widgets/common/bottom_nav_bar.dart';
import '../../widgets/common/app_drawer.dart';

class ShiftsScreen extends ConsumerStatefulWidget {
  const ShiftsScreen({super.key});
  
  @override
  ConsumerState<ShiftsScreen> createState() => _ShiftsScreenState();
}

class _ShiftsScreenState extends ConsumerState<ShiftsScreen> with SingleTickerProviderStateMixin {
  late TabController _tabController;
  
  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
  }
  
  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }
  
  @override
  Widget build(BuildContext context) {
    final authState = ref.watch(authStateProvider);
    final currentEmployee = ref.watch(currentEmployeeProvider);
    final isAdmin = authState.user?.role == 'admin';
    final isManager = authState.user?.role == 'manager';
    final isManagerOrAdmin = isAdmin || isManager;
    
    // Simplified check - would need to verify subordinates
    final shouldShowTeamShifts = isAdmin || (isManagerOrAdmin && currentEmployee.value != null);
    
    if (_tabController.length != (shouldShowTeamShifts ? 2 : 1)) {
      _tabController.dispose();
      _tabController = TabController(
        length: shouldShowTeamShifts ? 2 : 1,
        vsync: this,
      );
    }
    
    final startDate = AppDateUtils.DateUtils.formatDate(DateTime.now());
    final endDate = AppDateUtils.DateUtils.formatDate(DateTime.now().add(const Duration(days: 7)));
    
    return Scaffold(
      drawer: const AppDrawer(),
      appBar: AppBar(
        title: const Text('Shifts'),
        bottom: shouldShowTeamShifts
            ? TabBar(
                controller: _tabController,
                tabs: const [
                  Tab(text: 'My Shifts'),
                  Tab(text: 'Team Shifts'),
                ],
              )
            : null,
      ),
      body: shouldShowTeamShifts
          ? TabBarView(
              controller: _tabController,
              children: [
                _buildMyShiftsTab(context, startDate, endDate),
                _buildTeamShiftsTab(context, startDate, endDate),
              ],
            )
          : _buildMyShiftsTab(context, startDate, endDate),
      bottomNavigationBar: const BottomNavBar(currentIndex: 1),
    );
  }
  
  Widget _buildMyShiftsTab(BuildContext context, String startDate, String endDate) {
    final myShifts = ref.watch(myShiftsProvider({'startDate': startDate, 'endDate': endDate}));
    
    return myShifts.when(
      data: (shifts) {
        if (shifts.isEmpty) {
          return Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.schedule_outlined, size: 64, color: AppTheme.textSecondary),
                const SizedBox(height: 16),
                Text(
                  'No shifts scheduled',
                  style: Theme.of(context).textTheme.bodyLarge,
                ),
              ],
            ),
          );
        }
        
        return ListView.builder(
          padding: const EdgeInsets.all(16),
          itemCount: shifts.length,
          itemBuilder: (context, index) {
            final shift = shifts[index];
            return Card(
              margin: const EdgeInsets.only(bottom: 12),
              child: ListTile(
                leading: CircleAvatar(
                  backgroundColor: AppTheme.primaryColor.withOpacity(0.1),
                  child: const Icon(Icons.schedule, color: AppTheme.primaryColor),
                ),
                title: Text(shift.shiftTemplate?.name ?? 'Shift'),
                subtitle: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Date: ${AppDateUtils.DateUtils.formatDisplayDate(shift.date)}'),
                    if (shift.shiftTemplate != null)
                      Text('Time: ${shift.shiftTemplate!.startTime} - ${shift.shiftTemplate!.endTime}'),
                  ],
                ),
                trailing: shift.isAssigned
                    ? Chip(
                        label: const Text('Assigned'),
                        backgroundColor: AppTheme.successColor.withOpacity(0.1),
                      )
                    : Chip(
                        label: const Text('Unassigned'),
                        backgroundColor: AppTheme.warningColor.withOpacity(0.1),
                      ),
              ),
            );
          },
        );
      },
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (error, stack) => Center(child: Text('Error: $error')),
    );
  }
  
  Widget _buildTeamShiftsTab(BuildContext context, String startDate, String endDate) {
    final allShifts = ref.watch(allShiftsProvider({'startDate': startDate, 'endDate': endDate}));
    
    return allShifts.when(
      data: (shifts) {
        if (shifts.isEmpty) {
          return Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.schedule_outlined, size: 64, color: AppTheme.textSecondary),
                const SizedBox(height: 16),
                Text(
                  'No team shifts scheduled',
                  style: Theme.of(context).textTheme.bodyLarge,
                ),
              ],
            ),
          );
        }
        
        return ListView.builder(
          padding: const EdgeInsets.all(16),
          itemCount: shifts.length,
          itemBuilder: (context, index) {
            final shift = shifts[index];
            return Card(
              margin: const EdgeInsets.only(bottom: 12),
              child: ListTile(
                leading: CircleAvatar(
                  backgroundColor: AppTheme.primaryColor.withOpacity(0.1),
                  child: const Icon(Icons.schedule, color: AppTheme.primaryColor),
                ),
                title: Text(shift.employee?.fullName ?? 'Employee'),
                subtitle: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Date: ${AppDateUtils.DateUtils.formatDisplayDate(shift.date)}'),
                    if (shift.shiftTemplate != null)
                      Text('Time: ${shift.shiftTemplate!.startTime} - ${shift.shiftTemplate!.endTime}'),
                  ],
                ),
              ),
            );
          },
        );
      },
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (error, stack) => Center(child: Text('Error: $error')),
    );
  }
}
