import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/date_utils.dart' as AppDateUtils;
import '../../../core/utils/validators.dart';
import '../../providers/attendance_provider.dart';
import '../../providers/employee_provider.dart';
import '../../providers/attendance_correction_provider.dart';
import 'package:go_router/go_router.dart';

class CorrectionRequestFormScreen extends ConsumerStatefulWidget {
  const CorrectionRequestFormScreen({super.key});
  
  @override
  ConsumerState<CorrectionRequestFormScreen> createState() => _CorrectionRequestFormScreenState();
}

class _CorrectionRequestFormScreenState extends ConsumerState<CorrectionRequestFormScreen> {
  final _formKey = GlobalKey<FormState>();
  final _reasonController = TextEditingController();
  DateTime _selectedDate = DateTime.now();
  String _correctionType = 'status';
  String _requestedStatus = 'present';
  String? _correctedTime;
  bool _isLoading = false;
  
  @override
  void dispose() {
    _reasonController.dispose();
    super.dispose();
  }
  
  Future<void> _selectDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _selectedDate,
      firstDate: DateTime.now().subtract(const Duration(days: 30)),
      lastDate: DateTime.now(),
    );
    if (picked != null) {
      setState(() {
        _selectedDate = picked;
      });
    }
  }
  
  Future<void> _selectTime() async {
    final picked = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.now(),
    );
    if (picked != null) {
      setState(() {
        _correctedTime = '${picked.hour.toString().padLeft(2, '0')}:${picked.minute.toString().padLeft(2, '0')}:00';
      });
    }
  }
  
  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    
    if (_correctionType != 'status' && _correctedTime == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please select a corrected time'),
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
      
      final repository = ref.read(attendanceCorrectionRepositoryProvider);
      final data = <String, dynamic>{
        'request_date': AppDateUtils.DateUtils.formatDate(_selectedDate),
        'correction_type': _correctionType,
        'reason': _reasonController.text.trim(),
      };
      
      if (_correctionType == 'status') {
        data['current_status'] = 'absent'; // Will be fetched from attendance
        data['requested_status'] = _requestedStatus;
      } else {
        data['corrected_time'] = _correctedTime;
      }
      
      final result = await repository.createCorrectionRequest(data);
      
      if (result['success'] == true && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Correction request submitted successfully'),
            backgroundColor: AppTheme.successColor,
          ),
        );
        context.pop();
      } else if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(result['message'] ?? 'Failed to submit correction request'),
            backgroundColor: AppTheme.errorColor,
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Error: $e'),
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
    return Scaffold(
      appBar: AppBar(
        title: const Text('Request Correction'),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Date
              InkWell(
                onTap: _selectDate,
                child: InputDecorator(
                  decoration: const InputDecoration(
                    labelText: 'Request Date',
                    prefixIcon: Icon(Icons.calendar_today_outlined),
                  ),
                  child: Text(AppDateUtils.DateUtils.formatDisplayDate(_selectedDate)),
                ),
              ),
              const SizedBox(height: 16),
              
              // Correction Type
              Text(
                'Correction Type',
                style: Theme.of(context).textTheme.titleMedium,
              ),
              const SizedBox(height: 8),
              RadioListTile<String>(
                title: const Text('In Time'),
                value: 'in_time',
                groupValue: _correctionType,
                onChanged: (value) {
                  setState(() {
                    _correctionType = value!;
                    _correctedTime = null;
                  });
                },
              ),
              RadioListTile<String>(
                title: const Text('Out Time'),
                value: 'out_time',
                groupValue: _correctionType,
                onChanged: (value) {
                  setState(() {
                    _correctionType = value!;
                    _correctedTime = null;
                  });
                },
              ),
              RadioListTile<String>(
                title: const Text('Status'),
                value: 'status',
                groupValue: _correctionType,
                onChanged: (value) {
                  setState(() {
                    _correctionType = value!;
                  });
                },
              ),
              const SizedBox(height: 16),
              
              // Corrected Time (for in_time/out_time)
              if (_correctionType != 'status') ...[
                InkWell(
                  onTap: _selectTime,
                  child: InputDecorator(
                    decoration: const InputDecoration(
                      labelText: 'Corrected Time',
                      prefixIcon: Icon(Icons.access_time),
                    ),
                    child: Text(_correctedTime ?? 'Select time'),
                  ),
                ),
                const SizedBox(height: 16),
              ],
              
              // Requested Status (for status correction)
              if (_correctionType == 'status') ...[
                DropdownButtonFormField<String>(
                  initialValue: _requestedStatus,
                  decoration: const InputDecoration(
                    labelText: 'Requested Status',
                    prefixIcon: Icon(Icons.info_outlined),
                  ),
                  items: const [
                    DropdownMenuItem(value: 'present', child: Text('Present')),
                    DropdownMenuItem(value: 'on-time', child: Text('On Time')),
                    DropdownMenuItem(value: 'late', child: Text('Late')),
                    DropdownMenuItem(value: 'absent', child: Text('Absent')),
                  ],
                  onChanged: (value) {
                    setState(() {
                      _requestedStatus = value!;
                    });
                  },
                ),
                const SizedBox(height: 16),
              ],
              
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
