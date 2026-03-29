import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/date_utils.dart' as AppDateUtils;
import '../../../data/models/attendance_model.dart';
import '../../providers/attendance_provider.dart';
import '../../providers/employee_provider.dart';
import '../../providers/auth_provider.dart';
import '../../providers/attendance_correction_provider.dart';
import '../../widgets/common/bottom_nav_bar.dart';
import '../../widgets/common/app_drawer.dart';
import 'package:go_router/go_router.dart';

class AttendanceScreen extends ConsumerStatefulWidget {
  const AttendanceScreen({super.key});

  @override
  ConsumerState<AttendanceScreen> createState() => _AttendanceScreenState();
}

class _AttendanceScreenState extends ConsumerState<AttendanceScreen>
    with TickerProviderStateMixin {
  TabController? _tabController;
  String activeTab = 'my-attendance';
  DateTime _selectedTeamDate = DateTime.now();
  String? _selectedStatusFilter;
  
  String _formatHours(double? hours) {
    if (hours == null) return '-';
    final h = hours.floor();
    final m = ((hours - h) * 60).round();
    return '${h}h ${m}m';
  }

  @override
  void initState() {
    super.initState();
    _initializeTabController();
  }

  void _initializeTabController() {
    final authState = ref.read(authStateProvider);
    final currentEmployee = ref.read(currentEmployeeProvider);
    final isAdmin = authState.user?.role == 'admin';
    final isManager = authState.user?.role == 'manager';
    final isManagerOrAdmin = isAdmin || isManager;
    final shouldShowTeamAttendance =
        isAdmin || (isManagerOrAdmin && currentEmployee.value != null);
    final tabLength = shouldShowTeamAttendance ? 3 : 2;

    _tabController?.dispose();
    _tabController = TabController(length: tabLength, vsync: this);
    _tabController!.addListener(() {
      if (mounted) {
        setState(() {
          if (shouldShowTeamAttendance) {
            activeTab = _tabController!.index == 0
                ? 'my-attendance'
                : _tabController!.index == 1
                    ? 'team-attendance'
                    : 'corrections';
          } else {
            activeTab =
                _tabController!.index == 0 ? 'my-attendance' : 'corrections';
          }
        });
      }
    });
  }

  @override
  void dispose() {
    _tabController?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final authState = ref.watch(authStateProvider);
    final currentEmployee = ref.watch(currentEmployeeProvider);
    final today = AppDateUtils.DateUtils.formatDate(DateTime.now());
    final todayAttendance = ref.watch(attendanceByDateProvider(today));

    final isAdmin = authState.user?.role == 'admin';
    final isManager = authState.user?.role == 'manager';
    final isManagerOrAdmin = isAdmin || isManager;

    // Determine if user has subordinates (simplified - would need to check)
    final shouldShowTeamAttendance =
        isAdmin || (isManagerOrAdmin && currentEmployee.value != null);

    final tabLength = shouldShowTeamAttendance ? 3 : 2;

    // Reinitialize tab controller if length changed
    if (_tabController == null || _tabController!.length != tabLength) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) {
          _initializeTabController();
        }
      });
    }

    if (_tabController == null) {
      return const Scaffold(
        body: Center(child: CircularProgressIndicator()),
      );
    }

    return Scaffold(
      drawer: const AppDrawer(),
      appBar: AppBar(
        title: const Text('Attendance'),
        bottom: TabBar(
          controller: _tabController,
          onTap: (index) {
            setState(() {
              if (shouldShowTeamAttendance) {
                activeTab = index == 0
                    ? 'my-attendance'
                    : index == 1
                        ? 'team-attendance'
                        : 'corrections';
              } else {
                activeTab = index == 0 ? 'my-attendance' : 'corrections';
              }
            });
          },
          tabs: [
            const Tab(text: 'My Attendance'),
            if (shouldShowTeamAttendance) const Tab(text: 'Team Attendance'),
            const Tab(text: 'Corrections'),
          ],
        ),
      ),
      body: TabBarView(
        controller: _tabController,
        children: [
          _buildMyAttendanceTab(context, todayAttendance),
          if (shouldShowTeamAttendance) _buildTeamAttendanceTab(context),
          _buildCorrectionRequestTab(context),
        ],
      ),
      floatingActionButton: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (activeTab == 'corrections')
            FloatingActionButton(
              heroTag: 'correction',
              onPressed: () => context.push('/attendance/correction-request'),
              child: const Icon(Icons.edit_calendar),
            ),
          const SizedBox(height: 8),
          FloatingActionButton.extended(
            heroTag: 'punch',
            onPressed: () => context.push('/attendance/punch-clock'),
            icon: const Icon(Icons.access_time),
            label: const Text('Punch Clock'),
          ),
        ],
      ),
      bottomNavigationBar: const BottomNavBar(currentIndex: 1),
    );
  }

  Widget _buildMyAttendanceTab(
      BuildContext context, AsyncValue<List<AttendanceModel>> attendance) {
    return attendance.when(
      data: (attendanceList) {
        if (attendanceList.isEmpty) {
          return Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.calendar_today_outlined,
                    size: 64, color: AppTheme.textSecondary),
                const SizedBox(height: 16),
                Text(
                  'No attendance records',
                  style: Theme.of(context).textTheme.bodyLarge,
                ),
              ],
            ),
          );
        }

        return ListView.builder(
          padding: const EdgeInsets.all(16),
          itemCount: attendanceList.length,
          itemBuilder: (context, index) {
            final record = attendanceList[index];
            return Card(
              margin: const EdgeInsets.only(bottom: 12),
              child: ListTile(
                leading: CircleAvatar(
                  backgroundColor: _getStatusColor(record.status),
                  child: Icon(
                    _getStatusIcon(record.status),
                    color: Colors.white,
                  ),
                ),
                title: Text(record.status),
                subtitle: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (record.clockIn != null) Text('In: ${record.clockIn}'),
                    if (record.clockOut != null)
                      Text('Out: ${record.clockOut}'),
                    if (record.hoursWorked != null)
                      Text('Hours: ${record.hoursWorked}'),
                  ],
                ),
                trailing: record.isAdjusted == true
                    ? Chip(
                        label: const Text('Adjusted'),
                        backgroundColor: AppTheme.primaryColor.withOpacity(0.1),
                        labelStyle:
                            const TextStyle(color: AppTheme.primaryColor),
                      )
                    : null,
              ),
            );
          },
        );
      },
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (error, stack) => Center(child: Text('Error: $error')),
    );
  }

  Widget _buildTeamAttendanceTab(BuildContext context) {
    final authState = ref.watch(authStateProvider);
    final isAdmin = authState.user?.role == 'admin';
    final isManager = authState.user?.role == 'manager';
    final isManagerOrAdmin = isAdmin || isManager;
    
    // Fetch attendance data for the selected date
    final dateString = AppDateUtils.DateUtils.formatDate(_selectedTeamDate);
    final attendanceData = ref.watch(attendanceByDateProvider(dateString));
    
    return attendanceData.when(
      data: (attendanceList) {
        // Filter attendance based on role
        List<AttendanceModel> filteredList = [];
        if (isAdmin) {
          // Admins see all attendance
          filteredList = attendanceList;
        } else if (isManagerOrAdmin) {
          // For managers, we'll show all attendance for now
          // In a full implementation, we'd filter by subordinates
          filteredList = attendanceList;
        }
        
        // Apply status filter if selected
        if (_selectedStatusFilter != null) {
          filteredList = filteredList.where((a) => a.status == _selectedStatusFilter).toList();
        }
        
        // Calculate stats
        final stats = {
          'present': filteredList.where((a) => a.status == 'present').length,
          'absent': filteredList.where((a) => a.status == 'absent').length,
          'late': filteredList.where((a) => a.status == 'late').length,
          'leave': filteredList.where((a) => a.status == 'leave').length,
        };
        
        return SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Date Picker
              Card(
                child: ListTile(
                  leading: const Icon(Icons.calendar_today, color: AppTheme.primaryColor),
                  title: const Text('Select Date'),
                  subtitle: Text(AppDateUtils.DateUtils.formatDisplayDate(_selectedTeamDate)),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () async {
                    final picked = await showDatePicker(
                      context: context,
                      initialDate: _selectedTeamDate,
                      firstDate: DateTime.now().subtract(const Duration(days: 365)),
                      lastDate: DateTime.now(),
                    );
                    if (picked != null) {
                      setState(() {
                        _selectedTeamDate = picked;
                      });
                    }
                  },
                ),
              ),
              const SizedBox(height: 16),
              
              // Stats Cards
              Row(
                children: [
                  Expanded(
                    child: _buildStatCard(
                      context,
                      'Present',
                      stats['present']!,
                      AppTheme.successColor,
                      Icons.check_circle,
                      _selectedStatusFilter == 'present',
                      () {
                        setState(() {
                          _selectedStatusFilter = _selectedStatusFilter == 'present' ? null : 'present';
                        });
                      },
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _buildStatCard(
                      context,
                      'Absent',
                      stats['absent']!,
                      AppTheme.errorColor,
                      Icons.cancel,
                      _selectedStatusFilter == 'absent',
                      () {
                        setState(() {
                          _selectedStatusFilter = _selectedStatusFilter == 'absent' ? null : 'absent';
                        });
                      },
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: _buildStatCard(
                      context,
                      'Late',
                      stats['late']!,
                      AppTheme.warningColor,
                      Icons.schedule,
                      _selectedStatusFilter == 'late',
                      () {
                        setState(() {
                          _selectedStatusFilter = _selectedStatusFilter == 'late' ? null : 'late';
                        });
                      },
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _buildStatCard(
                      context,
                      'On Leave',
                      stats['leave']!,
                      AppTheme.infoColor,
                      Icons.airplane_ticket,
                      _selectedStatusFilter == 'leave',
                      () {
                        setState(() {
                          _selectedStatusFilter = _selectedStatusFilter == 'leave' ? null : 'leave';
                        });
                      },
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              
              // Attendance List
              Text(
                'Team Attendance',
                style: Theme.of(context).textTheme.titleLarge?.copyWith(
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 8),
              
              if (filteredList.isEmpty)
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(32),
                    child: Column(
                      children: [
                        Icon(
                          Icons.calendar_today_outlined,
                          size: 64,
                          color: AppTheme.textSecondary,
                        ),
                        const SizedBox(height: 16),
                        Text(
                          _selectedStatusFilter != null
                              ? 'No ${_selectedStatusFilter} records found'
                              : 'No attendance records for this date',
                          style: Theme.of(context).textTheme.bodyLarge,
                        ),
                      ],
                    ),
                  ),
                )
              else
                ...filteredList.map((record) => Card(
                  margin: const EdgeInsets.only(bottom: 12),
                  child: ListTile(
                    leading: CircleAvatar(
                      backgroundColor: _getStatusColor(record.status),
                      child: Icon(
                        _getStatusIcon(record.status),
                        color: Colors.white,
                        size: 20,
                      ),
                    ),
                    title: Text(
                      record.employeeName ?? 'Unknown Employee',
                      style: const TextStyle(fontWeight: FontWeight.bold),
                    ),
                    subtitle: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (record.department != null)
                          Text('Dept: ${record.department}'),
                        if (record.clockIn != null)
                          Text('In: ${AppDateUtils.DateUtils.formatDisplayTime(DateTime.parse(record.clockIn!))}'),
                        if (record.clockOut != null)
                          Text('Out: ${AppDateUtils.DateUtils.formatDisplayTime(DateTime.parse(record.clockOut!))}'),
                        if (record.hoursWorked != null)
                          Text('Hours: ${_formatHours(record.hoursWorked!)}'),
                      ],
                    ),
                    trailing: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Chip(
                          label: Text(
                            record.status.toUpperCase(),
                            style: const TextStyle(fontSize: 10),
                          ),
                          backgroundColor: _getStatusColor(record.status).withOpacity(0.1),
                          labelStyle: TextStyle(color: _getStatusColor(record.status)),
                        ),
                        if (record.isAdjusted == true)
                          const Padding(
                            padding: EdgeInsets.only(top: 4),
                            child: Chip(
                              label: Text(
                                'Adjusted',
                                style: TextStyle(fontSize: 9),
                              ),
                              backgroundColor: AppTheme.primaryColor,
                              labelStyle: TextStyle(color: Colors.white),
                            ),
                          ),
                      ],
                    ),
                  ),
                )),
            ],
          ),
        );
      },
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (error, stack) => Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.error_outline, size: 64, color: AppTheme.errorColor),
            const SizedBox(height: 16),
            Text('Error loading attendance: $error'),
          ],
        ),
      ),
    );
  }
  
  Widget _buildStatCard(
    BuildContext context,
    String label,
    int count,
    Color color,
    IconData icon,
    bool isSelected,
    VoidCallback onTap,
  ) {
    return InkWell(
      onTap: onTap,
      child: Card(
        color: isSelected ? color.withOpacity(0.1) : null,
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    label,
                    style: TextStyle(
                      fontSize: 12,
                      color: AppTheme.textSecondary,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                  Icon(icon, color: color, size: 20),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                count.toString(),
                style: TextStyle(
                  fontSize: 24,
                  fontWeight: FontWeight.bold,
                  color: color,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
  
  Widget _buildCorrectionRequestTab(BuildContext context) {
    final myRequests = ref.watch(myCorrectionRequestsProvider);
    final pendingRequests = ref.watch(pendingCorrectionRequestsProvider);
    final authState = ref.watch(authStateProvider);
    final isManagerOrAdmin =
        authState.user?.role == 'admin' || authState.user?.role == 'manager';

    // Use DefaultTabController for nested tabs to avoid ticker conflicts
    return DefaultTabController(
      length: isManagerOrAdmin ? 2 : 1,
      child: Column(
        children: [
          TabBar(
            tabs: [
              const Tab(text: 'My Requests'),
              if (isManagerOrAdmin) const Tab(text: 'Pending'),
            ],
          ),
          Expanded(
            child: TabBarView(
              children: [
                _buildMyCorrectionRequests(context, myRequests),
                if (isManagerOrAdmin)
                  _buildPendingCorrections(context, pendingRequests),
              ],
            ),
          ),
        ],
      ),
    );
  }
  
  Widget _buildMyCorrectionRequests(
      BuildContext context, AsyncValue<List<dynamic>> requests) {
    return requests.when(
      data: (requestsList) {
        if (requestsList.isEmpty) {
          return Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.calendar_today_outlined,
                    size: 64, color: AppTheme.textSecondary),
                const SizedBox(height: 16),
                Text(
                  'No correction requests',
                  style: Theme.of(context).textTheme.bodyLarge,
                ),
                const SizedBox(height: 24),
                ElevatedButton.icon(
                  onPressed: () =>
                      context.push('/attendance/correction-request'),
                  icon: const Icon(Icons.add),
                  label: const Text('Request Correction'),
                ),
              ],
            ),
          );
        }

        return ListView.builder(
          padding: const EdgeInsets.all(16),
          itemCount: requestsList.length,
          itemBuilder: (context, index) {
            final request = requestsList[index];
            return Card(
              margin: const EdgeInsets.only(bottom: 12),
              child: ListTile(
                leading: CircleAvatar(
                  backgroundColor: _getRequestStatusColor(request['status'])
                      .withOpacity(0.1),
                  child: Icon(
                    _getRequestStatusIcon(request['status']),
                    color: _getRequestStatusColor(request['status']),
                  ),
                ),
                title: Text(
                    '${request['correction_type'] ?? 'Correction'} Request'),
                subtitle: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                        'Date: ${AppDateUtils.DateUtils.formatDisplayDate(AppDateUtils.DateUtils.parseDate(request['request_date'] as String? ?? '') ?? DateTime.now())}'),
                    if (request['reason'] != null)
                      Text('Reason: ${request['reason']}'),
                  ],
                ),
                trailing: Chip(
                  label: Text(request['status'] ?? 'pending'),
                  backgroundColor: _getRequestStatusColor(request['status'])
                      .withOpacity(0.1),
                  labelStyle: TextStyle(
                      color: _getRequestStatusColor(request['status'])),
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

  Widget _buildPendingCorrections(
      BuildContext context, AsyncValue<List<dynamic>> requests) {
    return requests.when(
      data: (requestsList) {
        if (requestsList.isEmpty) {
          return Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.check_circle_outline,
                    size: 64, color: AppTheme.textSecondary),
                const SizedBox(height: 16),
                Text(
                  'No pending corrections',
                  style: Theme.of(context).textTheme.bodyLarge,
                ),
              ],
            ),
          );
        }

        return ListView.builder(
          padding: const EdgeInsets.all(16),
          itemCount: requestsList.length,
          itemBuilder: (context, index) {
            final request = requestsList[index];
            return Card(
              margin: const EdgeInsets.only(bottom: 12),
              child: ListTile(
                leading: CircleAvatar(
                  backgroundColor: AppTheme.warningColor.withOpacity(0.1),
                  child:
                      const Icon(Icons.pending, color: AppTheme.warningColor),
                ),
                title: Text(request['employee_name'] ?? 'Employee'),
                subtitle: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                        'Date: ${AppDateUtils.DateUtils.formatDisplayDate(AppDateUtils.DateUtils.parseDate(request['request_date'] as String? ?? '') ?? DateTime.now())}'),
                    if (request['reason'] != null)
                      Text('Reason: ${request['reason']}'),
                  ],
                ),
                trailing: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    IconButton(
                      icon:
                          const Icon(Icons.check, color: AppTheme.successColor),
                      onPressed: () {
                        // Approve correction
                      },
                    ),
                    IconButton(
                      icon: const Icon(Icons.close, color: AppTheme.errorColor),
                      onPressed: () {
                        // Reject correction
                      },
                    ),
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
  
  Color _getRequestStatusColor(String? status) {
    switch (status?.toLowerCase()) {
      case 'approved':
        return AppTheme.successColor;
      case 'rejected':
        return AppTheme.errorColor;
      case 'pending':
        return AppTheme.warningColor;
      default:
        return AppTheme.textSecondary;
    }
  }

  IconData _getRequestStatusIcon(String? status) {
    switch (status?.toLowerCase()) {
      case 'approved':
        return Icons.check_circle;
      case 'rejected':
        return Icons.cancel;
      case 'pending':
        return Icons.pending;
      default:
        return Icons.help_outline;
    }
  }

  Color _getStatusColor(String? status) {
    switch (status) {
      case 'present':
        return AppTheme.successColor;
      case 'late':
        return AppTheme.warningColor;
      case 'absent':
        return AppTheme.errorColor;
      default:
        return AppTheme.textSecondary;
    }
  }

  IconData _getStatusIcon(String? status) {
    switch (status) {
      case 'present':
        return Icons.check_circle;
      case 'late':
        return Icons.schedule;
      case 'absent':
        return Icons.cancel;
      default:
        return Icons.help_outline;
    }
  }
}
