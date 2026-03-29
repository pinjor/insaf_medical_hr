import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/date_utils.dart' as AppDateUtils;
import '../../../core/utils/validators.dart';
import '../../providers/leave_provider.dart';
import '../../providers/employee_provider.dart';
import 'package:go_router/go_router.dart';

class CreateLeaveRequestScreen extends ConsumerStatefulWidget {
  const CreateLeaveRequestScreen({super.key});
  
  @override
  ConsumerState<CreateLeaveRequestScreen> createState() => _CreateLeaveRequestScreenState();
}

class _CreateLeaveRequestScreenState extends ConsumerState<CreateLeaveRequestScreen> {
  final _formKey = GlobalKey<FormState>();
  final _reasonController = TextEditingController();
  String? _selectedLeaveTypeId;
  DateTime _startDate = DateTime.now();
  DateTime _endDate = DateTime.now();
  bool _isPartial = false;
  bool _isLoading = false;
  
  @override
  void dispose() {
    _reasonController.dispose();
    super.dispose();
  }
  
  Future<void> _selectStartDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _startDate,
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 365)),
    );
    if (picked != null) {
      setState(() {
        _startDate = picked;
        if (_endDate.isBefore(_startDate)) {
          _endDate = _startDate;
        }
      });
    }
  }
  
  Future<void> _selectEndDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _endDate,
      firstDate: _startDate,
      lastDate: DateTime.now().add(const Duration(days: 365)),
    );
    if (picked != null) {
      setState(() {
        _endDate = picked;
      });
    }
  }
  
  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    if (_selectedLeaveTypeId == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please select a leave type'),
          backgroundColor: AppTheme.errorColor,
        ),
      );
      return;
    }
    
    setState(() => _isLoading = true);
    
    try {
      final currentEmployee = await ref.read(currentEmployeeProvider.future);
      if (currentEmployee == null) {
        throw Exception('Employee not found');
      }
      
      final repository = ref.read(leaveRepositoryProvider);
      final result = await repository.createLeaveRequest({
        'employee_id': currentEmployee.id,
        'leave_type_id': _selectedLeaveTypeId!,
        'start_date': AppDateUtils.DateUtils.formatDate(_startDate),
        'end_date': AppDateUtils.DateUtils.formatDate(_endDate),
        'is_partial': _isPartial,
        'reason': _reasonController.text.trim(),
      });
      
      if (result['success'] == true && mounted) {
        // Invalidate leave requests to refresh the list
        ref.invalidate(leaveRequestsProvider(null));
        ref.invalidate(leaveBalanceProvider);
        
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Leave request created successfully'),
            backgroundColor: AppTheme.successColor,
          ),
        );
        context.pop();
      } else if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(result['message'] ?? 'Failed to create leave request'),
            backgroundColor: AppTheme.errorColor,
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Error: ${e.toString()}'),
            backgroundColor: AppTheme.errorColor,
          ),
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
    final leaveTypes = ref.watch(leaveTypesProvider);
    
    return Scaffold(
      appBar: AppBar(
        title: const Text('Request Leave'),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Leave Type
              leaveTypes.when(
                data: (types) => DropdownButtonFormField<String>(
                  initialValue: _selectedLeaveTypeId,
                  decoration: const InputDecoration(
                    labelText: 'Leave Type',
                    prefixIcon: Icon(Icons.flight_outlined),
                  ),
                  items: types.map((type) {
                    return DropdownMenuItem(
                      value: type.id,
                      child: Text(type.name),
                    );
                  }).toList(),
                  onChanged: (value) {
                    setState(() {
                      _selectedLeaveTypeId = value;
                    });
                  },
                  validator: (value) => value == null ? 'Please select a leave type' : null,
                ),
                loading: () => const Padding(
                  padding: EdgeInsets.all(16.0),
                  child: Center(child: CircularProgressIndicator()),
                ),
                error: (error, stack) => Padding(
                  padding: const EdgeInsets.all(16.0),
                  child: Column(
                    children: [
                      const Icon(Icons.error_outline, color: AppTheme.errorColor, size: 48),
                      const SizedBox(height: 8),
                      const Text(
                        'Failed to load leave types',
                        style: TextStyle(color: AppTheme.errorColor),
                      ),
                      const SizedBox(height: 4),
                      TextButton(
                        onPressed: () => ref.invalidate(leaveTypesProvider),
                        child: const Text('Retry'),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 16),
              
              // Start Date
              InkWell(
                onTap: _selectStartDate,
                child: InputDecorator(
                  decoration: const InputDecoration(
                    labelText: 'Start Date',
                    prefixIcon: Icon(Icons.calendar_today_outlined),
                  ),
                  child: Text(AppDateUtils.DateUtils.formatDisplayDate(_startDate)),
                ),
              ),
              const SizedBox(height: 16),
              
              // End Date
              InkWell(
                onTap: _selectEndDate,
                child: InputDecorator(
                  decoration: const InputDecoration(
                    labelText: 'End Date',
                    prefixIcon: Icon(Icons.calendar_today_outlined),
                  ),
                  child: Text(AppDateUtils.DateUtils.formatDisplayDate(_endDate)),
                ),
              ),
              const SizedBox(height: 16),
              
              // Partial Leave
              CheckboxListTile(
                title: const Text('Partial Leave'),
                value: _isPartial,
                onChanged: (value) {
                  setState(() {
                    _isPartial = value ?? false;
                  });
                },
              ),
              const SizedBox(height: 16),
              
              // Reason
              TextFormField(
                controller: _reasonController,
                maxLines: 4,
                decoration: const InputDecoration(
                  labelText: 'Reason',
                  prefixIcon: Icon(Icons.note_outlined),
                ),
                validator: (value) => Validators.required(value, fieldName: 'Reason'),
              ),
              const SizedBox(height: 32),
              
              // Submit button
              ElevatedButton(
                onPressed: _isLoading ? null : _submit,
                child: _isLoading
                    ? const SizedBox(
                        height: 20,
                        width: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Text('Submit Request'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
