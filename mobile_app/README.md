# Workforce Management Mobile App

Flutter mobile application for the Workforce Management system.

## Features

- **Authentication**: Login, Signup, Password Change
- **Dashboard**: Role-based dashboard with statistics
- **Attendance**: Clock in/out, View attendance records, Request corrections
- **Shifts**: View and manage shifts
- **Leave**: Request leave, View leave balance, Approve/reject leave requests
- **Expenses**: Create expenses, View expenses, Approve/reject expenses
- **Employees**: View and manage employees (Admin/Manager only)
- **Reports**: View various reports
- **Profile**: View and edit profile
- **Settings**: App settings and preferences

## Setup

1. Install Flutter SDK (>=3.0.0)
2. Install dependencies:
   ```bash
   flutter pub get
   ```

3. Update API base URL in `lib/data/constants/api_constants.dart`:
   ```dart
   static const String baseUrl = 'http://your-backend-url:3001/api';
   ```

4. Run the app:
   ```bash
   flutter run
   ```

## Build

### Android
```bash
flutter build apk
```

### iOS
```bash
flutter build ios
```

## Project Structure

```
lib/
├── core/
│   ├── constants/     # App constants
│   ├── theme/         # App theme
│   ├── utils/         # Utility functions
│   └── widgets/       # Reusable widgets
├── data/
│   ├── constants/     # API constants
│   ├── models/        # Data models
│   ├── repositories/  # Data repositories
│   └── services/      # API and storage services
├── presentation/
│   ├── providers/     # Riverpod providers
│   ├── screens/       # Screen widgets
│   └── widgets/       # Feature-specific widgets
└── routes/            # Navigation routes
```

## Dependencies

- **flutter_riverpod**: State management
- **dio**: HTTP client
- **go_router**: Navigation
- **shared_preferences**: Local storage
- **geolocator**: Location services
- **image_picker**: Image selection
- **intl**: Date/time formatting

## Notes

- The app requires the backend API to be running
- Update the base URL in `api_constants.dart` to match your backend
- Some features require specific user roles (admin/manager)
- Location permissions are required for attendance clock in/out
