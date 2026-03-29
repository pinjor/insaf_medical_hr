import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/theme/app_theme.dart';
import '../../../data/models/shift_model.dart';
import '../../../data/repositories/shift_repository.dart';
import '../../providers/auth_provider.dart';

final shiftTemplatesProvider = FutureProvider<List<ShiftTemplateModel>>((ref) async {
  final repository = ShiftRepository();
  return await repository.getShiftTemplates();
});

class ShiftTemplatesScreen extends ConsumerStatefulWidget {
  const ShiftTemplatesScreen({super.key});
  
  @override
  ConsumerState<ShiftTemplatesScreen> createState() => _ShiftTemplatesScreenState();
}

class _ShiftTemplatesScreenState extends ConsumerState<ShiftTemplatesScreen> {
  @override
  Widget build(BuildContext context) {
    final authState = ref.watch(authStateProvider);
    final isAdmin = authState.user?.role == 'admin';
    final isManager = authState.user?.role == 'manager';
    final canManage = isAdmin || isManager;
    
    final templates = ref.watch(shiftTemplatesProvider);
    
    return Scaffold(
      appBar: AppBar(
        title: const Text('Shift Templates'),
        actions: canManage
            ? [
                IconButton(
                  icon: const Icon(Icons.add),
                  onPressed: () => _showTemplateDialog(context, null),
                ),
              ]
            : null,
      ),
      body: templates.when(
        data: (templatesList) {
          if (templatesList.isEmpty) {
            return Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(Icons.schedule_outlined, size: 64, color: AppTheme.textSecondary),
                  const SizedBox(height: 16),
                  Text(
                    'No shift templates',
                    style: Theme.of(context).textTheme.bodyLarge,
                  ),
                  if (canManage) ...[
                    const SizedBox(height: 24),
                    ElevatedButton.icon(
                      onPressed: () => _showTemplateDialog(context, null),
                      icon: const Icon(Icons.add),
                      label: const Text('Create Template'),
                    ),
                  ],
                ],
              ),
            );
          }
          
          return ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: templatesList.length,
            itemBuilder: (context, index) {
              final template = templatesList[index];
              return Card(
                margin: const EdgeInsets.only(bottom: 12),
                child: ListTile(
                  leading: CircleAvatar(
                    backgroundColor: AppTheme.primaryColor.withOpacity(0.1),
                    child: const Icon(Icons.schedule, color: AppTheme.primaryColor),
                  ),
                  title: Text(template.name),
                  subtitle: Text('${template.startTime} - ${template.endTime}'),
                  trailing: canManage
                      ? Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            IconButton(
                              icon: const Icon(Icons.edit),
                              onPressed: () => _showTemplateDialog(context, template),
                            ),
                            IconButton(
                              icon: const Icon(Icons.delete, color: AppTheme.errorColor),
                              onPressed: () => _deleteTemplate(context, template.id),
                            ),
                          ],
                        )
                      : null,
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
  
  void _showTemplateDialog(BuildContext context, ShiftTemplateModel? template) {
    showDialog(
      context: context,
      builder: (context) => _TemplateDialog(template: template),
    ).then((_) {
      ref.invalidate(shiftTemplatesProvider);
    });
  }
  
  Future<void> _deleteTemplate(BuildContext context, String id) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Delete Template'),
        content: const Text('Are you sure you want to delete this template?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancel'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            style: TextButton.styleFrom(foregroundColor: AppTheme.errorColor),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    
    if (confirmed == true) {
      final repository = ShiftRepository();
      final success = await repository.deleteShiftTemplate(id);
      if (success && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Template deleted successfully')),
        );
        ref.invalidate(shiftTemplatesProvider);
      } else if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Failed to delete template')),
        );
      }
    }
  }
}

class _TemplateDialog extends StatefulWidget {
  final ShiftTemplateModel? template;
  
  const _TemplateDialog({this.template});
  
  @override
  State<_TemplateDialog> createState() => _TemplateDialogState();
}

class _TemplateDialogState extends State<_TemplateDialog> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _startTimeController = TextEditingController();
  final _endTimeController = TextEditingController();
  final _breakDurationController = TextEditingController();
  bool _isLoading = false;
  
  @override
  void initState() {
    super.initState();
    if (widget.template != null) {
      _nameController.text = widget.template!.name;
      _startTimeController.text = widget.template!.startTime.substring(0, 5);
      _endTimeController.text = widget.template!.endTime.substring(0, 5);
      _breakDurationController.text = widget.template!.breakDurationMinutes.toString();
    }
  }
  
  @override
  void dispose() {
    _nameController.dispose();
    _startTimeController.dispose();
    _endTimeController.dispose();
    _breakDurationController.dispose();
    super.dispose();
  }
  
  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text(widget.template == null ? 'Create Template' : 'Edit Template'),
      content: Form(
        key: _formKey,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextFormField(
                controller: _nameController,
                decoration: const InputDecoration(labelText: 'Name'),
                validator: (value) => value?.isEmpty ?? true ? 'Name is required' : null,
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _startTimeController,
                decoration: const InputDecoration(labelText: 'Start Time (HH:MM)'),
                validator: (value) => _validateTime(value) ? null : 'Invalid time format',
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _endTimeController,
                decoration: const InputDecoration(labelText: 'End Time (HH:MM)'),
                validator: (value) => _validateTime(value) ? null : 'Invalid time format',
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _breakDurationController,
                decoration: const InputDecoration(labelText: 'Break Duration (minutes)'),
                keyboardType: TextInputType.number,
                validator: (value) {
                  if (value == null || value.isEmpty) return 'Break duration is required';
                  if (int.tryParse(value) == null) return 'Must be a number';
                  return null;
                },
              ),
            ],
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: _isLoading ? null : () => Navigator.pop(context),
          child: const Text('Cancel'),
        ),
        ElevatedButton(
          onPressed: _isLoading ? null : _saveTemplate,
          child: _isLoading
              ? const SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              : const Text('Save'),
        ),
      ],
    );
  }
  
  bool _validateTime(String? value) {
    if (value == null || value.isEmpty) return false;
    final regex = RegExp(r'^([0-1][0-9]|2[0-3]):[0-5][0-9]$');
    return regex.hasMatch(value);
  }
  
  Future<void> _saveTemplate() async {
    if (!_formKey.currentState!.validate()) return;
    
    setState(() => _isLoading = true);
    
    final repository = ShiftRepository();
    final data = {
      'name': _nameController.text,
      'start_time': '${_startTimeController.text}:00',
      'end_time': '${_endTimeController.text}:00',
      'break_duration_minutes': int.parse(_breakDurationController.text),
    };
    
    final result = widget.template == null
        ? await repository.createShiftTemplate(data)
        : await repository.updateShiftTemplate(widget.template!.id, data);
    
    setState(() => _isLoading = false);
    
    if (result['success'] == true && mounted) {
      Navigator.pop(context);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(widget.template == null ? 'Template created' : 'Template updated')),
      );
    } else if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(result['message'] ?? 'Failed to save template')),
      );
    }
  }
}
